package com.aura.aurabid.service;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.AuctionEvent;
import com.aura.aurabid.dto.AuctionItemResponse;
import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.BidRecordResponse;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.dto.MyParticipationResponse;
import com.aura.aurabid.dto.PagedResponse;
import com.aura.aurabid.dto.ParticipantResponse;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.dto.RoomStateResponse;
import com.aura.aurabid.dto.TimerSnapshot;
import com.aura.aurabid.dto.UpdateItemRequest;
import com.aura.aurabid.dto.UpdateRoomRequest;
import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.BidRecord;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.NotificationType;
import com.aura.aurabid.entity.Participant;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.exception.DuplicateResourceException;
import com.aura.aurabid.exception.InsufficientBudgetException;
import com.aura.aurabid.exception.InvalidBidException;
import com.aura.aurabid.exception.InvalidRequestException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.security.TokenHashUtil;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuctionService {

    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AuctionRoomRepository roomRepository;
    private final ParticipantRepository participantRepository;
    private final AuctionItemRepository itemRepository;
    private final BidRecordRepository bidRecordRepository;
    private final UserRepository userRepository;
    private final AuctionTimerService timerService;
    private final NotificationService notificationService;
    private final WatchlistService watchlistService;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectProvider<AutoBidService> autoBidServiceProvider;

    @PostConstruct
    void initTimerCallback() {
        timerService.registerExpirationCallback(this::autoFinalizeExpiredItem);
    }

    @Transactional(readOnly = true)
    public List<AuctionRoomSummaryResponse> listRooms(String search, RoomStatus status, CustomUserDetails currentUser) {
        String normalizedSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        return roomRepository.searchRooms(normalizedSearch, status).stream()
                .filter(room -> canDiscoverRoom(room, currentUser))
                .map(this::toRoomSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<AuctionRoomSummaryResponse> discoverRooms(
            String search,
            RoomStatus status,
            String category,
            String sort,
            int page,
            int size,
            CustomUserDetails currentUser
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 50));
        Sort sorting = switch (sort != null ? sort.toLowerCase(Locale.ROOT) : "newest") {
            case "oldest" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "active", "most_active" -> Sort.by(Sort.Direction.DESC, "updatedAt");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };

        Long userId = currentUser != null ? currentUser.getId() : null;
        Page<AuctionRoomSummaryResponse> p = roomRepository.discoverRooms(
                search != null && !search.isBlank() ? search.trim() : null,
                status,
                category != null && !category.isBlank() ? category.trim() : null,
                userId,
                PageRequest.of(safePage, safeSize, sorting)
        ).map(this::toRoomSummary);
        return PagedResponse.from(p);
    }

    @Transactional(readOnly = true)
    public List<String> listCategories() {
        return roomRepository.findDistinctCategories();
    }

    @Transactional(readOnly = true)
    public List<AuctionRoomSummaryResponse> listMyHostedRooms(CustomUserDetails currentUser) {
        requireUser(currentUser);
        return roomRepository.findByHostIdOrderByCreatedAtDesc(currentUser.getId()).stream()
                .map(this::toRoomSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MyParticipationResponse> listMyParticipations(CustomUserDetails currentUser) {
        requireUser(currentUser);
        return participantRepository.findByUserIdOrderByJoinedAtDesc(currentUser.getId()).stream()
                .map(p -> new MyParticipationResponse(
                        p.getId(),
                        p.getName(),
                        p.getRoom().getRoomCode(),
                        p.getRoom().getTitle(),
                        p.getRoom().getStatus(),
                        p.getInitialBudget(),
                        p.getRemainingBudget(),
                        p.getJoinedAt()
                ))
                .toList();
    }

    @Transactional
    public CreateRoomResponse createRoom(CreateRoomRequest request, CustomUserDetails currentUser) {
        User host = requireHostOrAdmin(currentUser);

        String roomCode = resolveUniqueRoomCode(request.roomCode());
        String rawHostToken = TokenHashUtil.generateSecureHostToken();
        String hostTokenHash = TokenHashUtil.sha256Hex(rawHostToken);

        boolean isPrivate = Boolean.TRUE.equals(request.isPrivate());
        String rawInviteCode = null;
        String inviteHash = null;
        if (isPrivate) {
            rawInviteCode = (request.invitationCode() != null && !request.invitationCode().isBlank())
                    ? request.invitationCode().trim().toUpperCase(Locale.ROOT)
                    : TokenHashUtil.generateInvitationCode();
            inviteHash = TokenHashUtil.sha256Hex(rawInviteCode);
        }

        AuctionRoom room = AuctionRoom.builder()
                .roomCode(roomCode)
                .title(request.title().trim())
                .description(trimToNull(request.description()))
                .category(request.category() != null && !request.category().isBlank() ? request.category().trim() : "General")
                .defaultBudgetPerParticipant(normalizeAmount(request.defaultBudgetPerParticipant()))
                .host(host)
                .hostName(host.getFullName())
                .hostTokenHash(hostTokenHash)
                .status(RoomStatus.UPCOMING)
                .isPrivate(isPrivate)
                .invitationCodeHash(inviteHash)
                .build();

        AuctionRoom saved = roomRepository.save(room);
        log.info("Created auction room '{}' ({}) by host userId={}", saved.getTitle(), saved.getRoomCode(), host.getId());

        return new CreateRoomResponse(
                saved.getId(),
                saved.getRoomCode(),
                saved.getTitle(),
                saved.getDescription(),
                saved.getCategory(),
                saved.getDefaultBudgetPerParticipant(),
                host.getId(),
                saved.getHostName(),
                saved.getStatus(),
                saved.isPrivate(),
                rawHostToken,
                rawInviteCode,
                saved.getCreatedAt(),
                saved.getUpdatedAt()
        );
    }

    @Transactional
    public AuctionRoomSummaryResponse updateRoom(
            String roomCode,
            UpdateRoomRequest request,
            String hostToken,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);

        if (room.getStatus() == RoomStatus.COMPLETED) {
            throw new InvalidRequestException("Completed rooms cannot be modified");
        }

        room.setTitle(request.title().trim());
        room.setDescription(trimToNull(request.description()));
        if (request.category() != null && !request.category().isBlank()) {
            room.setCategory(request.category().trim());
        }

        if (request.defaultBudgetPerParticipant() != null) {
            room.setDefaultBudgetPerParticipant(normalizeAmount(request.defaultBudgetPerParticipant()));
        }

        if (request.isPrivate() != null) {
            room.setPrivate(request.isPrivate());
            if (request.isPrivate()) {
                if (request.invitationCode() != null && !request.invitationCode().isBlank()) {
                    room.setInvitationCodeHash(
                            TokenHashUtil.sha256Hex(request.invitationCode().trim().toUpperCase(Locale.ROOT))
                    );
                } else if (room.getInvitationCodeHash() == null) {
                    room.setInvitationCodeHash(TokenHashUtil.sha256Hex(TokenHashUtil.generateInvitationCode()));
                }
            } else {
                room.setInvitationCodeHash(null);
            }
        } else if (room.isPrivate() && request.invitationCode() != null && !request.invitationCode().isBlank()) {
            room.setInvitationCodeHash(
                    TokenHashUtil.sha256Hex(request.invitationCode().trim().toUpperCase(Locale.ROOT))
            );
        }

        AuctionRoom saved = roomRepository.saveAndFlush(room);
        broadcast(saved.getRoomCode(), new AuctionEvent(
                "ROOM_UPDATED",
                saved.getRoomCode(),
                null,
                null,
                null,
                timerService.getSnapshot(saved.getRoomCode()),
                "Room details updated by host",
                Instant.now()
        ));
        return toRoomSummary(saved);
    }

    @Transactional
    public AuctionRoomSummaryResponse closeRoom(
            String roomCode,
            String hostToken,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);

        if (room.getStatus() == RoomStatus.COMPLETED) {
            throw new InvalidRequestException("Room " + room.getRoomCode() + " is already COMPLETED");
        }

        timerService.stopTimer(room.getRoomCode());

        // Finalize any active LIVE item cleanly (UNSOLD if no bids, SOLD if leading bidder exists)
        itemRepository.findFirstByRoomIdAndStatus(room.getId(), ItemStatus.LIVE)
                .ifPresent(live -> finalizeItemSafely(room, live));

        room.setStatus(RoomStatus.COMPLETED);
        room.setClosedAt(Instant.now());
        AuctionRoom saved = roomRepository.saveAndFlush(room);

        broadcast(saved.getRoomCode(), new AuctionEvent(
                "ROOM_CLOSED",
                saved.getRoomCode(),
                null,
                null,
                null,
                null,
                "Auction room has been closed by the host",
                Instant.now()
        ));

        participantRepository.findByRoomIdOrderByIdAsc(saved.getId()).forEach(p -> {
            if (p.getUser() != null) {
                notificationService.notifyUser(
                        p.getUser(),
                        NotificationType.AUCTION_ENDED,
                        "Auction Ended",
                        saved.getTitle() + " (" + saved.getRoomCode() + ") has been closed.",
                        saved.getRoomCode()
                );
            }
        });

        return toRoomSummary(saved);
    }

    @Transactional(readOnly = true)
    public RoomStateResponse getRoomState(String roomCode, String inviteCode, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertCanViewRoom(room, inviteCode, currentUser);

        List<ParticipantResponse> participants = participantRepository.findByRoomIdOrderByIdAsc(room.getId())
                .stream()
                .map(this::toParticipantResponse)
                .toList();

        List<AuctionItem> allItems = itemRepository.findByRoomIdOrderByQueueOrderAscIdAsc(room.getId());
        AuctionItemResponse activeItem = allItems.stream()
                .filter(item -> item.getStatus() == ItemStatus.LIVE)
                .findFirst()
                .map(this::toItemResponse)
                .orElse(null);

        List<AuctionItemResponse> upcomingItems = allItems.stream()
                .filter(item -> item.getStatus() == ItemStatus.UPCOMING)
                .map(this::toItemResponse)
                .toList();

        List<AuctionItemResponse> soldItems = allItems.stream()
                .filter(item -> item.getStatus() == ItemStatus.SOLD)
                .map(this::toItemResponse)
                .toList();

        List<AuctionItemResponse> unsoldItems = allItems.stream()
                .filter(item -> item.getStatus() == ItemStatus.UNSOLD)
                .map(this::toItemResponse)
                .toList();

        List<BidRecordResponse> recentBids = bidRecordRepository
                .findTop25ByRoomIdOrderByPlacedAtDescIdDesc(room.getId())
                .stream()
                .map(this::toBidRecordResponse)
                .toList();

        boolean isCurrentUserHost = currentUser != null
                && (currentUser.getRole() == Role.ADMIN || room.getHost().getId().equals(currentUser.getId()));
        Long currentUserParticipantId = null;
        if (currentUser != null) {
            Optional<Participant> currentParticipant = participantRepository
                    .findByRoomIdAndUserId(room.getId(), currentUser.getId());
            if (currentParticipant.isPresent()) {
                currentUserParticipantId = currentParticipant.get().getId();
            }
        }

        return new RoomStateResponse(
                room.getId(),
                room.getRoomCode(),
                room.getTitle(),
                room.getDescription(),
                room.getDefaultBudgetPerParticipant(),
                room.getHost().getId(),
                room.getHostName(),
                room.getStatus(),
                room.isPrivate(),
                isCurrentUserHost,
                currentUserParticipantId,
                room.getCreatedAt(),
                room.getUpdatedAt(),
                room.getClosedAt(),
                timerService.getSnapshot(room.getRoomCode()),
                participants,
                activeItem,
                upcomingItems,
                soldItems,
                unsoldItems,
                recentBids
        );
    }

    @Transactional(readOnly = true)
    public List<AuctionItemResponse> listRoomItems(String roomCode, String inviteCode, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertCanViewRoom(room, inviteCode, currentUser);
        return itemRepository.findByRoomIdOrderByQueueOrderAscIdAsc(room.getId()).stream()
                .map(this::toItemResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BidRecordResponse> getItemBidHistory(
            String roomCode,
            Long itemId,
            String inviteCode,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertCanViewRoom(room, inviteCode, currentUser);
        itemRepository.findByIdAndRoomId(itemId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Item " + itemId + " not found in room " + room.getRoomCode()));
        return bidRecordRepository.findByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(room.getId(), itemId).stream()
                .map(this::toBidRecordResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BidRecordResponse> getRoomBidHistory(
            String roomCode,
            String inviteCode,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertCanViewRoom(room, inviteCode, currentUser);
        return bidRecordRepository.findByRoomIdOrderByPlacedAtDescIdDesc(room.getId()).stream()
                .map(this::toBidRecordResponse)
                .toList();
    }

    @Transactional
    public ParticipantResponse joinRoom(String roomCode, JoinRoomRequest request, CustomUserDetails currentUser) {
        User user = requireUser(currentUser);
        AuctionRoom room = findRoomByCode(roomCode);

        if (room.getStatus() == RoomStatus.COMPLETED) {
            throw new InvalidRequestException("Cannot join room " + room.getRoomCode() + " because it is COMPLETED");
        }

        if (room.isPrivate() && !isHostOrAdmin(room, currentUser)) {
            if (!TokenHashUtil.matchesHash(
                    request.invitationCode() != null ? request.invitationCode().toUpperCase(Locale.ROOT) : null,
                    room.getInvitationCodeHash()
            )) {
                throw new UnauthorizedHostException("Valid invitation code required to join private room " + room.getRoomCode());
            }
        }

        if (participantRepository.existsByRoomIdAndUserId(room.getId(), user.getId())) {
            throw new DuplicateResourceException("You have already joined room " + room.getRoomCode());
        }

        String name = request.participantName().trim();
        if (participantRepository.existsByRoomIdAndNameIgnoreCase(room.getId(), name)) {
            throw new DuplicateResourceException("Participant name '" + name + "' is already taken in room " + room.getRoomCode());
        }

        Participant participant = Participant.builder()
                .room(room)
                .user(user)
                .name(name)
                .initialBudget(room.getDefaultBudgetPerParticipant())
                .remainingBudget(room.getDefaultBudgetPerParticipant())
                .build();

        Participant saved = participantRepository.save(participant);
        ParticipantResponse response = toParticipantResponse(saved);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "PARTICIPANT_JOINED",
                room.getRoomCode(),
                null,
                response,
                null,
                null,
                saved.getName() + " joined the auction room",
                Instant.now()
        ));

        return response;
    }

    @Transactional
    public AuctionItemResponse addItem(
            String roomCode,
            AddItemRequest request,
            String hostToken,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);

        int nextOrder = itemRepository.findTopByRoomIdOrderByQueueOrderDesc(room.getId())
                .map(existing -> existing.getQueueOrder() + 1)
                .orElse(1);

        AuctionItem item = AuctionItem.builder()
                .room(room)
                .name(request.name().trim())
                .categoryOrRole(request.categoryOrRole().trim())
                .description(trimToNull(request.description()))
                .imageUrl(trimToNull(request.imageUrl()))
                .basePrice(normalizeAmount(request.basePrice()))
                .status(ItemStatus.UPCOMING)
                .queueOrder(nextOrder)
                .build();

        AuctionItem saved = itemRepository.save(item);
        AuctionItemResponse response = toItemResponse(saved);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "ITEM_ADDED",
                room.getRoomCode(),
                response,
                null,
                null,
                null,
                saved.getName() + " added to the auction queue",
                Instant.now()
        ));

        return response;
    }

    @Transactional
    public AuctionItemResponse updateItem(
            String roomCode,
            Long itemId,
            UpdateItemRequest request,
            String hostToken,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);

        AuctionItem item = itemRepository.findByIdAndRoomId(itemId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Item " + itemId + " not found in room " + room.getRoomCode()));

        if (item.getStatus() != ItemStatus.UPCOMING) {
            throw new InvalidRequestException("Only UPCOMING items can be edited");
        }

        item.setName(request.name().trim());
        item.setCategoryOrRole(request.categoryOrRole().trim());
        item.setDescription(trimToNull(request.description()));
        item.setImageUrl(trimToNull(request.imageUrl()));
        item.setBasePrice(normalizeAmount(request.basePrice()));

        AuctionItem saved = itemRepository.saveAndFlush(item);
        AuctionItemResponse response = toItemResponse(saved);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "ITEM_UPDATED",
                room.getRoomCode(),
                response,
                null,
                null,
                null,
                saved.getName() + " updated by host",
                Instant.now()
        ));

        return response;
    }

    @Transactional
    public void removeItem(
            String roomCode,
            Long itemId,
            String hostToken,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);

        AuctionItem item = itemRepository.findByIdAndRoomId(itemId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Item " + itemId + " not found in room " + room.getRoomCode()));

        if (item.getStatus() != ItemStatus.UPCOMING) {
            throw new InvalidRequestException("Only UPCOMING items can be removed");
        }
        if (bidRecordRepository.existsByItemId(item.getId())) {
            throw new InvalidRequestException("Cannot remove an item that already has bid records");
        }

        AuctionItemResponse removedDto = toItemResponse(item);
        itemRepository.delete(item);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "ITEM_REMOVED",
                room.getRoomCode(),
                removedDto,
                null,
                null,
                null,
                removedDto.name() + " removed from the queue",
                Instant.now()
        ));
    }

    @Transactional
    public AuctionItemResponse startNextItem(String roomCode, String hostToken, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);
        assertNoLiveItem(room);

        AuctionItem nextItem = itemRepository
                .findFirstByRoomIdAndStatusOrderByQueueOrderAscIdAsc(room.getId(), ItemStatus.UPCOMING)
                .orElseThrow(() -> new ResourceNotFoundException("No upcoming items left in room " + room.getRoomCode()));

        return activateItem(room, nextItem);
    }

    @Transactional
    public AuctionItemResponse selectItemForStage(
            String roomCode,
            Long itemId,
            String hostToken,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);
        assertNoLiveItem(room);

        AuctionItem item = itemRepository.findByIdAndRoomId(itemId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Item " + itemId + " not found in room " + room.getRoomCode()));

        if (item.getStatus() != ItemStatus.UPCOMING) {
            throw new InvalidRequestException("Only UPCOMING items can be selected for live auction");
        }

        return activateItem(room, item);
    }

    @Transactional(readOnly = true)
    public TimerSnapshot startTimer(String roomCode, String hostToken, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);

        AuctionItem liveItem = itemRepository.findFirstByRoomIdAndStatus(room.getId(), ItemStatus.LIVE)
                .orElseThrow(() -> new InvalidRequestException("Start an item before starting the countdown timer"));

        return timerService.startTimer(room.getRoomCode(), liveItem.getId());
    }

    @Transactional(readOnly = true)
    public TimerSnapshot pauseTimer(String roomCode, String hostToken, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        return timerService.pauseTimer(room.getRoomCode());
    }

    @Transactional(readOnly = true)
    public TimerSnapshot resumeTimer(String roomCode, String hostToken, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);
        return timerService.resumeTimer(room.getRoomCode());
    }

    @Transactional
    public AuctionItemResponse hammerCurrentItem(String roomCode, String hostToken, CustomUserDetails currentUser) {
        AuctionRoom room = findRoomByCode(roomCode);
        assertHostPermission(room, currentUser, hostToken);
        assertRoomNotCompleted(room);

        AuctionItem liveItem = itemRepository.findFirstByRoomIdAndStatus(room.getId(), ItemStatus.LIVE)
                .orElseThrow(() -> new ResourceNotFoundException("No active LIVE item in room " + room.getRoomCode()));

        timerService.stopTimer(room.getRoomCode());
        return finalizeItemSafely(room, liveItem);
    }

    @Transactional
    public void autoFinalizeExpiredItem(String roomCode, Long itemId) {
        Optional<AuctionRoom> roomOpt = roomRepository.findByRoomCodeIgnoreCase(roomCode);
        if (roomOpt.isEmpty()) {
            return;
        }
        AuctionRoom room = roomOpt.get();
        if (room.getStatus() == RoomStatus.COMPLETED) {
            return;
        }
        Optional<AuctionItem> itemOpt = itemRepository.findByIdAndRoomId(itemId, room.getId());
        if (itemOpt.isEmpty() || itemOpt.get().getStatus() != ItemStatus.LIVE) {
            // Already finalized manually by host — idempotent guard prevents double deduction
            return;
        }
        finalizeItemSafely(room, itemOpt.get());
    }

    @Transactional
    public BidRecordResponse placeBid(String roomCode, PlaceBidRequest request, CustomUserDetails currentUser) {
        return placeBidInternal(roomCode, request, currentUser, true);
    }

    @Transactional
    public BidRecordResponse placeBidInternal(
            String roomCode,
            PlaceBidRequest request,
            CustomUserDetails currentUser,
            boolean triggerAutoBids
    ) {
        User user = requireUser(currentUser);
        AuctionRoom room = findRoomByCode(roomCode);
        assertRoomNotCompleted(room);

        if (timerService.isExpired(room.getRoomCode())) {
            throw new InvalidBidException("Auction timer has expired. No further bids are accepted.");
        }
        if (timerService.isPaused(room.getRoomCode())) {
            throw new InvalidBidException("Auction timer is paused. Wait for the host to resume bidding.");
        }

        AuctionItem item = itemRepository.findByIdAndRoomId(request.itemId(), room.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Auction item " + request.itemId() + " not found in room " + room.getRoomCode()
                ));

        if (item.getStatus() != ItemStatus.LIVE) {
            throw new InvalidBidException(
                    "Cannot bid on '" + item.getName() + "' because its status is " + item.getStatus() + " (must be LIVE)"
            );
        }

        // Security rule: derive participant strictly from authenticated JWT user, never from client body
        Participant participant = participantRepository.findByRoomIdAndUserId(room.getId(), user.getId())
                .orElseThrow(() -> new UnauthorizedHostException(
                        "You must join room " + room.getRoomCode() + " as a participant before placing bids"
                ));

        BigDecimal bidAmount = normalizeAmount(request.bidAmount());

        if (item.getLeadingParticipant() != null
                && item.getLeadingParticipant().getId().equals(participant.getId())) {
            throw new InvalidBidException(
                    participant.getName() + " is already the leading bidder and cannot bid against themselves"
            );
        }

        if (item.getCurrentBid() == null) {
            if (bidAmount.compareTo(item.getBasePrice()) < 0) {
                throw new InvalidBidException(
                        "Opening bid must be at least the base price of " + item.getBasePrice()
                );
            }
        } else if (bidAmount.compareTo(item.getCurrentBid()) <= 0) {
            throw new InvalidBidException(
                    "Bid must be strictly greater than the current bid of " + item.getCurrentBid()
            );
        }

        if (participant.getRemainingBudget().compareTo(bidAmount) < 0) {
            throw new InsufficientBudgetException(
                    "Insufficient budget for " + participant.getName()
                            + ": remaining " + participant.getRemainingBudget()
                            + ", bid " + bidAmount
            );
        }

        Participant previousLeader = item.getLeadingParticipant();

        // Flush immediately so JPA @Version optimistic locking rejects concurrent stale bids
        item.setCurrentBid(bidAmount);
        item.setLeadingParticipant(participant);
        AuctionItem updatedItem = itemRepository.saveAndFlush(item);

        BidRecord bidRecord = BidRecord.builder()
                .room(room)
                .item(updatedItem)
                .participant(participant)
                .bidAmount(bidAmount)
                .placedAt(Instant.now())
                .build();
        BidRecord savedBid = bidRecordRepository.saveAndFlush(bidRecord);

        // Reset server-controlled 30s countdown timer on every valid accepted bid
        TimerSnapshot timerSnapshot = timerService.resetOnBid(room.getRoomCode(), updatedItem.getId());

        List<BidRecordResponse> recentBids = bidRecordRepository
                .findTop20ByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(room.getId(), updatedItem.getId())
                .stream()
                .map(this::toBidRecordResponse)
                .toList();

        AuctionItemResponse itemResponse = toItemResponse(updatedItem);
        ParticipantResponse participantResponse = toParticipantResponse(participant);
        BidRecordResponse bidResponse = toBidRecordResponse(savedBid);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "NEW_BID",
                room.getRoomCode(),
                itemResponse,
                participantResponse,
                recentBids,
                timerSnapshot,
                participant.getName() + " bid " + bidAmount + " on " + updatedItem.getName(),
                Instant.now()
        ));

        notificationService.notifyUser(
                user,
                NotificationType.BID_ACCEPTED,
                "Bid Accepted",
                "Your bid of " + bidAmount + " on " + updatedItem.getName() + " is leading!",
                room.getRoomCode()
        );
        if (previousLeader != null && previousLeader.getUser() != null
                && !previousLeader.getId().equals(participant.getId())) {
            notificationService.notifyUser(
                    previousLeader.getUser(),
                    NotificationType.OUTBID,
                    "You Were Outbid",
                    participant.getName() + " outbid you on " + updatedItem.getName() + " at " + bidAmount,
                    room.getRoomCode()
            );
        }

        if (triggerAutoBids) {
            scheduleAutoBidsAfterCommit(room.getRoomCode(), updatedItem.getId());
        }

        return bidResponse;
    }

    @Transactional
    public void seedParticipantForRoom(String roomCode, User user, String teamName) {
        AuctionRoom room = findRoomByCode(roomCode);
        if (participantRepository.existsByRoomIdAndNameIgnoreCase(room.getId(), teamName)) {
            return;
        }
        participantRepository.save(Participant.builder()
                .room(room)
                .user(user)
                .name(teamName)
                .initialBudget(room.getDefaultBudgetPerParticipant())
                .remainingBudget(room.getDefaultBudgetPerParticipant())
                .build());
    }

    private AuctionItemResponse activateItem(AuctionRoom room, AuctionItem item) {
        item.setStatus(ItemStatus.LIVE);
        AuctionItem saved = itemRepository.saveAndFlush(item);

        if (room.getStatus() == RoomStatus.UPCOMING) {
            room.setStatus(RoomStatus.LIVE);
            roomRepository.save(room);
            watchlistService.notifyWatchersOnRoomStart(room);
        }

        participantRepository.findByRoomIdOrderByIdAsc(room.getId()).forEach(p -> {
            if (p.getUser() != null) {
                notificationService.notifyUser(
                        p.getUser(),
                        NotificationType.NEW_ITEM_AVAILABLE,
                        "New Live Item",
                        saved.getName() + " is now LIVE in " + room.getTitle() + "!",
                        room.getRoomCode()
                );
            }
        });

        TimerSnapshot timerSnapshot = timerService.initializeReady(room.getRoomCode(), saved.getId());
        AuctionItemResponse response = toItemResponse(saved);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "ITEM_LIVE",
                room.getRoomCode(),
                response,
                null,
                List.of(),
                timerSnapshot,
                saved.getName() + " is now LIVE for bidding (base price " + saved.getBasePrice() + ")",
                Instant.now()
        ));

        scheduleAutoBidsAfterCommit(room.getRoomCode(), saved.getId());

        return response;
    }

    private void scheduleAutoBidsAfterCommit(String roomCode, Long itemId) {
        AutoBidService service = autoBidServiceProvider.getIfAvailable();
        if (service == null) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    service.processAutoBids(roomCode, itemId);
                }
            });
        } else {
            service.processAutoBids(roomCode, itemId);
        }
    }

    private AuctionItemResponse finalizeItemSafely(AuctionRoom room, AuctionItem liveItem) {
        if (liveItem.getStatus() != ItemStatus.LIVE) {
            return toItemResponse(liveItem);
        }

        List<BidRecordResponse> recentBids = bidRecordRepository
                .findTop20ByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(room.getId(), liveItem.getId())
                .stream()
                .map(this::toBidRecordResponse)
                .toList();

        if (liveItem.getLeadingParticipant() != null && liveItem.getCurrentBid() != null) {
            Participant winner = participantRepository
                    .findByIdAndRoomId(liveItem.getLeadingParticipant().getId(), room.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Winning participant not found"));

            BigDecimal winningAmount = liveItem.getCurrentBid();
            if (winner.getRemainingBudget().compareTo(winningAmount) < 0) {
                throw new InsufficientBudgetException(
                        winner.getName() + " no longer has sufficient budget to cover " + winningAmount
                );
            }

            // Deduct budget atomically exactly once inside the same @Transactional boundary
            winner.setRemainingBudget(winner.getRemainingBudget().subtract(winningAmount));
            Participant updatedWinner = participantRepository.saveAndFlush(winner);

            liveItem.setStatus(ItemStatus.SOLD);
            liveItem.setWinner(updatedWinner);
            liveItem.setSoldPrice(winningAmount);
            AuctionItem savedItem = itemRepository.saveAndFlush(liveItem);

            AuctionItemResponse itemResponse = toItemResponse(savedItem);
            ParticipantResponse winnerResponse = toParticipantResponse(updatedWinner);

            broadcast(room.getRoomCode(), new AuctionEvent(
                    "ITEM_SOLD",
                    room.getRoomCode(),
                    itemResponse,
                    winnerResponse,
                    recentBids,
                    new TimerSnapshot(savedItem.getId(), timerService.getDefaultDurationSeconds(), 0, false, false),
                    savedItem.getName() + " SOLD to " + updatedWinner.getName() + " for " + winningAmount,
                    Instant.now()
            ));

            if (updatedWinner.getUser() != null) {
                notificationService.notifyUser(
                        updatedWinner.getUser(),
                        NotificationType.ITEM_WON,
                        "Congratulations! You Won an Item",
                        "You won " + savedItem.getName() + " for " + winningAmount + " in " + room.getTitle(),
                        room.getRoomCode()
                );
            }

            return itemResponse;
        }

        liveItem.setStatus(ItemStatus.UNSOLD);
        AuctionItem savedItem = itemRepository.saveAndFlush(liveItem);
        AuctionItemResponse itemResponse = toItemResponse(savedItem);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "ITEM_UNSOLD",
                room.getRoomCode(),
                itemResponse,
                null,
                recentBids,
                new TimerSnapshot(savedItem.getId(), timerService.getDefaultDurationSeconds(), 0, false, false),
                savedItem.getName() + " went UNSOLD",
                Instant.now()
        ));

        return itemResponse;
    }

    private void assertNoLiveItem(AuctionRoom room) {
        itemRepository.findFirstByRoomIdAndStatus(room.getId(), ItemStatus.LIVE)
                .ifPresent(live -> {
                    throw new IllegalStateException(
                            "Item '" + live.getName() + "' is currently LIVE. End or hammer it before starting the next item."
                    );
                });
    }

    private AuctionRoom findRoomByCode(String roomCode) {
        if (roomCode == null || roomCode.isBlank()) {
            throw new InvalidRequestException("Room code is required");
        }
        return roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
    }

    private User requireUser(CustomUserDetails currentUser) {
        if (currentUser == null) {
            throw new UnauthorizedException("Authentication required");
        }
        return userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new UnauthorizedException("Authenticated user not found"));
    }

    private User requireHostOrAdmin(CustomUserDetails currentUser) {
        User user = requireUser(currentUser);
        if (user.getRole() != Role.HOST && user.getRole() != Role.ADMIN) {
            throw new UnauthorizedHostException("Only users with HOST or ADMIN role can create auction rooms");
        }
        return user;
    }

    private void assertHostPermission(AuctionRoom room, CustomUserDetails currentUser, String hostToken) {
        if (currentUser == null) {
            throw new UnauthorizedException("Authentication required");
        }
        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isCreator = room.getHost().getId().equals(currentUser.getId());
        if (!isAdmin && !isCreator) {
            throw new UnauthorizedHostException("Only the room creator can perform host operations on room " + room.getRoomCode());
        }
        if (hostToken != null && !hostToken.isBlank()
                && !TokenHashUtil.matchesHash(hostToken, room.getHostTokenHash())) {
            throw new UnauthorizedHostException("Invalid host token for room " + room.getRoomCode());
        }
    }

    private boolean isHostOrAdmin(AuctionRoom room, CustomUserDetails currentUser) {
        return currentUser != null
                && (currentUser.getRole() == Role.ADMIN || room.getHost().getId().equals(currentUser.getId()));
    }

    private boolean canDiscoverRoom(AuctionRoom room, CustomUserDetails currentUser) {
        if (!room.isPrivate()) {
            return true;
        }
        if (currentUser == null) {
            return false;
        }
        return isHostOrAdmin(room, currentUser)
                || participantRepository.existsByRoomIdAndUserId(room.getId(), currentUser.getId());
    }

    private void assertCanViewRoom(AuctionRoom room, String inviteCode, CustomUserDetails currentUser) {
        if (!room.isPrivate()) {
            return;
        }
        if (isHostOrAdmin(room, currentUser)) {
            return;
        }
        if (currentUser != null && participantRepository.existsByRoomIdAndUserId(room.getId(), currentUser.getId())) {
            return;
        }
        String normalizedInvite = inviteCode != null ? inviteCode.trim().toUpperCase(Locale.ROOT) : null;
        if (TokenHashUtil.matchesHash(normalizedInvite, room.getInvitationCodeHash())) {
            return;
        }
        throw new UnauthorizedHostException("Private room: valid invitation code or membership is required");
    }

    private void assertRoomNotCompleted(AuctionRoom room) {
        if (room.getStatus() == RoomStatus.COMPLETED) {
            throw new InvalidRequestException("Room " + room.getRoomCode() + " is COMPLETED and no longer accepts modifications");
        }
    }

    private String resolveUniqueRoomCode(String requestedCode) {
        if (requestedCode != null && !requestedCode.isBlank()) {
            String sanitized = requestedCode.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9-]", "-");
            if (sanitized.isBlank()) {
                return generateUniqueCode();
            }
            if (roomRepository.existsByRoomCodeIgnoreCase(sanitized)) {
                throw new DuplicateResourceException("Room code '" + sanitized + "' is already in use");
            }
            return sanitized;
        }
        return generateUniqueCode();
    }

    private String generateUniqueCode() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder code = new StringBuilder("AB-");
            for (int i = 0; i < 6; i++) {
                code.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
            }
            String candidate = code.toString();
            if (!roomRepository.existsByRoomCodeIgnoreCase(candidate)) {
                return candidate;
            }
        }
        return "AB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }

    private BigDecimal normalizeAmount(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private String trimToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private void broadcast(String roomCode, AuctionEvent event) {
        messagingTemplate.convertAndSend("/topic/auction/" + roomCode, event);
    }

    private AuctionRoomSummaryResponse toRoomSummary(AuctionRoom room) {
        return new AuctionRoomSummaryResponse(
                room.getId(),
                room.getRoomCode(),
                room.getTitle(),
                room.getDescription(),
                room.getCategory(),
                room.getDefaultBudgetPerParticipant(),
                room.getHost().getId(),
                room.getHostName(),
                room.getStatus(),
                room.isPrivate(),
                participantRepository.countByRoomId(room.getId()),
                itemRepository.countByRoomId(room.getId()),
                itemRepository.countByRoomIdAndStatus(room.getId(), ItemStatus.LIVE),
                itemRepository.countByRoomIdAndStatus(room.getId(), ItemStatus.UPCOMING),
                itemRepository.countByRoomIdAndStatus(room.getId(), ItemStatus.SOLD),
                bidRecordRepository.countByRoomId(room.getId()),
                room.getCreatedAt(),
                room.getUpdatedAt()
        );
    }

    private ParticipantResponse toParticipantResponse(Participant p) {
        return new ParticipantResponse(
                p.getId(),
                p.getUser() != null ? p.getUser().getId() : null,
                p.getName(),
                p.getInitialBudget(),
                p.getRemainingBudget(),
                p.getJoinedAt()
        );
    }

    private AuctionItemResponse toItemResponse(AuctionItem item) {
        Participant leader = item.getLeadingParticipant();
        Participant winner = item.getWinner();
        return new AuctionItemResponse(
                item.getId(),
                item.getName(),
                item.getCategoryOrRole(),
                item.getDescription(),
                item.getImageUrl(),
                item.getBasePrice(),
                item.getCurrentBid(),
                item.getSoldPrice(),
                leader != null ? leader.getId() : null,
                leader != null ? leader.getName() : null,
                winner != null ? winner.getId() : null,
                winner != null ? winner.getName() : null,
                item.getStatus(),
                item.getQueueOrder(),
                item.getVersion(),
                item.getCreatedAt(),
                item.getUpdatedAt()
        );
    }

    private BidRecordResponse toBidRecordResponse(BidRecord bid) {
        return new BidRecordResponse(
                bid.getId(),
                bid.getItem().getId(),
                bid.getItem().getName(),
                bid.getParticipant().getId(),
                bid.getParticipant().getName(),
                bid.getBidAmount(),
                bid.getPlacedAt()
        );
    }
}
