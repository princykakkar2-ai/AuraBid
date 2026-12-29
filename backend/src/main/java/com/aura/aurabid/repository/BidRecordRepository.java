package com.aura.aurabid.repository;

import com.aura.aurabid.entity.BidRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BidRecordRepository extends JpaRepository<BidRecord, Long> {
    List<BidRecord> findTop20ByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(Long roomId, Long itemId);
    List<BidRecord> findByRoomIdAndItemIdOrderByPlacedAtDescIdDesc(Long roomId, Long itemId);
    List<BidRecord> findTop25ByRoomIdOrderByPlacedAtDescIdDesc(Long roomId);
    List<BidRecord> findByRoomIdOrderByPlacedAtDescIdDesc(Long roomId);
    boolean existsByItemId(Long itemId);
}
