package com.aura.aurabid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JoinRoomRequest(
        @NotBlank(message = "Participant name is required")
        @Size(max = 100, message = "Participant name must be at most 100 characters")
        String participantName
) {
}
