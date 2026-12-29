package com.aura.aurabid.controller;

import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.exception.InvalidRequestException;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AuctionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import java.util.Map;

@Controller
@RequiredArgsConstructor
@Slf4j
public class AuctionWebSocketController {

    private final AuctionService auctionService;

    @MessageMapping("/auction/{roomCode}/bid")
    public void submitBid(
            @DestinationVariable String roomCode,
            @Valid @Payload PlaceBidRequest request,
            Principal principal
    ) {
        CustomUserDetails user = requireUser(principal);
        auctionService.placeBid(roomCode, request, user);
    }

    @MessageMapping("/auction/{roomCode}/control/{action}")
    public void hostControl(
            @DestinationVariable String roomCode,
            @DestinationVariable String action,
            Principal principal
    ) {
        CustomUserDetails user = requireUser(principal);
        switch (action.toLowerCase()) {
            case "start" -> auctionService.startTimer(roomCode, null, user);
            case "pause" -> auctionService.pauseTimer(roomCode, null, user);
            case "resume" -> auctionService.resumeTimer(roomCode, null, user);
            case "end", "hammer" -> auctionService.hammerCurrentItem(roomCode, null, user);
            case "next" -> auctionService.startNextItem(roomCode, null, user);
            case "close" -> auctionService.closeRoom(roomCode, null, user);
            default -> throw new InvalidRequestException("Unknown host control action: " + action);
        }
    }

    @MessageExceptionHandler(Exception.class)
    @SendToUser("/queue/errors")
    public Map<String, Object> handleWebSocketError(Exception ex) {
        log.debug("WebSocket message rejected: {}", ex.getMessage());
        return Map.of(
                "type", "ERROR",
                "message", ex.getMessage() != null ? ex.getMessage() : "Action rejected",
                "timestamp", Instant.now().toString()
        );
    }

    private CustomUserDetails requireUser(Principal principal) {
        if (principal instanceof Authentication auth && auth.getPrincipal() instanceof CustomUserDetails details) {
            return details;
        }
        throw new InvalidRequestException("Authenticated user required for WebSocket actions");
    }
}
