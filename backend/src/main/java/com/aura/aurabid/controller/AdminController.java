package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.ChatMessageResponse;
import com.aura.aurabid.dto.PagedResponse;
import com.aura.aurabid.dto.UpdateUserRoleRequest;
import com.aura.aurabid.dto.UserResponse;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AdminService;
import com.aura.aurabid.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
@Tag(name = "Admin", description = "Platform administration, moderation, and audit logging (ADMIN only)")
public class AdminController {

    private final AuthService authService;
    private final AdminService adminService;

    @GetMapping("/users")
    @Operation(summary = "List/search registered users (ADMIN only)")
    public ResponseEntity<List<UserResponse>> listUsers(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        if (search != null && !search.isBlank()) {
            return ResponseEntity.ok(adminService.searchUsers(search, page, size).content());
        }
        return ResponseEntity.ok(authService.listAllUsers());
    }

    @GetMapping("/users/paged")
    @Operation(summary = "Paginated user search (ADMIN only)")
    public ResponseEntity<PagedResponse<UserResponse>> searchUsersPaged(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(adminService.searchUsers(search, page, size));
    }

    @PutMapping("/users/{userId}/role")
    @Operation(summary = "Update a user's role with audit logging (ADMIN only)")
    public ResponseEntity<UserResponse> updateUserRole(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserRoleRequest request,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(adminService.updateUserRole(userId, request.role(), admin));
    }

    @PutMapping("/users/{userId}/status")
    @Operation(summary = "Suspend or reactivate a user (ADMIN only)")
    public ResponseEntity<Map<String, Object>> updateUserStatus(
            @PathVariable Long userId,
            @RequestBody Map<String, Boolean> body,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        boolean enabled = Boolean.TRUE.equals(body.get("enabled"));
        return ResponseEntity.ok(adminService.setUserEnabled(userId, enabled, admin));
    }

    @GetMapping("/rooms")
    @Operation(summary = "List all rooms including private rooms (ADMIN only)")
    public ResponseEntity<PagedResponse<AuctionRoomSummaryResponse>> listAllRooms(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) RoomStatus status,
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(adminService.listAllRooms(search, status, category, page, size));
    }

    @PostMapping("/rooms/{roomCode}/close")
    @Operation(summary = "Force-close any auction room with audit logging (ADMIN only)")
    public ResponseEntity<AuctionRoomSummaryResponse> forceCloseRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(adminService.forceCloseRoom(roomCode, admin));
    }

    @GetMapping("/chat/reported")
    @Operation(summary = "View reported chat messages (ADMIN only)")
    public ResponseEntity<List<ChatMessageResponse>> reportedMessages() {
        return ResponseEntity.ok(adminService.listReportedChatMessages());
    }

    @DeleteMapping("/rooms/{roomCode}/chat/{messageId}")
    @Operation(summary = "Remove a reported chat message with audit logging (ADMIN only)")
    public ResponseEntity<ChatMessageResponse> removeReportedMessage(
            @PathVariable String roomCode,
            @PathVariable Long messageId,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(adminService.moderateRemoveMessage(roomCode, messageId, admin));
    }

    @GetMapping("/audit-logs")
    @Operation(summary = "View paginated administrative audit logs (ADMIN only)")
    public ResponseEntity<PagedResponse<Map<String, Object>>> auditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(adminService.getAuditLogs(page, size));
    }
}
