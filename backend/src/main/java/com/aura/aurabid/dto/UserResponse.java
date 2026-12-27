package com.aura.aurabid.dto;

import com.aura.aurabid.entity.Role;

import java.time.Instant;

public record UserResponse(
        Long id,
        String fullName,
        String email,
        Role role,
        Instant createdAt,
        Instant updatedAt
) {
}
