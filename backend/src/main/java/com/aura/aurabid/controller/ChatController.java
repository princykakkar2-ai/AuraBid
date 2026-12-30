package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.dto.ChatMessageResponse;
import com.aura.aurabid.dto.SendChatMessageRequest;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.ChatService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auctions/{roomCode}/chat")
@RequiredArgsConstructor
@Tag(name = "Live Chat", description = "Rate-limited room chat with moderation and reporting")
public class ChatController {

    private final ChatService chatService;

    @GetMapping
    @Operation(summary = "Load chronological chat history for a room")
    public ResponseEntity<List<ChatMessageResponse>> history(
            @PathVariable String roomCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(chatService.getRoomHistory(roomCode, currentUser));
    }

    @PostMapping
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Send a chat message (rate-limited)")
    public ResponseEntity<ChatMessageResponse> send(
            @PathVariable String roomCode,
            @Valid @RequestBody SendChatMessageRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(chatService.sendMessage(roomCode, request, currentUser));
    }

    @PostMapping("/{messageId}/report")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Report an inappropriate chat message")
    public ResponseEntity<ChatMessageResponse> report(
            @PathVariable String roomCode,
            @PathVariable Long messageId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(chatService.reportMessage(roomCode, messageId, reason, currentUser));
    }

    @DeleteMapping("/{messageId}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Remove a chat message (room host or ADMIN)")
    public ResponseEntity<ChatMessageResponse> remove(
            @PathVariable String roomCode,
            @PathVariable Long messageId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(chatService.removeMessage(roomCode, messageId, currentUser));
    }
}
