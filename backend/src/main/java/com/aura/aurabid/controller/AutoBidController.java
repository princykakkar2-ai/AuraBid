package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.dto.AutoBidRequest;
import com.aura.aurabid.dto.AutoBidResponse;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AutoBidService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auctions/{roomCode}/items/{itemId}/auto-bid")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
@Tag(name = "Auto-Bidding", description = "Private proxy auto-bid rules (max amount never exposed to other users)")
public class AutoBidController {

    private final AutoBidService autoBidService;

    @GetMapping
    @Operation(summary = "Get current user's own auto-bid rule for an item")
    public ResponseEntity<AutoBidResponse> getMine(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return autoBidService.getMyAutoBid(roomCode, itemId, currentUser)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping
    @Operation(summary = "Enable or update auto-bid rule for an item")
    public ResponseEntity<AutoBidResponse> configure(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @Valid @RequestBody AutoBidRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(autoBidService.configureAutoBid(roomCode, itemId, request, currentUser));
    }

    @DeleteMapping
    @Operation(summary = "Disable auto-bidding for an item")
    public ResponseEntity<Map<String, String>> disable(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        autoBidService.disableAutoBid(roomCode, itemId, currentUser);
        return ResponseEntity.ok(Map.of("message", "Auto-bidding disabled"));
    }
}
