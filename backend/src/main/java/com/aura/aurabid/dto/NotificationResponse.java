package com.aura.aurabid.dto;

import com.aura.aurabid.entity.NotificationType;

import java.time.Instant;

public record NotificationResponse(
        Long id,
        NotificationType type,
        String title,
        String message,
        String roomCode,
        boolean read,
        Instant createdAt
) {
}
