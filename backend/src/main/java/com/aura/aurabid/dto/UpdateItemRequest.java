package com.aura.aurabid.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record UpdateItemRequest(
        @NotBlank(message = "Item name is required")
        @Size(min = 2, max = 120, message = "Item name must be between 2 and 120 characters")
        String name,

        @NotBlank(message = "Category or role is required")
        @Size(min = 2, max = 80, message = "Category or role must be between 2 and 80 characters")
        String categoryOrRole,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        @Size(max = 500, message = "Image URL must be at most 500 characters")
        @Pattern(regexp = "^$|^https?://.+", message = "Image URL must start with http:// or https://")
        String imageUrl,

        @NotNull(message = "Base price is required")
        @Positive(message = "Base price must be positive")
        @DecimalMin(value = "0.01", message = "Base price must be at least 0.01")
        BigDecimal basePrice
) {
    public UpdateItemRequest(String name, String categoryOrRole, String description, BigDecimal basePrice) {
        this(name, categoryOrRole, description, null, basePrice);
    }
}
