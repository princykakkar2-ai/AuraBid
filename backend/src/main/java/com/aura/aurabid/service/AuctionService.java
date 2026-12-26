package com.aura.aurabid.service;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.AuctionEvent;
import com.aura.aurabid.dto.AuctionItemResponse;
import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.BidRecordResponse;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.dto.ParticipantResponse;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.dto.RoomStateResponse;
import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.BidRecord;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.Participant;
import com.aura.aurabid.exception.InsufficientBudgetException;
import com.aura.aurabid.exception.InvalidBidException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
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
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional(readOnly = true)
    public List<AuctionRoomSummaryResponse> listRooms() {
        return roomRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(room -> new AuctionRoomSummaryResponse(
                        room.getId(),
                        room.getRoomCode(),
                        room.getTitle(),
                        room.getDefaultBudgetPerParticipant(),
                        participantRepository.countByRoomId(room.getId()),
                        itemRepository.countByRoomId(room.getId()),
                        itemRepository.countByRoomIdAndStatus(room.getId(), ItemStatus.LIVE),
                        itemRepository.countByRoomIdAndStatus(room.getId(), ItemStatus.UPCOMING),
                        itemRepository.countByRoomIdAndStatus(room.getId(), ItemStatus.SOLD),
                        room.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public CreateRoomResponse createRoom(CreateRoomRequest request) {
        String roomCode = resolveUniqueRoomCode(request.roomCode());
        String hostToken = UUID.randomUUID().toString();
        BigDecimal budget = normalizeAmount(request.defaultBudgetPerParticipant());

        AuctionRoom room = AuctionRoom.builder()
                .roomCode(roomCode)
                .title(request.title().trim())
                .defaultBudgetPerParticipant(budget)
                .hostToken(hostToken)
                .createdAt(Instant.now())
                .build();

        AuctionRoom saved = roomRepository.save(room);
        log.info("Created auction room '{}' with code {}", saved.getTitle(), saved.getRoomCode());

        return new CreateRoomResponse(
                saved.getId(),
                saved.getRoomCode(),
                saved.getTitle(),
                saved.getDefaultBudgetPerParticipant(),
                saved.getHostToken(),
                saved.getCreatedAt()
        );
    }

    @Transactional
    public ParticipantResponse joinRoom(String roomCode, JoinRoomRequest request) {
        AuctionRoom room = findRoomByCode(roomCode);
        String name = request.participantName().trim();

        if (participantRepository.existsByRoomIdAndNameIgnoreCase(room.getId(), name)) {
            throw new IllegalStateException("Participant '" + name + "' has already joined room " + room.getRoomCode());
        }

        Participant participant = Participant.builder()
                .room(room)
                .name(name)
                .initialBudget(room.getDefaultBudgetPerParticipant())
                .remainingBudget(room.getDefaultBudgetPerParticipant())
                .joinedAt(Instant.now())
                .build();

        Participant saved = participantRepository.save(participant);
        ParticipantResponse response = toParticipantResponse(saved);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "PARTICIPANT_JOINED",
                room.getRoomCode(),
                null,
                response,
                null,
                saved.getName() + " joined the auction room",
                Instant.now()
        ));

        return response;
    }

    @Transactional
    public AuctionItemResponse addItem(String roomCode, AddItemRequest request, String hostToken) {
        AuctionRoom room = findRoomByCode(roomCode);
        validateHostTokenIfPresent(room, hostToken);

        int nextOrder = itemRepository.findTopByRoomIdOrderByQueueOrderDesc(room.getId())
                .map(existing -> existing.getQueueOrder() + 1)
                .orElse(1);

        AuctionItem item = AuctionItem.builder()
                .room(room)
                .name(request.name().trim())
                .categoryOrRole(request.categoryOrRole().trim())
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
                saved.getName() + " added to the auction queue",
                Instant.now()
        ));

        return response;
    }

    @Transactional(readOnly = true)
    public RoomStateResponse getRoomState(String roomCode) {
        AuctionRoom room = findRoomByCode(roomCode);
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

        return new RoomStateResponse(
                room.getId(),
                room.getRoomCode(),
                room.getTitle(),
                room.getDefaultBudgetPerParticipant(),
                room.getCreatedAt(),
                participants,
                activeItem,
                upcomingItems,
                soldItems,
                unsoldItems,
                recentBids
        );
    }

    @Transactional
    public AuctionItemResponse startNextItem(String roomCode, String hostToken) {
        AuctionRoom room = findRoomByCode(roomCode);
        validateHostTokenIfPresent(room, hostToken);

        itemRepository.findFirstByRoomIdAndStatus(room.getId(), ItemStatus.LIVE)
                .ifPresent(live -> {
                    throw new IllegalStateException(
                            "Item '" + live.getName() + "' is currently LIVE. Hammer it before starting the next item."
                    );
                });

        AuctionItem nextItem = itemRepository
                .findFirstByRoomIdAndStatusOrderByQueueOrderAscIdAsc(room.getId(), ItemStatus.UPCOMING)
                .orElseThrow(() -> new ResourceNotFoundException("No upcoming items left in room " + room.getRoomCode()));

        nextItem.setStatus(ItemStatus.LIVE);
        AuctionItem saved = itemRepository.saveAndFlush(nextItem);
        AuctionItemResponse response = toItemResponse(saved);

        broadcast(room.getRoomCode(), new AuctionEvent(
                "ITEM_LIVE",
                room.getRoomCode(),
                response,
                null,
                List.of(),
                saved.getName() + " is now LIVE for bidding (base price " + saved.getBasePrice() + ")",
                Instant.now()
        ));

        return response;
    }

    @Transactional
    public AuctionItemResponse hammerCurrentItem(String roomCode, String hostToken) {
        AuctionRoom room = findRoomByCode(roomCode);
        validateHostTokenIfPresent(room, hostToken);

        AuctionItem liveItem = itemRepository.findFirstByRoomIdAndStatus(room.getId(), ItemStatus.LIVE)
                .orElseThrow(() -> new ResourceNotFoundException("No active LIVE item in room " + room.getRoomCode()));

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
                    savedItem.getName() + " SOLD to " + updatedWinner.getName() + " for " + winningAmount,
                    Instant.now()
            ));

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
                savedItem.getName() + " went UNSOLD",
                Instant.now()
        ));

        return itemResponse;
    }

    @Transactional
    public BidRecordResponse placeBid(String roomCode, PlaceBidRequest request) {
        AuctionRoom room = findRoomByCode(roomCode);

        AuctionItem item = itemRepository.findByIdAndRoomId(request.itemId(), room.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Auction item " + request.itemId() + " not found in room " + room.getRoomCode()
                ));

        if (item.getStatus() != ItemStatus.LIVE) {
            throw new InvalidBidException(
                    "Cannot bid on '" + item.getName() + "' because its status is " + item.getStatus() + " (must be LIVE)"
            );
        }

        Participant participant = participantRepository.findByIdAndRoomId(request.participantId(), room.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Participant " + request.participantId() + " not found in room " + room.getRoomCode()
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

        // Update item state and flush immediately so @Version optimistic locking rejects concurrent stale writes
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
                participant.getName() + " bid " + bidAmount + " on " + updatedItem.getName(),
                Instant.now()
        ));

        return bidResponse;
    }

    private AuctionRoom findRoomByCode(String roomCode) {
        return roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
    }

    private void validateHostTokenIfPresent(AuctionRoom room, String hostToken) {
        if (hostToken != null && !hostToken.isBlank() && !room.getHostToken().equals(hostToken.trim())) {
            throw new UnauthorizedHostException("Invalid host token for room " + room.getRoomCode());
        }
    }

    private String resolveUniqueRoomCode(String requestedCode) {
        if (requestedCode != null && !requestedCode.isBlank()) {
            String sanitized = requestedCode.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9-]", "-");
            if (sanitized.isBlank()) {
                return generateUniqueCode();
            }
            if (roomRepository.existsByRoomCodeIgnoreCase(sanitized)) {
                throw new IllegalStateException("Room code '" + sanitized + "' is already in use");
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

    private void broadcast(String roomCode, AuctionEvent event) {
        messagingTemplate.convertAndSend("/topic/auction/" + roomCode, event);
    }

    private ParticipantResponse toParticipantResponse(Participant p) {
        return new ParticipantResponse(
                p.getId(),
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
                item.getBasePrice(),
                item.getCurrentBid(),
                item.getSoldPrice(),
                leader != null ? leader.getId() : null,
                leader != null ? leader.getName() : null,
                winner != null ? winner.getId() : null,
                winner != null ? winner.getName() : null,
                item.getStatus(),
                item.getQueueOrder(),
                item.getVersion()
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
