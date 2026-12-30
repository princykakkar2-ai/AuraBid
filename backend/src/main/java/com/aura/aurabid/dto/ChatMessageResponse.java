package com.aura.aurabid.dto;

import java.time.Instant;

public record ChatMessageResponse(
        Long id,
        String roomCode,
        Long senderId,
        String senderName,
        String content,
        boolean removed,
        boolean reported,
        String reportReason,
        Instant createdAt
) {
}
