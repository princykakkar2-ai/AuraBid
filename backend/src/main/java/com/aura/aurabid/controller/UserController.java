package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.MyParticipationResponse;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AuctionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
@Tag(name = "User Dashboard", description = "Hosted rooms and participant memberships for the authenticated user")
public class UserController {

    private final AuctionService auctionService;

    @GetMapping("/rooms")
    @Operation(summary = "List auction rooms created by the current user")
    public ResponseEntity<List<AuctionRoomSummaryResponse>> getMyHostedRooms(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.listMyHostedRooms(currentUser));
    }

    @GetMapping("/participations")
    @Operation(summary = "List rooms joined by the current user as a participant")
    public ResponseEntity<List<MyParticipationResponse>> getMyParticipations(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.listMyParticipations(currentUser));
    }
}
