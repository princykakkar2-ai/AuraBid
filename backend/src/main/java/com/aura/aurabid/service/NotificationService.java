package com.aura.aurabid.service;

import com.aura.aurabid.dto.NotificationResponse;
import com.aura.aurabid.dto.PagedResponse;
import com.aura.aurabid.entity.Notification;
import com.aura.aurabid.entity.NotificationType;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public NotificationResponse notifyUser(
            User recipient,
            NotificationType type,
            String title,
            String message,
            String roomCode
    ) {
        if (recipient == null) {
            return null;
        }
        // Respect user notification preferences
        if (type == NotificationType.OUTBID && !recipient.isNotifyOutbid()) {
            return null;
        }
        if ((type == NotificationType.AUCTION_STARTED || type == NotificationType.WATCHED_AUCTION_STARTED)
                && !recipient.isNotifyRoomStart()) {
            return null;
        }
        if (type == NotificationType.ITEM_WON && !recipient.isNotifyWon()) {
            return null;
        }

        Notification saved = notificationRepository.save(Notification.builder()
                .user(recipient)
                .type(type)
                .title(title)
                .message(message)
                .roomCode(roomCode)
                .read(false)
                .build());

        NotificationResponse dto = toResponse(saved);
        try {
            messagingTemplate.convertAndSendToUser(
                    recipient.getEmail(),
                    "/queue/notifications",
                    dto
            );
        } catch (Exception ex) {
            // Notification delivery must never disrupt core bidding transactions
            log.debug("Could not push live notification to user {}: {}", recipient.getId(), ex.getMessage());
        }
        return dto;
    }

    @Transactional(readOnly = true)
    public PagedResponse<NotificationResponse> getMyNotifications(Long userId, int page, int size) {
        int safeSize = Math.max(1, Math.min(size, 50));
        int safePage = Math.max(0, page);
        Page<NotificationResponse> result = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(safePage, safeSize))
                .map(this::toResponse);
        return PagedResponse.from(result);
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public NotificationResponse markAsRead(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        notification.setRead(true);
        return toResponse(notificationRepository.save(notification));
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        return notificationRepository.markAllReadByUserId(userId);
    }

    private NotificationResponse toResponse(Notification n) {
        return new NotificationResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getMessage(),
                n.getRoomCode(),
                n.isRead(),
                n.getCreatedAt()
        );
    }
}
