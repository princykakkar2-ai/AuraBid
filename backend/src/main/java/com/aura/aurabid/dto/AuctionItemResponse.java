package com.aura.aurabid.dto;

import com.aura.aurabid.entity.ItemStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record AuctionItemResponse(
        Long id,
        String name,
        String categoryOrRole,
        String description,
        String imageUrl,
        BigDecimal basePrice,
        BigDecimal currentBid,
        BigDecimal soldPrice,
        Long leadingParticipantId,
        String leadingParticipantName,
        Long winnerParticipantId,
        String winnerParticipantName,
        ItemStatus status,
        Integer queueOrder,
        Long version,
        Instant createdAt,
        Instant updatedAt
) {
}
