package com.aura.aurabid.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record AuctionRoomSummaryResponse(
        Long id,
        String roomCode,
        String title,
        BigDecimal defaultBudgetPerParticipant,
        long participantCount,
        long totalItems,
        long liveItems,
        long upcomingItems,
        long soldItems,
        Instant createdAt
) {
}
