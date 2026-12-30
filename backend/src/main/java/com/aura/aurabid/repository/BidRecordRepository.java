package com.aura.aurabid.repository;

import com.aura.aurabid.entity.BidRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface BidRecordRepository extends JpaRepository<BidRecord, Long> {
    List<BidRecord> findTop20ByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(Long roomId, Long itemId);
    List<BidRecord> findByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(Long roomId, Long itemId);
    List<BidRecord> findTop25ByRoomIdOrderByPlacedAtDescIdDesc(Long roomId);
    List<BidRecord> findByRoomIdOrderByPlacedAtDescIdDesc(Long roomId);
    boolean existsByItemId(Long itemId);
    long countByRoomId(Long roomId);

    @Query("SELECT b FROM BidRecord b JOIN FETCH b.room r JOIN FETCH b.participant p LEFT JOIN FETCH p.user WHERE (:since IS NULL OR b.placedAt >= :since) ORDER BY b.placedAt DESC")
    List<BidRecord> findBidsSince(@Param("since") Instant since);

    @Query("SELECT b FROM BidRecord b JOIN FETCH b.room r WHERE (:hostId IS NULL OR r.host.id = :hostId) ORDER BY b.placedAt DESC")
    List<BidRecord> findAllForAnalytics(@Param("hostId") Long hostId);

    @Query("SELECT b FROM BidRecord b JOIN FETCH b.item i JOIN FETCH b.room r JOIN FETCH b.participant p WHERE p.user.id = :userId ORDER BY b.placedAt DESC")
    List<BidRecord> findRecentByUserId(@Param("userId") Long userId);
}
