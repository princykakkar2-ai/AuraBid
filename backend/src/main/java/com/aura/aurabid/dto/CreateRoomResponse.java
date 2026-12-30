package com.aura.aurabid.dto;

import com.aura.aurabid.entity.RoomStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateRoomResponse(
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
        String hostToken,
        String invitationCode,
        Instant createdAt,
        Instant updatedAt
) {
}