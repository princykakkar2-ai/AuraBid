package com.aura.aurabid.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateRoomResponse(
        Long id,
        String roomCode,
        String title,
        BigDecimal defaultBudgetPerParticipant,
        String hostToken,
        Instant createdAt
) {
}
