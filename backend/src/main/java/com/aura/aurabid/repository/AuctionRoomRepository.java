package com.aura.aurabid.repository;

import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.RoomStatus;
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

    @Query("""
            SELECT r FROM AuctionRoom r
            WHERE (:status IS NULL OR r.status = :status)
              AND (:search IS NULL OR :search = ''
                   OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(r.roomCode) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY r.createdAt DESC
            """)
    List<AuctionRoom> searchRooms(@Param("search") String search, @Param("status") RoomStatus status);
}
