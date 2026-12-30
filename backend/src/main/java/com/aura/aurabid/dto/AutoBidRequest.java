package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

public record AutoBidRequest(
        @NotNull(message = "maxAmount is required")
        @Positive(message = "maxAmount must be positive")
        @DecimalMin(value = "0.01", message = "maxAmount must be at least 0.01")
        BigDecimal maxAmount,

        @Positive(message = "incrementAmount must be positive")
        @DecimalMin(value = "0.01", message = "incrementAmount must be at least 0.01")
        BigDecimal incrementAmount
) {
}
