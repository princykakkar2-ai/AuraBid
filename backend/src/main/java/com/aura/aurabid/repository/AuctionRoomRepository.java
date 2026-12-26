package com.aura.aurabid.repository;

import com.aura.aurabid.entity.AuctionRoom;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AuctionRoomRepository extends JpaRepository<AuctionRoom, Long> {
    Optional<AuctionRoom> findByRoomCodeIgnoreCase(String roomCode);
    boolean existsByRoomCodeIgnoreCase(String roomCode);
    List<AuctionRoom> findAllByOrderByCreatedAtDesc();
}
