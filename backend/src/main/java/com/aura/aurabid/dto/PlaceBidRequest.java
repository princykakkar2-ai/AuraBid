package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record PlaceBidRequest(
        @NotNull(message = "participantId is required")
        Long participantId,

        @NotNull(message = "itemId is required")
        Long itemId,

        @NotNull(message = "bidAmount is required")
        @DecimalMin(value = "0.01", message = "bidAmount must be greater than 0")
        BigDecimal bidAmount
) {
}
