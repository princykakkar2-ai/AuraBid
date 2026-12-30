package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AnalyticsService;
import com.aura.aurabid.service.DashboardService;
import com.aura.aurabid.service.LeaderboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Dashboard, Analytics & Leaderboard", description = "Personalized dashboards, host/admin analytics, and public rankings")
public class DashboardController {

    private final DashboardService dashboardService;
    private final AnalyticsService analyticsService;
    private final LeaderboardService leaderboardService;

    @GetMapping("/dashboard")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Get personalized dashboard for the authenticated user")
    public ResponseEntity<Map<String, Object>> dashboard(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(dashboardService.getDashboard(currentUser));
    }

    @GetMapping("/analytics")
    @PreAuthorize("hasAnyRole('HOST', 'ADMIN')")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Get aggregated analytics scoped to HOST or platform-wide for ADMIN")
    public ResponseEntity<Map<String, Object>> analytics(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(analyticsService.getAnalytics(currentUser));
    }

    @GetMapping("/leaderboard")
    @Operation(summary = "Get public auction leaderboard (weekly, monthly, or all)")
    public ResponseEntity<Map<String, Object>> leaderboard(
            @RequestParam(defaultValue = "all") String period
    ) {
        return ResponseEntity.ok(leaderboardService.getLeaderboard(period));
    }
}
