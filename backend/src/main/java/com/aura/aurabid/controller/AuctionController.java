package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.AuctionItemResponse;
import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.BidRecordResponse;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.dto.PagedResponse;
import com.aura.aurabid.dto.ParticipantResponse;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.dto.RoomStateResponse;
import com.aura.aurabid.dto.TimerSnapshot;
import com.aura.aurabid.dto.UpdateItemRequest;
import com.aura.aurabid.dto.UpdateRoomRequest;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AuctionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auctions")
@RequiredArgsConstructor
@Tag(name = "Auction Rooms", description = "Multi-room auction management, timer controls, item CRUD, bid history, and live bidding")
public class AuctionController {

    private final AuctionService auctionService;

    @GetMapping
    @Operation(summary = "Explore auction rooms", description = "Search by title/code and filter by UPCOMING, LIVE, or COMPLETED status.")
    public ResponseEntity<List<AuctionRoomSummaryResponse>> listRooms(
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "status", required = false) RoomStatus status,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.listRooms(search, status, currentUser));
    }

    @GetMapping("/discover")
    @Operation(summary = "Paginated auction discovery with search, status, category, and sorting")
    public ResponseEntity<PagedResponse<AuctionRoomSummaryResponse>> discoverRooms(
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "status", required = false) RoomStatus status,
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "sort", defaultValue = "newest") String sort,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "9") int size,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.discoverRooms(search, status, category, sort, page, size, currentUser));
    }

    @GetMapping("/categories")
    @Operation(summary = "List distinct auction room categories")
    public ResponseEntity<List<String>> listCategories() {
        return ResponseEntity.ok(auctionService.listCategories());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('HOST', 'ADMIN')")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Create an auction room (HOST/ADMIN)")
    public ResponseEntity<CreateRoomResponse> createRoom(
            @Valid @RequestBody CreateRoomRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auctionService.createRoom(request, currentUser));
    }

    @GetMapping("/{roomCode}")
    @Operation(summary = "Get full room state snapshot including live timer")
    public ResponseEntity<RoomStateResponse> getRoomState(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Invite-Code", required = false) String inviteCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.getRoomState(roomCode, inviteCode, currentUser));
    }

    @PutMapping("/{roomCode}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Update room details (room creator or ADMIN)")
    public ResponseEntity<AuctionRoomSummaryResponse> updateRoom(
            @PathVariable String roomCode,
            @Valid @RequestBody UpdateRoomRequest request,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.updateRoom(roomCode, request, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/close")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Close an active auction room (room creator or ADMIN)")
    public ResponseEntity<AuctionRoomSummaryResponse> closeRoom(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.closeRoom(roomCode, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/join")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Join an auction room as a participant")
    public ResponseEntity<ParticipantResponse> joinRoom(
            @PathVariable String roomCode,
            @Valid @RequestBody JoinRoomRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auctionService.joinRoom(roomCode, request, currentUser));
    }

    @GetMapping("/{roomCode}/items")
    @Operation(summary = "List all items in a room")
    public ResponseEntity<List<AuctionItemResponse>> listItems(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Invite-Code", required = false) String inviteCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.listRoomItems(roomCode, inviteCode, currentUser));
    }

    @PostMapping("/{roomCode}/items")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Add an item to the room queue (room creator or ADMIN)")
    public ResponseEntity<AuctionItemResponse> addItem(
            @PathVariable String roomCode,
            @Valid @RequestBody AddItemRequest request,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auctionService.addItem(roomCode, request, hostToken, currentUser));
    }

    @PutMapping("/{roomCode}/items/{itemId}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Edit an UPCOMING item (room creator or ADMIN)")
    public ResponseEntity<AuctionItemResponse> updateItem(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @Valid @RequestBody UpdateItemRequest request,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.updateItem(roomCode, itemId, request, hostToken, currentUser));
    }

    @DeleteMapping("/{roomCode}/items/{itemId}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Remove an UPCOMING item (room creator or ADMIN)")
    public ResponseEntity<Map<String, String>> removeItem(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        auctionService.removeItem(roomCode, itemId, hostToken, currentUser);
        return ResponseEntity.ok(Map.of("message", "Item removed successfully"));
    }

    @PostMapping("/{roomCode}/items/{itemId}/select")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Select a specific UPCOMING item to put LIVE on stage (room creator or ADMIN)")
    public ResponseEntity<AuctionItemResponse> selectItemForStage(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.selectItemForStage(roomCode, itemId, hostToken, currentUser));
    }

    @GetMapping("/{roomCode}/items/{itemId}/bids")
    @Operation(summary = "Get bid history for a specific item")
    public ResponseEntity<List<BidRecordResponse>> getItemBidHistory(
            @PathVariable String roomCode,
            @PathVariable Long itemId,
            @RequestHeader(value = "X-Invite-Code", required = false) String inviteCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.getItemBidHistory(roomCode, itemId, inviteCode, currentUser));
    }

    @GetMapping("/{roomCode}/bids")
    @Operation(summary = "Get full bid history for a room")
    public ResponseEntity<List<BidRecordResponse>> getRoomBidHistory(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Invite-Code", required = false) String inviteCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.getRoomBidHistory(roomCode, inviteCode, currentUser));
    }

    @PostMapping("/{roomCode}/next-item")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Move next UPCOMING item to LIVE (room creator or ADMIN)")
    public ResponseEntity<AuctionItemResponse> startNextItem(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.startNextItem(roomCode, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/timer/start")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Start the 30-second countdown timer (room creator or ADMIN)")
    public ResponseEntity<TimerSnapshot> startTimer(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.startTimer(roomCode, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/timer/pause")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Pause the live countdown timer (room creator or ADMIN)")
    public ResponseEntity<TimerSnapshot> pauseTimer(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.pauseTimer(roomCode, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/timer/resume")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Resume the paused countdown timer (room creator or ADMIN)")
    public ResponseEntity<TimerSnapshot> resumeTimer(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.resumeTimer(roomCode, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/hammer")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "End current live item (SOLD if leading bidder exists, else UNSOLD)")
    public ResponseEntity<AuctionItemResponse> hammerCurrentItem(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.hammerCurrentItem(roomCode, hostToken, currentUser));
    }

    @PostMapping("/{roomCode}/bid")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Place a live bid on the active item (resets timer to 30s)")
    public ResponseEntity<BidRecordResponse> placeBid(
            @PathVariable String roomCode,
            @Valid @RequestBody PlaceBidRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(auctionService.placeBid(roomCode, request, currentUser));
    }
}
