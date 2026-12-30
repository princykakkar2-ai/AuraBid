package com.aura.aurabid.repository;

import com.aura.aurabid.entity.ChatMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findByRoomIdOrderByCreatedAtAscIdAsc(Long roomId, Pageable pageable);
    Optional<ChatMessage> findByIdAndRoomId(Long id, Long roomId);

    @Query("SELECT c FROM ChatMessage c JOIN FETCH c.room WHERE c.reported = true AND c.removed = false ORDER BY c.createdAt DESC")
    List<ChatMessage> findReportedActiveMessages();

    long countByReportedTrueAndRemovedFalse();
}
