package com.aura.aurabid.repository;

import com.aura.aurabid.entity.WatchlistEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface WatchlistRepository extends JpaRepository<WatchlistEntry, Long> {
    @Query("SELECT w FROM WatchlistEntry w JOIN FETCH w.room r JOIN FETCH r.host WHERE w.user.id = :userId ORDER BY w.createdAt DESC")
    List<WatchlistEntry> findByUserIdWithRoom(@Param("userId") Long userId);

    @Query("SELECT w FROM WatchlistEntry w JOIN FETCH w.user WHERE w.room.id = :roomId")
    List<WatchlistEntry> findByRoomIdWithUser(@Param("roomId") Long roomId);

    boolean existsByUserIdAndRoomId(Long userId, Long roomId);
    Optional<WatchlistEntry> findByUserIdAndRoomId(Long userId, Long roomId);
    void deleteByUserIdAndRoomId(Long userId, Long roomId);
}
