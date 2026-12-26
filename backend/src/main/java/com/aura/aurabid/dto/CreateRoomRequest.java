package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateRoomRequest(
        @NotBlank(message = "Room title is required")
        @Size(max = 140, message = "Title must be at most 140 characters")
        String title,

        @NotNull(message = "Default budget per participant is required")
        @DecimalMin(value = "0.01", message = "Default budget must be greater than 0")
        BigDecimal defaultBudgetPerParticipant,

        @Size(max = 32, message = "Room code must be at most 32 characters")
        String roomCode
) {
}
