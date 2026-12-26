package com.aura.aurabid.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record RoomStateResponse(
        Long id,
        String roomCode,
        String title,
        BigDecimal defaultBudgetPerParticipant,
        Instant createdAt,
        List<ParticipantResponse> participants,
        AuctionItemResponse activeItem,
        List<AuctionItemResponse> upcomingItems,
        List<AuctionItemResponse> soldItems,
        List<AuctionItemResponse> unsoldItems,
        List<BidRecordResponse> recentBids
) {
}
