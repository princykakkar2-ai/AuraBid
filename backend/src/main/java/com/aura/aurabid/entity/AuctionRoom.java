package com.aura.aurabid.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "auction_rooms")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuctionRoom {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_code", nullable = false, unique = true, length = 32)
    private String roomCode;

    @Column(nullable = false, length = 140)
    private String title;

    @Column(name = "default_budget_per_participant", nullable = false, precision = 15, scale = 2)
    private BigDecimal defaultBudgetPerParticipant;

    @Column(name = "host_token", nullable = false, unique = true, length = 64)
    private String hostToken;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
