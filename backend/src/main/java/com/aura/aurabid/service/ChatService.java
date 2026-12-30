package com.aura.aurabid.service;

import com.aura.aurabid.dto.ChatMessageResponse;
import com.aura.aurabid.dto.SendChatMessageRequest;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.ChatMessage;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.exception.InvalidRequestException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.ChatMessageRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class ChatService {

    private static final int MAX_MESSAGES_PER_WINDOW = 5;
    private static final long RATE_LIMIT_WINDOW_MS = 10_000L;

    private final ChatMessageRepository chatMessageRepository;
    private final AuctionRoomRepository roomRepository;
    private final ParticipantRepository participantRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private final Map<Long, Deque<Long>> userMessageTimestamps = new ConcurrentHashMap<>();

    @Transactional(readOnly = true)
    public List<ChatMessageResponse> getRoomHistory(String roomCode, CustomUserDetails currentUser) {
        AuctionRoom room = findRoom(roomCode);
        assertCanAccessChat(room, currentUser);
        return chatMessageRepository
                .findByRoomIdOrderByCreatedAtAscIdAsc(room.getId(), PageRequest.of(0, 100))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ChatMessageResponse sendMessage(
            String roomCode,
            SendChatMessageRequest request,
            CustomUserDetails currentUser
    ) {
        if (currentUser == null) {
            throw new UnauthorizedHostException("Sign in to send chat messages");
        }
        AuctionRoom room = findRoom(roomCode);
        assertCanAccessChat(room, currentUser);
        checkRateLimit(currentUser.getId());

        User sender = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        ChatMessage saved = chatMessageRepository.save(ChatMessage.builder()
                .room(room)
                .sender(sender)
                .senderName(sender.getFullName())
                .content(request.content().trim())
                .removed(false)
                .reported(false)
                .build());

        ChatMessageResponse response = toResponse(saved);
        messagingTemplate.convertAndSend("/topic/auction/" + room.getRoomCode() + "/chat", response);
        return response;
    }

    @Transactional
    public ChatMessageResponse reportMessage(String roomCode, Long messageId, String reason, CustomUserDetails currentUser) {
        AuctionRoom room = findRoom(roomCode);
        assertCanAccessChat(room, currentUser);
        ChatMessage msg = chatMessageRepository.findByIdAndRoomId(messageId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Chat message not found"));
        msg.setReported(true);
        msg.setReportReason((reason != null && !reason.isBlank()) ? reason.trim().substring(0, Math.min(250, reason.trim().length())) : "Flagged by user");
        return toResponse(chatMessageRepository.save(msg));
    }

    @Transactional
    public ChatMessageResponse removeMessage(String roomCode, Long messageId, CustomUserDetails currentUser) {
        AuctionRoom room = findRoom(roomCode);
        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isHost = room.getHost().getId().equals(currentUser.getId());
        if (!isAdmin && !isHost) {
            throw new UnauthorizedHostException("Only the room host or ADMIN can remove chat messages");
        }
        ChatMessage msg = chatMessageRepository.findByIdAndRoomId(messageId, room.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Chat message not found"));
        msg.setRemoved(true);
        ChatMessageResponse response = toResponse(chatMessageRepository.save(msg));
        messagingTemplate.convertAndSend("/topic/auction/" + room.getRoomCode() + "/chat", response);
        return response;
    }

    private void checkRateLimit(Long userId) {
        long now = Instant.now().toEpochMilli();
        Deque<Long> deque = userMessageTimestamps.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (deque) {
            while (!deque.isEmpty() && now - deque.peekFirst() > RATE_LIMIT_WINDOW_MS) {
                deque.pollFirst();
            }
            if (deque.size() >= MAX_MESSAGES_PER_WINDOW) {
                throw new InvalidRequestException("Rate limit exceeded: please wait a moment before sending more messages");
            }
            deque.addLast(now);
        }
    }

    private AuctionRoom findRoom(String roomCode) {
        return roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
    }

    private void assertCanAccessChat(AuctionRoom room, CustomUserDetails currentUser) {
        if (!room.isPrivate()) {
            return;
        }
        if (currentUser == null) {
            throw new UnauthorizedHostException("Private room chat requires membership");
        }
        boolean allowed = currentUser.getRole() == Role.ADMIN
                || room.getHost().getId().equals(currentUser.getId())
                || participantRepository.existsByRoomIdAndUserId(room.getId(), currentUser.getId());
        if (!allowed) {
            throw new UnauthorizedHostException("You do not have permission to access chat in private room " + room.getRoomCode());
        }
    }

    private ChatMessageResponse toResponse(ChatMessage msg) {
        return new ChatMessageResponse(
                msg.getId(),
                msg.getRoom().getRoomCode(),
                msg.getSender().getId(),
                msg.getSenderName(),
                msg.isRemoved() ? "[Message removed by moderator]" : msg.getContent(),
                msg.isRemoved(),
                msg.isReported(),
                msg.getReportReason(),
                msg.getCreatedAt()
        );
    }
}
