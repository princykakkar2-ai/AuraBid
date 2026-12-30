package com.aura.aurabid.repository;

import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.RoomStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AuctionRoomRepository extends JpaRepository<AuctionRoom, Long> {
    Optional<AuctionRoom> findByRoomCodeIgnoreCase(String roomCode);
    boolean existsByRoomCodeIgnoreCase(String roomCode);
    List<AuctionRoom> findAllByOrderByCreatedAtDesc();
    List<AuctionRoom> findByHostIdOrderByCreatedAtDesc(Long hostId);
    long countByHostId(Long hostId);
    long countByStatus(RoomStatus status);

    @Query("""
            SELECT r FROM AuctionRoom r
            WHERE (:status IS NULL OR r.status = :status)
              AND (:search IS NULL OR :search = ''
                   OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(r.roomCode) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY r.createdAt DESC
            """)
    List<AuctionRoom> searchRooms(@Param("search") String search, @Param("status") RoomStatus status);

    @Query("""
            SELECT r FROM AuctionRoom r
            WHERE (:status IS NULL OR r.status = :status)
              AND (:category IS NULL OR :category = '' OR LOWER(r.category) = LOWER(:category))
              AND (:search IS NULL OR :search = ''
                   OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(r.roomCode) LIKE LOWER(CONCAT('%', :search, '%')))
              AND (r.isPrivate = false OR (:userId IS NOT NULL AND (r.host.id = :userId OR EXISTS (
                    SELECT p.id FROM Participant p WHERE p.room.id = r.id AND p.user.id = :userId
              ))))
            """)
    Page<AuctionRoom> discoverRooms(
            @Param("search") String search,
            @Param("status") RoomStatus status,
            @Param("category") String category,
            @Param("userId") Long userId,
            Pageable pageable
    );

    @Query("""
            SELECT r FROM AuctionRoom r
            WHERE (:status IS NULL OR r.status = :status)
              AND (:category IS NULL OR :category = '' OR LOWER(r.category) = LOWER(:category))
              AND (:search IS NULL OR :search = ''
                   OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(r.roomCode) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<AuctionRoom> discoverAllRoomsForAdmin(
            @Param("search") String search,
            @Param("status") RoomStatus status,
            @Param("category") String category,
            Pageable pageable
    );

    @Query("SELECT DISTINCT r.category FROM AuctionRoom r ORDER BY r.category ASC")
    List<String> findDistinctCategories();
}
