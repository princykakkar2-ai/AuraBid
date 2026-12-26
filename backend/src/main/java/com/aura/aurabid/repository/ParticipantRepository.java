package com.aura.aurabid.repository;

import com.aura.aurabid.entity.Participant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ParticipantRepository extends JpaRepository<Participant, Long> {
    List<Participant> findByRoomIdOrderByIdAsc(Long roomId);
    Optional<Participant> findByIdAndRoomId(Long id, Long roomId);
    boolean existsByRoomIdAndNameIgnoreCase(Long roomId, String name);
    long countByRoomId(Long roomId);
}
