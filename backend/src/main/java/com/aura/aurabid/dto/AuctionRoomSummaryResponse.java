package com.aura.aurabid.dto;

import com.aura.aurabid.entity.RoomStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record AuctionRoomSummaryResponse(
        Long id,
        String roomCode,
        String title,
        String description,
        String category,
        BigDecimal defaultBudgetPerParticipant,
        Long hostId,
        String hostName,
        RoomStatus status,
        boolean isPrivate,
        long participantCount,
        long totalItems,
        long liveItems,
        long upcomingItems,
        long soldItems,
        long bidCount,
        Instant createdAt,
        Instant updatedAt
) {
}
