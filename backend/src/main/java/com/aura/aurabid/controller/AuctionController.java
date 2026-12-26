package com.aura.aurabid.controller;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.AuctionItemResponse;
import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.BidRecordResponse;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.dto.ParticipantResponse;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.dto.RoomStateResponse;
import com.aura.aurabid.service.AuctionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/auctions")
@RequiredArgsConstructor
public class AuctionController {

    private final AuctionService auctionService;

    @GetMapping
    public ResponseEntity<List<AuctionRoomSummaryResponse>> listRooms() {
        return ResponseEntity.ok(auctionService.listRooms());
    }

    @PostMapping
    public ResponseEntity<CreateRoomResponse> createRoom(@Valid @RequestBody CreateRoomRequest request) {
        CreateRoomResponse created = auctionService.createRoom(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{roomCode}")
    public ResponseEntity<RoomStateResponse> getRoomState(@PathVariable String roomCode) {
        return ResponseEntity.ok(auctionService.getRoomState(roomCode));
    }

    @PostMapping("/{roomCode}/join")
    public ResponseEntity<ParticipantResponse> joinRoom(
            @PathVariable String roomCode,
            @Valid @RequestBody JoinRoomRequest request
    ) {
        ParticipantResponse participant = auctionService.joinRoom(roomCode, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(participant);
    }

    @PostMapping("/{roomCode}/items")
    public ResponseEntity<AuctionItemResponse> addItem(
            @PathVariable String roomCode,
            @Valid @RequestBody AddItemRequest request,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken
    ) {
        AuctionItemResponse item = auctionService.addItem(roomCode, request, hostToken);
        return ResponseEntity.status(HttpStatus.CREATED).body(item);
    }

    @PostMapping("/{roomCode}/next-item")
    public ResponseEntity<AuctionItemResponse> startNextItem(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken
    ) {
        return ResponseEntity.ok(auctionService.startNextItem(roomCode, hostToken));
    }

    @PostMapping("/{roomCode}/hammer")
    public ResponseEntity<AuctionItemResponse> hammerCurrentItem(
            @PathVariable String roomCode,
            @RequestHeader(value = "X-Host-Token", required = false) String hostToken
    ) {
        return ResponseEntity.ok(auctionService.hammerCurrentItem(roomCode, hostToken));
    }

    @PostMapping("/{roomCode}/bid")
    public ResponseEntity<BidRecordResponse> placeBid(
            @PathVariable String roomCode,
            @Valid @RequestBody PlaceBidRequest request
    ) {
        return ResponseEntity.ok(auctionService.placeBid(roomCode, request));
    }
}
