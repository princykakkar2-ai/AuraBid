package com.aura.aurabid.service;

import com.aura.aurabid.dto.WatchlistItemResponse;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.NotificationType;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.entity.WatchlistEntry;
import com.aura.aurabid.exception.DuplicateResourceException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.repository.WatchlistRepository;
import com.aura.aurabid.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class WatchlistService {

    private final WatchlistRepository watchlistRepository;
    private final AuctionRoomRepository roomRepository;
    private final ParticipantRepository participantRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<WatchlistItemResponse> getMyWatchlist(Long userId) {
        return watchlistRepository.findByUserIdWithRoom(userId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public WatchlistItemResponse addToWatchlist(String roomCode, CustomUserDetails currentUser) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        AuctionRoom room = roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));

        if (room.isPrivate()
                && currentUser.getRole() != Role.ADMIN
                && !room.getHost().getId().equals(currentUser.getId())
                && !participantRepository.existsByRoomIdAndUserId(room.getId(), user.getId())) {
            throw new UnauthorizedHostException("You cannot watch a private room you do not have access to");
        }

        if (watchlistRepository.existsByUserIdAndRoomId(user.getId(), room.getId())) {
            throw new DuplicateResourceException("Room " + room.getRoomCode() + " is already in your watchlist");
        }

        WatchlistEntry saved = watchlistRepository.save(WatchlistEntry.builder()
                .user(user)
                .room(room)
                .build());
        return toResponse(saved);
    }

    @Transactional
    public void removeFromWatchlist(String roomCode, Long userId) {
        AuctionRoom room = roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));
        watchlistRepository.deleteByUserIdAndRoomId(userId, room.getId());
    }

    @Transactional
    public void notifyWatchersOnRoomStart(AuctionRoom room) {
        watchlistRepository.findByRoomIdWithUser(room.getId()).forEach(entry ->
                notificationService.notifyUser(
                        entry.getUser(),
                        NotificationType.WATCHED_AUCTION_STARTED,
                        "Watched Auction Started",
                        room.getTitle() + " (" + room.getRoomCode() + ") is now LIVE!",
                        room.getRoomCode()
                )
        );
    }

    private WatchlistItemResponse toResponse(WatchlistEntry entry) {
        AuctionRoom r = entry.getRoom();
        return new WatchlistItemResponse(
                entry.getId(),
                r.getRoomCode(),
                r.getTitle(),
                r.getCategory(),
                r.getHostName(),
                r.getStatus(),
                r.isPrivate(),
                entry.getCreatedAt()
        );
    }
}
