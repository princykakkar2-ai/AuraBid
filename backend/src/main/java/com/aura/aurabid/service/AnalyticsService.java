package com.aura.aurabid.service;

import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.BidRecord;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private static final DateTimeFormatter DAY_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(ZoneOffset.UTC);

    private final AuctionRoomRepository roomRepository;
    private final AuctionItemRepository itemRepository;
    private final BidRecordRepository bidRecordRepository;
    private final ParticipantRepository participantRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getAnalytics(CustomUserDetails currentUser) {
        if (currentUser.getRole() != Role.HOST && currentUser.getRole() != Role.ADMIN) {
            throw new UnauthorizedHostException("Analytics are available only to HOST and ADMIN users");
        }

        Long hostScopeId = currentUser.getRole() == Role.ADMIN ? null : currentUser.getId();

        List<AuctionRoom> rooms = hostScopeId == null
                ? roomRepository.findAllByOrderByCreatedAtDesc()
                : roomRepository.findByHostIdOrderByCreatedAtDesc(hostScopeId);

        List<AuctionItem> items = itemRepository.findAllForAnalytics(hostScopeId);
        List<BidRecord> bids = bidRecordRepository.findAllForAnalytics(hostScopeId);

        long completedRooms = rooms.stream().filter(r -> r.getStatus() == RoomStatus.COMPLETED).count();
        long soldItems = items.stream().filter(i -> i.getStatus() == ItemStatus.SOLD).count();
        long unsoldItems = items.stream().filter(i -> i.getStatus() == ItemStatus.UNSOLD).count();

        BigDecimal totalValue = BigDecimal.ZERO;
        for (AuctionItem item : items) {
            BigDecimal soldPrice = item.getSoldPrice();
            if (item.getStatus() == ItemStatus.SOLD && soldPrice != null) {
                totalValue = totalValue.add(soldPrice);
            }
        }

        BigDecimal averagePrice = soldItems > 0
                ? totalValue.divide(BigDecimal.valueOf(soldItems), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        // Sales & counts by category
        Map<String, BigDecimal> salesByCategory = new LinkedHashMap<>();
        Map<String, Long> categoryCount = new LinkedHashMap<>();
        for (AuctionItem item : items) {
            String cat = item.getCategoryOrRole() != null ? item.getCategoryOrRole() : "Other";
            categoryCount.put(cat, categoryCount.getOrDefault(cat, 0L) + 1L);
            BigDecimal soldPrice = item.getSoldPrice();
            if (item.getStatus() == ItemStatus.SOLD && soldPrice != null) {
                salesByCategory.put(cat, salesByCategory.getOrDefault(cat, BigDecimal.ZERO).add(soldPrice));
            }
        }

        List<Map<String, Object>> categoryStats = categoryCount.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("category", e.getKey());
                    m.put("itemCount", e.getValue());
                    m.put("salesValue", salesByCategory.getOrDefault(e.getKey(), BigDecimal.ZERO));
                    return m;
                })
                .toList();

        // Auctions over time (by date)
        Map<String, Long> auctionsByDay = new TreeMap<>();
        for (AuctionRoom r : rooms) {
            String day = DAY_FMT.format(r.getCreatedAt());
            auctionsByDay.put(day, auctionsByDay.getOrDefault(day, 0L) + 1L);
        }

        // Bidding activity over time (by date)
        Map<String, Long> bidsByDay = new TreeMap<>();
        for (BidRecord b : bids) {
            String day = DAY_FMT.format(b.getPlacedAt());
            bidsByDay.put(day, bidsByDay.getOrDefault(day, 0L) + 1L);
        }

        // Most active rooms
        List<Map<String, Object>> mostActiveRooms = rooms.stream()
                .map(r -> {
                    long roomBids = bids.stream().filter(b -> b.getRoom().getId().equals(r.getId())).count();
                    long roomParticipants = participantRepository.countByRoomId(r.getId());
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("roomCode", r.getRoomCode());
                    m.put("title", r.getTitle());
                    m.put("status", r.getStatus().name());
                    m.put("bidCount", roomBids);
                    m.put("participantCount", roomParticipants);
                    return m;
                })
                .sorted(Comparator.comparingLong((Map<String, Object> m) -> (Long) m.get("bidCount")).reversed())
                .limit(6)
                .toList();

        long totalParticipants = rooms.stream()
                .mapToLong(r -> participantRepository.countByRoomId(r.getId()))
                .sum();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("scope", hostScopeId == null ? "PLATFORM" : "HOST");
        result.put("totalAuctionsCreated", rooms.size());
        result.put("totalCompletedAuctions", completedRooms);
        result.put("totalItemsSold", soldItems);
        result.put("totalUnsoldItems", unsoldItems);
        result.put("totalTransactionValue", totalValue);
        result.put("averageSellingPrice", averagePrice);
        result.put("totalBidsPlaced", bids.size());
        result.put("totalParticipantEntries", totalParticipants);
        result.put("categoryStats", categoryStats);
        result.put("auctionsOverTime", auctionsByDay.entrySet().stream()
                .map(e -> Map.of("date", e.getKey(), "count", e.getValue())).toList());
        result.put("biddingActivityOverTime", bidsByDay.entrySet().stream()
                .map(e -> Map.of("date", e.getKey(), "count", e.getValue())).toList());
        result.put("mostActiveRooms", mostActiveRooms);

        return result;
    }
}
