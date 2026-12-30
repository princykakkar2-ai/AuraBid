package com.aura.aurabid.service;

import com.aura.aurabid.dto.AuctionRoomSummaryResponse;
import com.aura.aurabid.dto.ChatMessageResponse;
import com.aura.aurabid.dto.PagedResponse;
import com.aura.aurabid.dto.UserResponse;
import com.aura.aurabid.entity.AdminAuditLog;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.repository.AdminAuditLogRepository;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import com.aura.aurabid.repository.ChatMessageRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final AuctionRoomRepository roomRepository;
    private final ParticipantRepository participantRepository;
    private final AuctionItemRepository itemRepository;
    private final BidRecordRepository bidRecordRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final AdminAuditLogRepository auditLogRepository;
    private final AuctionService auctionService;
    private final ChatService chatService;

    @Transactional(readOnly = true)
    public PagedResponse<UserResponse> searchUsers(String search, int page, int size) {
        int safeSize = Math.max(1, Math.min(size, 50));
        Page<UserResponse> result = userRepository
                .searchUsers(search != null && !search.isBlank() ? search.trim() : null,
                        PageRequest.of(Math.max(0, page), safeSize))
                .map(u -> new UserResponse(u.getId(), u.getFullName(), u.getEmail(), u.getRole(), u.getCreatedAt(), u.getUpdatedAt()));
        return PagedResponse.from(result);
    }

    @Transactional
    public Map<String, Object> setUserEnabled(Long userId, boolean enabled, CustomUserDetails admin) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));
        target.setEnabled(enabled);
        userRepository.save(target);

        recordAudit(admin, enabled ? "USER_REACTIVATED" : "USER_SUSPENDED", "USER",
                String.valueOf(userId), "Set enabled=" + enabled + " for " + target.getEmail());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("id", target.getId());
        res.put("fullName", target.getFullName());
        res.put("email", target.getEmail());
        res.put("role", target.getRole().name());
        res.put("enabled", target.isEnabled());
        return res;
    }

    @Transactional
    public UserResponse updateUserRole(Long userId, Role role, CustomUserDetails admin) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));
        Role oldRole = target.getRole();
        target.setRole(role);
        userRepository.save(target);

        recordAudit(admin, "USER_ROLE_CHANGED", "USER",
                String.valueOf(userId), "Changed role from " + oldRole + " to " + role);

        return new UserResponse(target.getId(), target.getFullName(), target.getEmail(), target.getRole(), target.getCreatedAt(), target.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public PagedResponse<AuctionRoomSummaryResponse> listAllRooms(
            String search,
            RoomStatus status,
            String category,
            int page,
            int size
    ) {
        int safeSize = Math.max(1, Math.min(size, 50));
        Page<AuctionRoom> p = roomRepository.discoverAllRoomsForAdmin(
                search != null && !search.isBlank() ? search.trim() : null,
                status,
                category != null && !category.isBlank() ? category.trim() : null,
                PageRequest.of(Math.max(0, page), safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PagedResponse.from(p.map(r -> new AuctionRoomSummaryResponse(
                r.getId(),
                r.getRoomCode(),
                r.getTitle(),
                r.getDescription(),
                r.getCategory(),
                r.getDefaultBudgetPerParticipant(),
                r.getHost().getId(),
                r.getHostName(),
                r.getStatus(),
                r.isPrivate(),
                participantRepository.countByRoomId(r.getId()),
                itemRepository.countByRoomId(r.getId()),
                itemRepository.countByRoomIdAndStatus(r.getId(), ItemStatus.LIVE),
                itemRepository.countByRoomIdAndStatus(r.getId(), ItemStatus.UPCOMING),
                itemRepository.countByRoomIdAndStatus(r.getId(), ItemStatus.SOLD),
                bidRecordRepository.countByRoomId(r.getId()),
                r.getCreatedAt(),
                r.getUpdatedAt()
        )));
    }

    @Transactional
    public AuctionRoomSummaryResponse forceCloseRoom(String roomCode, CustomUserDetails admin) {
        AuctionRoomSummaryResponse closed = auctionService.closeRoom(roomCode, null, admin);
        recordAudit(admin, "ROOM_CLOSED_BY_ADMIN", "ROOM", roomCode, "Force-closed auction room " + closed.title());
        return closed;
    }

    @Transactional(readOnly = true)
    public List<ChatMessageResponse> listReportedChatMessages() {
        return chatMessageRepository.findReportedActiveMessages().stream()
                .map(c -> new ChatMessageResponse(
                        c.getId(),
                        c.getRoom().getRoomCode(),
                        c.getSender().getId(),
                        c.getSenderName(),
                        c.getContent(),
                        c.isRemoved(),
                        c.isReported(),
                        c.getReportReason(),
                        c.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public ChatMessageResponse moderateRemoveMessage(String roomCode, Long messageId, CustomUserDetails admin) {
        ChatMessageResponse removed = chatService.removeMessage(roomCode, messageId, admin);
        recordAudit(admin, "CHAT_MESSAGE_REMOVED", "CHAT_MESSAGE", String.valueOf(messageId),
                "Removed reported message in room " + roomCode);
        return removed;
    }

    @Transactional(readOnly = true)
    public PagedResponse<Map<String, Object>> getAuditLogs(int page, int size) {
        int safeSize = Math.max(1, Math.min(size, 50));
        Page<Map<String, Object>> result = auditLogRepository
                .findAllByOrderByCreatedAtDesc(PageRequest.of(Math.max(0, page), safeSize))
                .map(log -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", log.getId());
                    m.put("adminEmail", log.getAdminEmail());
                    m.put("action", log.getAction());
                    m.put("targetType", log.getTargetType());
                    m.put("targetId", log.getTargetId());
                    m.put("details", log.getDetails());
                    m.put("createdAt", log.getCreatedAt());
                    return m;
                });
        return PagedResponse.from(result);
    }

    private void recordAudit(CustomUserDetails admin, String action, String targetType, String targetId, String details) {
        User adminEntity = userRepository.findById(admin.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Admin user not found"));
        auditLogRepository.save(AdminAuditLog.builder()
                .adminUser(adminEntity)
                .adminEmail(adminEntity.getEmail())
                .action(action)
                .targetType(targetType)
                .targetId(targetId)
                .details(details)
                .build());
    }
}
