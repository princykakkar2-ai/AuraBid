package com.aura.aurabid.service;

import com.aura.aurabid.entity.User;
import com.aura.aurabid.exception.InvalidRequestException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ProfileService {

    private static final long MAX_AVATAR_BYTES = 2 * 1024 * 1024L; // 2 MB

    private final UserRepository userRepository;
    private final AuctionRoomRepository roomRepository;
    private final AuctionItemRepository itemRepository;
    private final ParticipantRepository participantRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getMyProfile(Long userId) {
        User user = findUser(userId);
        return buildProfileMap(user, true);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPublicProfile(Long userId) {
        User user = findUser(userId);
        if (!user.isPublicProfile()) {
            throw new UnauthorizedHostException("This user's profile is private");
        }
        return buildProfileMap(user, false);
    }

    @Transactional
    public Map<String, Object> updateMyProfile(Long userId, Map<String, Object> body) {
        User user = findUser(userId);

        // Security: explicitly allow only safe profile fields; ignore role, id, budget, enabled
        if (body.get("fullName") instanceof String name) {
            String trimmed = name.trim();
            if (trimmed.length() < 2 || trimmed.length() > 100) {
                throw new InvalidRequestException("Display name must be between 2 and 100 characters");
            }
            user.setFullName(trimmed);
        }
        if (body.get("bio") instanceof String bio) {
            if (bio.length() > 400) {
                throw new InvalidRequestException("Bio must be at most 400 characters");
            }
            user.setBio(bio.trim().isEmpty() ? null : bio.trim());
        }
        if (body.get("isPublicProfile") instanceof Boolean pub) {
            user.setPublicProfile(pub);
        }
        if (body.get("notifyOutbid") instanceof Boolean n) {
            user.setNotifyOutbid(n);
        }
        if (body.get("notifyRoomStart") instanceof Boolean n) {
            user.setNotifyRoomStart(n);
        }
        if (body.get("notifyWon") instanceof Boolean n) {
            user.setNotifyWon(n);
        }
        if (body.get("themePreference") instanceof String theme) {
            String t = theme.trim().toLowerCase();
            if (!"dark".equals(t) && !"light".equals(t)) {
                throw new InvalidRequestException("Theme preference must be 'dark' or 'light'");
            }
            user.setThemePreference(t);
        }

        User saved = userRepository.save(user);
        return buildProfileMap(saved, true);
    }

    @Transactional
    public Map<String, Object> uploadAvatar(Long userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidRequestException("Please select an image file");
        }
        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new InvalidRequestException("Profile picture must be 2 MB or smaller");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new InvalidRequestException("Failed to read uploaded image file");
        }

        // Security: detect image type from file magic bytes rather than trusting filename extension
        String detectedType = detectImageMimeType(bytes);
        if (detectedType == null) {
            throw new InvalidRequestException("Only valid PNG, JPEG, or WEBP images are allowed");
        }

        User user = findUser(userId);
        user.setAvatarData(bytes);
        user.setAvatarContentType(detectedType);
        userRepository.save(user);

        return Map.of(
                "message", "Profile picture updated",
                "avatarUrl", "/api/users/" + user.getId() + "/avatar",
                "contentType", detectedType
        );
    }

    @Transactional(readOnly = true)
    public User getAvatarOwner(Long userId) {
        User user = findUser(userId);
        if (user.getAvatarData() == null || user.getAvatarData().length == 0) {
            throw new ResourceNotFoundException("No avatar uploaded for this user");
        }
        return user;
    }

    private String detectImageMimeType(byte[] data) {
        if (data.length < 12) return null;
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((data[0] & 0xFF) == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47) {
            return "image/png";
        }
        // JPEG: FF D8 FF
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        // WEBP: "RIFF"...."WEBP"
        if (data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    private Map<String, Object> buildProfileMap(User user, boolean includePrivate) {
        long itemsWon = itemRepository.countItemsWonByUser(user.getId());
        long roomsHosted = roomRepository.countByHostId(user.getId());
        long roomsJoined = participantRepository.findByUserIdOrderByJoinedAtDesc(user.getId()).size();
        BigDecimal totalWonValue = itemRepository.sumSpentByUser(user.getId());
        if (totalWonValue == null) totalWonValue = BigDecimal.ZERO;

        List<String> achievements = new ArrayList<>();
        if (roomsJoined >= 1) achievements.add("First Auction Joined");
        if (itemsWon >= 1) achievements.add("Winning Bidder");
        if (itemsWon >= 5) achievements.add("Collector (5+ Wins)");
        if (roomsHosted >= 1) achievements.add("Auction Host");
        if (totalWonValue.compareTo(new BigDecimal("100")) >= 0) achievements.add("High Roller");

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId());
        map.put("fullName", user.getFullName());
        map.put("bio", user.getBio());
        map.put("hasAvatar", user.getAvatarData() != null && user.getAvatarData().length > 0);
        map.put("avatarUrl", (user.getAvatarData() != null && user.getAvatarData().length > 0)
                ? "/api/users/" + user.getId() + "/avatar" : null);
        map.put("isPublicProfile", user.isPublicProfile());
        map.put("createdAt", user.getCreatedAt());
        map.put("stats", Map.of(
                "itemsWon", itemsWon,
                "roomsHosted", roomsHosted,
                "roomsJoined", roomsJoined,
                "totalWinningBidValue", totalWonValue
        ));
        map.put("achievements", achievements);

        if (includePrivate) {
            map.put("email", user.getEmail());
            map.put("role", user.getRole().name());
            map.put("enabled", user.isEnabled());
            map.put("notifyOutbid", user.isNotifyOutbid());
            map.put("notifyRoomStart", user.isNotifyRoomStart());
            map.put("notifyWon", user.isNotifyWon());
            map.put("themePreference", user.getThemePreference());
        }
        return map;
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
