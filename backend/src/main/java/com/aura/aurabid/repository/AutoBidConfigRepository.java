package com.aura.aurabid.repository;

import com.aura.aurabid.entity.AutoBidConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AutoBidConfigRepository extends JpaRepository<AutoBidConfig, Long> {
    Optional<AutoBidConfig> findByItemIdAndParticipantId(Long itemId, Long participantId);

    @Query("SELECT a FROM AutoBidConfig a JOIN FETCH a.participant p JOIN FETCH p.user WHERE a.item.id = :itemId AND a.active = true ORDER BY a.maxAmount DESC, a.updatedAt ASC")
    List<AutoBidConfig> findActiveByItemIdOrdered(@Param("itemId") Long itemId);
}
