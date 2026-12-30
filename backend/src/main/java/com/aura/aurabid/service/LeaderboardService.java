package com.aura.aurabid.service;

import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.BidRecord;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class LeaderboardService {

    private final AuctionItemRepository itemRepository;
    private final BidRecordRepository bidRecordRepository;
    private final AuctionRoomRepository roomRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getLeaderboard(String period) {
        Instant since = resolvePeriod(period);

        List<AuctionItem> soldItems = itemRepository.findSoldItemsSince(since);
        List<BidRecord> bids = bidRecordRepository.findBidsSince(since);
        List<AuctionRoom> rooms = roomRepository.findAllByOrderByCreatedAtDesc();

        // Aggregate winner stats (wins + total winning bid value)
        Map<Long, AggEntry> winnerMap = new HashMap<>();
        for (AuctionItem item : soldItems) {
            if (item.getWinner() == null || item.getWinner().getUser() == null) continue;
            User u = item.getWinner().getUser();
            AggEntry entry = winnerMap.computeIfAbsent(u.getId(), id -> new AggEntry(u));
            entry.count++;
            if (item.getSoldPrice() != null) {
                entry.totalValue = entry.totalValue.add(item.getSoldPrice());
            }
        }

        // Aggregate most active bidders
        Map<Long, AggEntry> activeMap = new HashMap<>();
        for (BidRecord bid : bids) {
            if (bid.getParticipant() == null || bid.getParticipant().getUser() == null) continue;
            User u = bid.getParticipant().getUser();
            AggEntry entry = activeMap.computeIfAbsent(u.getId(), id -> new AggEntry(u));
            entry.count++;
        }

        // Aggregate most successful hosts (by sold items value)
        Map<Long, AggEntry> hostMap = new HashMap<>();
        for (AuctionItem item : soldItems) {
            User host = item.getRoom().getHost();
            if (host == null) continue;
            AggEntry entry = hostMap.computeIfAbsent(host.getId(), id -> new AggEntry(host));
            entry.count++;
            if (item.getSoldPrice() != null) {
                entry.totalValue = entry.totalValue.add(item.getSoldPrice());
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("period", period == null || period.isBlank() ? "all" : period.toLowerCase());
        result.put("disclaimer", "Total Winning Bid Value represents gross purchase amounts, not profit or earnings.");
        result.put("mostItemsWon", winnerMap.values().stream()
                .sorted(Comparator.comparingLong((AggEntry e) -> e.count).reversed())
                .limit(10)
                .map(e -> toEntryMap(e, e.count, e.totalValue))
                .toList());
        result.put("highestWinningBidValue", winnerMap.values().stream()
                .sorted(Comparator.comparing((AggEntry e) -> e.totalValue).reversed())
                .limit(10)
                .map(e -> toEntryMap(e, e.count, e.totalValue))
                .toList());
        result.put("mostActiveParticipants", activeMap.values().stream()
                .sorted(Comparator.comparingLong((AggEntry e) -> e.count).reversed())
                .limit(10)
                .map(e -> toEntryMap(e, e.count, e.totalValue))
                .toList());
        result.put("mostSuccessfulHosts", hostMap.values().stream()
                .sorted(Comparator.comparing((AggEntry e) -> e.totalValue).reversed())
                .limit(10)
                .map(e -> toEntryMap(e, e.count, e.totalValue))
                .toList());
        result.put("totalRooms", rooms.size());
        return result;
    }

    private Instant resolvePeriod(String period) {
        if (period == null) return null;
        return switch (period.trim().toLowerCase()) {
            case "weekly", "week" -> Instant.now().minus(7, ChronoUnit.DAYS);
            case "monthly", "month" -> Instant.now().minus(30, ChronoUnit.DAYS);
            default -> null;
        };
    }

    private Map<String, Object> toEntryMap(AggEntry e, long count, BigDecimal value) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("userId", e.isPublic ? e.userId : null);
        m.put("displayName", e.isPublic ? e.fullName : "Anonymous Bidder");
        m.put("isPublicProfile", e.isPublic);
        m.put("count", count);
        m.put("totalWinningBidValue", value);
        return m;
    }

    private static final class AggEntry {
        final Long userId;
        final String fullName;
        final boolean isPublic;
        long count = 0;
        BigDecimal totalValue = BigDecimal.ZERO;

        AggEntry(User user) {
            this.userId = user.getId();
            this.fullName = user.getFullName();
            this.isPublic = user.isPublicProfile();
        }
    }
}
