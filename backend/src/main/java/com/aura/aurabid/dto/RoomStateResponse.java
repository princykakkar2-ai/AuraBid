package com.aura.aurabid.dto;

import com.aura.aurabid.entity.RoomStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record RoomStateResponse(
        Long id,
        String roomCode,
        String title,
        String description,
        BigDecimal defaultBudgetPerParticipant,
        Long hostId,
        String hostName,
        RoomStatus status,
        boolean isPrivate,
        boolean isCurrentUserHost,
        Long currentUserParticipantId,
        Instant createdAt,
        Instant updatedAt,
        Instant closedAt,
        TimerSnapshot timer,
        List<ParticipantResponse> participants,
        AuctionItemResponse activeItem,
        List<AuctionItemResponse> upcomingItems,
        List<AuctionItemResponse> soldItems,
        List<AuctionItemResponse> unsoldItems,
        List<BidRecordResponse> recentBids
) {
}
