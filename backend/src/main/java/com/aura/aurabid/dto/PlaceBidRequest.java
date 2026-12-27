package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

public record PlaceBidRequest(
        @NotNull(message = "itemId is required")
        @Positive(message = "itemId must be positive")
        Long itemId,

        @NotNull(message = "bidAmount is required")
        @Positive(message = "bidAmount must be positive")
        @DecimalMin(value = "0.01", message = "bidAmount must be at least 0.01")
        BigDecimal bidAmount
) {
}
