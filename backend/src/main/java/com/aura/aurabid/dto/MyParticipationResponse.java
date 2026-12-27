package com.aura.aurabid.dto;

import com.aura.aurabid.entity.RoomStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record MyParticipationResponse(
        Long participantId,
        String participantName,
        String roomCode,
        String roomTitle,
        RoomStatus roomStatus,
        BigDecimal initialBudget,
        BigDecimal remainingBudget,
        Instant joinedAt
) {
}
