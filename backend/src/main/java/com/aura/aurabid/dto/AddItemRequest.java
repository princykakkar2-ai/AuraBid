package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record AddItemRequest(
        @NotBlank(message = "Item name is required")
        @Size(max = 120, message = "Item name must be at most 120 characters")
        String name,

        @NotBlank(message = "Category or role is required")
        @Size(max = 80, message = "Category or role must be at most 80 characters")
        String categoryOrRole,

        @NotNull(message = "Base price is required")
        @DecimalMin(value = "0.01", message = "Base price must be greater than 0")
        BigDecimal basePrice
) {
}
