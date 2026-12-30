package com.aura.aurabid.dto;

import com.aura.aurabid.entity.RoomStatus;

import java.time.Instant;

public record WatchlistItemResponse(
        Long id,
        String roomCode,
        String title,
        String category,
        String hostName,
        RoomStatus status,
        boolean isPrivate,
        Instant addedAt
) {
}
