package com.aura.aurabid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendChatMessageRequest(
        @NotBlank(message = "Message content cannot be empty")
        @Size(max = 500, message = "Message must be at most 500 characters")
        String content
) {
}
