package com.aura.aurabid.config;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.AuctionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

@Component
@ConditionalOnProperty(name = "aurabid.seed.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements CommandLineRunner {

    private final AuctionRoomRepository roomRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuctionService auctionService;

    @Value("${aurabid.seed.admin-password:}")
    private String adminPasswordEnv;

    @Value("${aurabid.seed.host-password:}")
    private String hostPasswordEnv;

    @Value("${aurabid.seed.participant-password:}")
    private String participantPasswordEnv;

    @Override
    public void run(String... args) {
        if (roomRepository.count() > 0 || userRepository.count() > 0) {
            return;
        }

        String adminPass = resolvePassword(adminPasswordEnv);
        String hostPass = resolvePassword(hostPasswordEnv);
        String bidderPass = resolvePassword(participantPasswordEnv);

        User admin = userRepository.save(User.builder()
                .fullName("System Admin")
                .email("admin@aurabid.local")
                .passwordHash(passwordEncoder.encode(adminPass))
                .role(Role.ADMIN)
                .enabled(true)
                .build());

        User host = userRepository.save(User.builder()
                .fullName("Auction Host")
                .email("host@aurabid.local")
                .passwordHash(passwordEncoder.encode(hostPass))
                .role(Role.HOST)
                .enabled(true)
                .build());

        User p1 = userRepository.save(User.builder()
                .fullName("Mumbai Owner")
                .email("mumbai@aurabid.local")
                .passwordHash(passwordEncoder.encode(bidderPass))
                .role(Role.PARTICIPANT)
                .enabled(true)
                .build());

        User p2 = userRepository.save(User.builder()
                .fullName("Chennai Owner")
                .email("chennai@aurabid.local")
                .passwordHash(passwordEncoder.encode(bidderPass))
                .role(Role.PARTICIPANT)
                .enabled(true)
                .build());

        User p3 = userRepository.save(User.builder()
                .fullName("Bengaluru Owner")
                .email("bengaluru@aurabid.local")
                .passwordHash(passwordEncoder.encode(bidderPass))
                .role(Role.PARTICIPANT)
                .enabled(true)
                .build());

        CustomUserDetails hostDetails = new CustomUserDetails(host);

        CreateRoomResponse room = auctionService.createRoom(new CreateRoomRequest(
                "IPL 2026 Mega Auction",
                "Sample public auction room seeded on startup with 3 franchises and 5 players.",
                "Cricket",
                new BigDecimal("100.00"),
                "IPL-2026",
                false,
                null
        ), hostDetails);

        auctionService.seedParticipantForRoom(room.roomCode(), p1, "Mumbai Titans");
        auctionService.seedParticipantForRoom(room.roomCode(), p2, "Chennai Kings");
        auctionService.seedParticipantForRoom(room.roomCode(), p3, "Bengaluru Challengers");

        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Rishabh Pant", "Wicketkeeper", "Explosive middle-order keeper-batter.", new BigDecimal("2.00")),
                room.hostToken(),
                hostDetails
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Jasprit Bumrah", "Bowler", "Premier death-overs pace bowler.", new BigDecimal("2.00")),
                room.hostToken(),
                hostDetails
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Virat Kohli", "Batter", "Anchor top-order batter.", new BigDecimal("2.00")),
                room.hostToken(),
                hostDetails
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Hardik Pandya", "All-Rounder", "Pace-bowling finisher.", new BigDecimal("1.50")),
                room.hostToken(),
                hostDetails
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Mitchell Starc", "Bowler (Overseas)", "Left-arm express fast bowler.", new BigDecimal("2.00")),
                room.hostToken(),
                hostDetails
        );

        log.info("=============================================================");
        log.info("Seeded Room: {} ({}) | 3 Participants | 5 Items", room.roomCode(), room.title());
        log.info("Host Token (shown once): {}", room.hostToken());
        log.info("Swagger UI:  http://localhost:9000/swagger-ui.html");
        log.info("H2 Console:  http://localhost:9000/h2-console");
        log.info("Seed accounts created (set AURABID_SEED_*_PASSWORD env vars to customize):");
        if (adminPasswordEnv == null || adminPasswordEnv.isBlank()) {
            log.info("  ADMIN -> {} | generated password: {}", admin.getEmail(), adminPass);
        }
        if (hostPasswordEnv == null || hostPasswordEnv.isBlank()) {
            log.info("  HOST  -> {} | generated password: {}", host.getEmail(), hostPass);
        }
        if (participantPasswordEnv == null || participantPasswordEnv.isBlank()) {
            log.info("  PARTICIPANT -> {}, {}, {} | generated password: {}", p1.getEmail(), p2.getEmail(), p3.getEmail(), bidderPass);
        }
        log.info("=============================================================");
    }

    private String resolvePassword(String configured) {
        if (configured != null && !configured.isBlank()) {
            return configured;
        }
        return "Ab1!" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }
}
