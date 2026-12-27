package com.aura.aurabid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JoinRoomRequest(
        @NotBlank(message = "Participant name is required")
        @Size(min = 2, max = 100, message = "Participant name must be between 2 and 100 characters")
        String participantName,

        @Size(max = 32, message = "Invitation code must be at most 32 characters")
        String invitationCode
) {
}
