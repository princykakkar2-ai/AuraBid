package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.dto.WatchlistItemResponse;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.WatchlistService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/watchlist")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
@Tag(name = "Watchlist", description = "Save and track favorite auction rooms")
public class WatchlistController {

    private final WatchlistService watchlistService;

    @GetMapping
    @Operation(summary = "Get current user's watchlist")
    public ResponseEntity<List<WatchlistItemResponse>> getWatchlist(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(watchlistService.getMyWatchlist(currentUser.getId()));
    }

    @PostMapping("/{roomCode}")
    @Operation(summary = "Add a room to watchlist")
    public ResponseEntity<WatchlistItemResponse> add(
            @PathVariable String roomCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(watchlistService.addToWatchlist(roomCode, currentUser));
    }

    @DeleteMapping("/{roomCode}")
    @Operation(summary = "Remove a room from watchlist")
    public ResponseEntity<Map<String, String>> remove(
            @PathVariable String roomCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        watchlistService.removeFromWatchlist(roomCode, currentUser.getId());
        return ResponseEntity.ok(Map.of("message", "Removed from watchlist"));
    }
}
