package com.aura.aurabid.repository;

import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.ItemStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface AuctionItemRepository extends JpaRepository<AuctionItem, Long> {
    List<AuctionItem> findByRoomIdOrderByQueueOrderAscIdAsc(Long roomId);
    Optional<AuctionItem> findByIdAndRoomId(Long id, Long roomId);
    Optional<AuctionItem> findFirstByRoomIdAndStatusOrderByQueueOrderAscIdAsc(Long roomId, ItemStatus status);
    Optional<AuctionItem> findFirstByRoomIdAndStatus(Long roomId, ItemStatus status);
    Optional<AuctionItem> findTopByRoomIdOrderByQueueOrderDesc(Long roomId);
    long countByRoomId(Long roomId);
    long countByRoomIdAndStatus(Long roomId, ItemStatus status);
    long countByStatus(ItemStatus status);

    @Query("SELECT COUNT(i) FROM AuctionItem i WHERE i.winner.user.id = :userId AND i.status = com.aura.aurabid.entity.ItemStatus.SOLD")
    long countItemsWonByUser(@Param("userId") Long userId);

    @Query("SELECT COALESCE(SUM(i.soldPrice), 0) FROM AuctionItem i WHERE i.winner.user.id = :userId AND i.status = com.aura.aurabid.entity.ItemStatus.SOLD")
    BigDecimal sumSpentByUser(@Param("userId") Long userId);

    @Query("SELECT i FROM AuctionItem i JOIN FETCH i.room r LEFT JOIN FETCH i.winner w LEFT JOIN FETCH w.user WHERE i.status = com.aura.aurabid.entity.ItemStatus.SOLD AND (:since IS NULL OR i.updatedAt >= :since)")
    List<AuctionItem> findSoldItemsSince(@Param("since") Instant since);

    @Query("SELECT i FROM AuctionItem i JOIN FETCH i.room r WHERE (:hostId IS NULL OR r.host.id = :hostId)")
    List<AuctionItem> findAllForAnalytics(@Param("hostId") Long hostId);
}
