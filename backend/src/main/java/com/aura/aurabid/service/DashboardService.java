package com.aura.aurabid.service;

import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.BidRecordResponse;
import com.aura.aurabid.dto.MyParticipationResponse;
import com.aura.aurabid.dto.WatchlistItemResponse;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import com.aura.aurabid.repository.ChatMessageRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final AuctionRoomRepository roomRepository;
    private final ParticipantRepository participantRepository;
    private final AuctionItemRepository itemRepository;
    private final BidRecordRepository bidRecordRepository;
    private final WatchlistService watchlistService;
    private final NotificationService notificationService;
    private final UserRepository userRepository;
    private final ChatMessageRepository chatMessageRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboard(CustomUserDetails currentUser) {
        Long userId = currentUser.getId();
        List<MyParticipationResponse> participations = participantRepository.findByUserIdOrderByJoinedAtDesc(userId)
                .stream()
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

        BigDecimal remainingBudget = BigDecimal.ZERO;
        for (MyParticipationResponse participation : participations) {
            BigDecimal budget = participation.remainingBudget();
            if (budget != null) {
                remainingBudget = remainingBudget.add(budget);
            }
        }

        long itemsWon = itemRepository.countItemsWonByUser(userId);
        BigDecimal totalSpent = itemRepository.sumSpentByUser(userId);
        if (totalSpent == null) totalSpent = BigDecimal.ZERO;

        List<WatchlistItemResponse> watchlist = watchlistService.getMyWatchlist(userId);
        long unreadNotifications = notificationService.getUnreadCount(userId);

        List<BidRecordResponse> recentActivity = bidRecordRepository.findRecentByUserId(userId)
                .stream()
                .limit(10)
                .map(b -> new BidRecordResponse(
                        b.getId(),
                        b.getItem().getId(),
                        b.getItem().getName(),
                        b.getParticipant().getId(),
                        b.getParticipant().getName(),
                        b.getBidAmount(),
                        b.getPlacedAt()
                ))
                .toList();

        List<AuctionRoomSummaryResponse> activeAuctions = roomRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> r.getStatus() == RoomStatus.LIVE && !r.isPrivate())
                .limit(5)
                .map(this::toSummary)
                .toList();

        List<AuctionRoomSummaryResponse> upcomingAuctions = roomRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> r.getStatus() == RoomStatus.UPCOMING && !r.isPrivate())
                .limit(5)
                .map(this::toSummary)
                .toList();

        List<AuctionRoomSummaryResponse> completedAuctions = roomRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> r.getStatus() == RoomStatus.COMPLETED && !r.isPrivate())
                .limit(5)
                .map(this::toSummary)
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("role", currentUser.getRole().name());
        result.put("totalAuctionsJoined", participations.size());
        result.put("totalAuctionsHosted", roomRepository.countByHostId(userId));
        result.put("itemsWon", itemsWon);
        result.put("totalSpent", totalSpent);
        result.put("remainingBudget", remainingBudget);
        result.put("unreadNotifications", unreadNotifications);
        result.put("participations", participations);
        result.put("watchlist", watchlist);
        result.put("activeAuctions", activeAuctions);
        result.put("upcomingAuctions", upcomingAuctions);
        result.put("completedAuctions", completedAuctions);
        result.put("recentActivity", recentActivity);

        if (currentUser.getRole() == Role.HOST || currentUser.getRole() == Role.ADMIN) {
            List<AuctionRoomSummaryResponse> hostedRooms = roomRepository.findByHostIdOrderByCreatedAtDesc(userId)
                    .stream()
                    .map(this::toSummary)
                    .toList();
            result.put("hostedRooms", hostedRooms);
        }

        if (currentUser.getRole() == Role.ADMIN) {
            result.put("platformUsers", userRepository.count());
            result.put("platformRooms", roomRepository.count());
            result.put("platformLiveRooms", roomRepository.countByStatus(RoomStatus.LIVE));
            result.put("reportedChatCount", chatMessageRepository.countByReportedTrueAndRemovedFalse());
        }

        return result;
    }

    private AuctionRoomSummaryResponse toSummary(com.aura.aurabid.entity.AuctionRoom room) {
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
                itemRepository.countByRoomIdAndStatus(room.getId(), com.aura.aurabid.entity.ItemStatus.LIVE),
                itemRepository.countByRoomIdAndStatus(room.getId(), com.aura.aurabid.entity.ItemStatus.UPCOMING),
                itemRepository.countByRoomIdAndStatus(room.getId(), com.aura.aurabid.entity.ItemStatus.SOLD),
                bidRecordRepository.countByRoomId(room.getId()),
                room.getCreatedAt(),
                room.getUpdatedAt()
        );
    }
}
