package com.aura.aurabid.dto;

public record TimerSnapshot(
        Long itemId,
        int durationSeconds,
        int secondsRemaining,
        boolean running,
        boolean paused
) {
}
