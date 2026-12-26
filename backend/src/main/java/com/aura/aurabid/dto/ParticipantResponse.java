package com.aura.aurabid.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ParticipantResponse(
        Long id,
        String name,
        BigDecimal initialBudget,
        BigDecimal remainingBudget,
        Instant joinedAt
) {
}
