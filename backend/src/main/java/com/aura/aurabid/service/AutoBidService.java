package com.aura.aurabid.service;

import com.aura.aurabid.dto.AutoBidRequest;
import com.aura.aurabid.dto.AutoBidResponse;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.AutoBidConfig;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.Participant;
import com.aura.aurabid.exception.InsufficientBudgetException;
import com.aura.aurabid.exception.InvalidRequestException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.AutoBidConfigRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AutoBidService {

    private static final int MAX_AUTO_BID_ROUNDS = 40;
    private static final BigDecimal DEFAULT_INCREMENT = new BigDecimal("1.00");

    private final AutoBidConfigRepository autoBidRepository;
    private final AuctionRoomRepository roomRepository;
    private final AuctionItemRepository itemRepository;
    private final ParticipantRepository participantRepository;
    private final AuctionService auctionService;
    private final PlatformTransactionManager transactionManager;

    @Transactional
    public AutoBidResponse configureAutoBid(
            String roomCode,
            Long itemId,
            AutoBidRequest request,
            CustomUserDetails currentUser
    ) {
        AuctionRoom room = roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
        AuctionItem item = itemRepository.findByIdAndRoomId(itemId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Item not found in room " + room.getRoomCode()));

        if (item.getStatus() != ItemStatus.UPCOMING && item.getStatus() != ItemStatus.LIVE) {
            throw new InvalidRequestException("Auto-bidding can only be set on UPCOMING or LIVE items");
        }

        Participant participant = participantRepository.findByRoomIdAndUserId(room.getId(), currentUser.getId())
                .orElseThrow(() -> new UnauthorizedHostException("Join this room as a participant before setting an auto-bid"));

        BigDecimal maxAmount = request.maxAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal increment = (request.incrementAmount() != null ? request.incrementAmount() : DEFAULT_INCREMENT)
                .setScale(2, RoundingMode.HALF_UP);

        if (maxAmount.compareTo(item.getBasePrice()) < 0) {
            throw new InvalidRequestException("Maximum auto-bid must be at least the base price (" + item.getBasePrice() + ")");
        }
        if (maxAmount.compareTo(participant.getRemainingBudget()) > 0) {
            throw new InsufficientBudgetException(
                    "Maximum auto-bid (" + maxAmount + ") exceeds your remaining budget (" + participant.getRemainingBudget() + ")"
            );
        }

        AutoBidConfig config = autoBidRepository.findByItemIdAndParticipantId(item.getId(), participant.getId())
                .orElseGet(() -> AutoBidConfig.builder()
                        .room(room)
                        .item(item)
                        .participant(participant)
                        .build());

        config.setMaxAmount(maxAmount);
        config.setIncrementAmount(increment);
        config.setActive(true);
        AutoBidConfig saved = autoBidRepository.save(config);

        // If item is already LIVE, run auto-bids after commit so any bid conflict cannot roll back saving this rule
        if (item.getStatus() == ItemStatus.LIVE) {
            final String targetRoomCode = room.getRoomCode();
            final Long targetItemId = item.getId();
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        processAutoBids(targetRoomCode, targetItemId);
                    }
                });
            } else {
                processAutoBids(targetRoomCode, targetItemId);
            }
        }

        return toResponse(saved);
    }

    @Transactional
    public void disableAutoBid(String roomCode, Long itemId, CustomUserDetails currentUser) {
        AuctionRoom room = roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
        Participant participant = participantRepository.findByRoomIdAndUserId(room.getId(), currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Participant membership not found"));
        autoBidRepository.findByItemIdAndParticipantId(itemId, participant.getId())
                .ifPresent(cfg -> {
                    cfg.setActive(false);
                    autoBidRepository.save(cfg);
                });
    }

    @Transactional(readOnly = true)
    public Optional<AutoBidResponse> getMyAutoBid(String roomCode, Long itemId, CustomUserDetails currentUser) {
        AuctionRoom room = roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
        return participantRepository.findByRoomIdAndUserId(room.getId(), currentUser.getId())
                .flatMap(p -> autoBidRepository.findByItemIdAndParticipantId(itemId, p.getId()))
                .map(this::toResponse);
    }

    // Processes competing automatic bids up to MAX_AUTO_BID_ROUNDS with zero infinite-loop risk.
    // Each round runs in REQUIRES_NEW so it works cleanly inside afterCommit() hooks and never
    // rolls back an already-accepted manual bid or auto-bid rule.
    public void processAutoBids(String roomCode, Long itemId) {
        TransactionTemplate requiresNew = new TransactionTemplate(transactionManager);
        requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);

        for (int round = 0; round < MAX_AUTO_BID_ROUNDS; round++) {
            Boolean placedAny = requiresNew.execute(status -> {
                AuctionItem item = itemRepository.findById(itemId).orElse(null);
                if (item == null || item.getStatus() != ItemStatus.LIVE) {
                    return false;
                }

                List<AutoBidConfig> configs = autoBidRepository.findActiveByItemIdOrdered(itemId);
                if (configs.isEmpty()) {
                    return false;
                }

                Long currentLeaderId = item.getLeadingParticipant() != null ? item.getLeadingParticipant().getId() : null;
                BigDecimal currentBid = item.getCurrentBid();

                for (AutoBidConfig cfg : configs) {
                    Participant p = cfg.getParticipant();
                    if (p == null || p.getUser() == null) {
                        continue;
                    }
                    if (currentLeaderId != null && currentLeaderId.equals(p.getId())) {
                        continue; // Already leading
                    }

                    BigDecimal nextBid = (currentBid == null)
                            ? item.getBasePrice()
                            : currentBid.add(cfg.getIncrementAmount());

                    if (nextBid.compareTo(cfg.getMaxAmount()) > 0
                            || nextBid.compareTo(p.getRemainingBudget()) > 0) {
                        continue; // Respect both max limit and remaining budget
                    }

                    try {
                        CustomUserDetails autoUser = new CustomUserDetails(p.getUser());
                        auctionService.placeBidInternal(
                                roomCode,
                                new PlaceBidRequest(itemId, nextBid),
                                autoUser,
                                false // avoid recursive auto-bid trigger inside loop
                        );
                        return true;
                    } catch (Exception ex) {
                        log.debug("Auto-bid skipped for participant {}: {}", p.getId(), ex.getMessage());
                        status.setRollbackOnly();
                        return false;
                    }
                }
                return false;
            });

            if (!Boolean.TRUE.equals(placedAny)) {
                return;
            }
        }
    }

    private AutoBidResponse toResponse(AutoBidConfig cfg) {
        return new AutoBidResponse(
                cfg.getId(),
                cfg.getItem().getId(),
                cfg.getParticipant().getId(),
                cfg.getMaxAmount(),
                cfg.getIncrementAmount(),
                cfg.isActive(),
                cfg.getUpdatedAt()
        );
    }
}
