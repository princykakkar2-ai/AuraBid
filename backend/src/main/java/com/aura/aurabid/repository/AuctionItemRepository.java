package com.aura.aurabid.repository;

import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.ItemStatus;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
