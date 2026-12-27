package com.aura.aurabid.repository;

import com.aura.aurabid.entity.Participant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ParticipantRepository extends JpaRepository<Participant, Long> {
    List<Participant> findByRoomIdOrderByIdAsc(Long roomId);
    List<Participant> findByUserIdOrderByJoinedAtDesc(Long userId);
    Optional<Participant> findByIdAndRoomId(Long id, Long roomId);
    Optional<Participant> findByRoomIdAndUserId(Long roomId, Long userId);
    boolean existsByRoomIdAndNameIgnoreCase(Long roomId, String name);
    boolean existsByRoomIdAndUserId(Long roomId, Long userId);
    long countByRoomId(Long roomId);
}
