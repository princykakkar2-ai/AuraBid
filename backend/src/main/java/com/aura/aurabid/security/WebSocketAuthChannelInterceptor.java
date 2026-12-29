package com.aura.aurabid.security;

import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.RevokedTokenRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.Optional;

@Component
@RequiredArgsConstructor
@Slf4j
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {

    private static final String BEARER_PREFIX = "Bearer ";
    private static final String AUCTION_TOPIC_PREFIX = "/topic/auction/";

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final RevokedTokenRepository revokedTokenRepository;
    private final AuctionRoomRepository roomRepository;
    private final ParticipantRepository participantRepository;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        if (command == StompCommand.CONNECT) {
            authenticateConnect(accessor);
        } else if (command == StompCommand.SUBSCRIBE) {
            authorizeSubscribe(accessor);
        } else if (command == StompCommand.SEND) {
            authorizeSend(accessor);
        }
        return message;
    }

    private void authenticateConnect(StompHeaderAccessor accessor) {
        String authHeader = accessor.getFirstNativeHeader(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            // Allow read-only anonymous CONNECT for public rooms; private room SUBSCRIBE and SEND are blocked below.
            return;
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (token.isEmpty()) {
            return;
        }

        String tokenHash = TokenHashUtil.sha256Hex(token);
        if (revokedTokenRepository.existsByTokenHash(tokenHash)) {
            throw new MessageDeliveryException("WebSocket authentication failed: token has been revoked");
        }

        try {
            Claims claims = jwtService.parseAndValidate(token);
            String email = claims.getSubject();
            UserDetails userDetails = userDetailsService.loadUserByUsername(email);
            if (!userDetails.isEnabled()) {
                throw new MessageDeliveryException("WebSocket authentication failed: account disabled");
            }
            Authentication auth = new UsernamePasswordAuthenticationToken(
                    userDetails, null, userDetails.getAuthorities()
            );
            accessor.setUser(auth);
        } catch (JwtException | IllegalArgumentException | UsernameNotFoundException ex) {
            log.debug("Rejected WebSocket CONNECT with invalid JWT: {}", ex.getMessage());
            throw new MessageDeliveryException("WebSocket authentication failed: invalid or expired JWT");
        }
    }

    private void authorizeSubscribe(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }

        if (destination.startsWith(AUCTION_TOPIC_PREFIX)) {
            String roomCode = destination.substring(AUCTION_TOPIC_PREFIX.length()).trim();
            if (roomCode.isEmpty() || roomCode.contains("/")) {
                throw new MessageDeliveryException("Invalid room subscription destination");
            }

            Optional<AuctionRoom> roomOpt = roomRepository.findByRoomCodeIgnoreCase(roomCode);
            if (roomOpt.isEmpty()) {
                throw new MessageDeliveryException("Cannot subscribe: auction room not found");
            }

            AuctionRoom room = roomOpt.get();
            if (!room.isPrivate()) {
                return;
            }

            CustomUserDetails user = extractUser(accessor.getUser());
            if (user == null) {
                throw new MessageDeliveryException("Authentication required to subscribe to private room " + room.getRoomCode());
            }

            boolean isAdmin = user.getRole() == Role.ADMIN;
            boolean isHost = room.getHost().getId().equals(user.getId());
            boolean isParticipant = participantRepository.existsByRoomIdAndUserId(room.getId(), user.getId());
            if (!isAdmin && !isHost && !isParticipant) {
                throw new MessageDeliveryException("Access denied to private room " + room.getRoomCode());
            }
        }
    }

    private void authorizeSend(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination != null && destination.startsWith("/app/")) {
            CustomUserDetails user = extractUser(accessor.getUser());
            if (user == null) {
                throw new MessageDeliveryException("Authentication required to send auction messages");
            }
        }
    }

    private CustomUserDetails extractUser(Principal principal) {
        if (principal instanceof Authentication auth && auth.getPrincipal() instanceof CustomUserDetails details) {
            return details;
        }
        return null;
    }
}
