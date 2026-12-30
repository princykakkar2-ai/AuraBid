package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateRoomRequest(
        @NotBlank(message = "Room title is required")
        @Size(min = 3, max = 140, message = "Title must be between 3 and 140 characters")
        String title,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        @Size(max = 60, message = "Category must be at most 60 characters")
        String category,

        @NotNull(message = "Default budget per participant is required")
        @Positive(message = "Default budget must be positive")
        @DecimalMin(value = "0.01", message = "Default budget must be at least 0.01")
        BigDecimal defaultBudgetPerParticipant,

        @Size(max = 32, message = "Room code must be at most 32 characters")
        @Pattern(regexp = "^$|^[A-Za-z0-9-]+$", message = "Room code may only contain letters, numbers, and hyphens")
        String roomCode,

        Boolean isPrivate,

        @Size(max = 32, message = "Invitation code must be at most 32 characters")
        String invitationCode
) {
    public CreateRoomRequest(
            String title,
            String description,
            BigDecimal defaultBudgetPerParticipant,
            String roomCode,
            Boolean isPrivate,
            String invitationCode
    ) {
        this(title, description, "General", defaultBudgetPerParticipant, roomCode, isPrivate, invitationCode);
    }
}
