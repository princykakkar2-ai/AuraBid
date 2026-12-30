package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record UpdateRoomRequest(
        @NotBlank(message = "Room title is required")
        @Size(min = 3, max = 140, message = "Title must be between 3 and 140 characters")
        String title,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        @Size(max = 60, message = "Category must be at most 60 characters")
        String category,

        @Positive(message = "Default budget must be positive")
        @DecimalMin(value = "0.01", message = "Default budget must be at least 0.01")
        BigDecimal defaultBudgetPerParticipant,

        Boolean isPrivate,

        @Size(max = 32, message = "Invitation code must be at most 32 characters")
        String invitationCode
) {
}
