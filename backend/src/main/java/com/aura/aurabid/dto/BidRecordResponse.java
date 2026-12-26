package com.aura.aurabid.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record BidRecordResponse(
        Long id,
        Long itemId,
        String itemName,
        Long participantId,
        String participantName,
        BigDecimal bidAmount,
        Instant placedAt
) {
}
