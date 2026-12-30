package com.aura.aurabid.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record AutoBidResponse(
        Long id,
        Long itemId,
        Long participantId,
        BigDecimal maxAmount,
        BigDecimal incrementAmount,
        boolean active,
        Instant updatedAt
) {
}
