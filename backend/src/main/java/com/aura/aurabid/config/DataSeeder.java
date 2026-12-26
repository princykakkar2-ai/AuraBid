package com.aura.aurabid.config;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.service.AuctionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements CommandLineRunner {

    private final AuctionRoomRepository roomRepository;
    private final AuctionService auctionService;

    @Override
    public void run(String... args) {
        if (roomRepository.count() > 0) {
            return;
        }

        CreateRoomResponse room = auctionService.createRoom(new CreateRoomRequest(
                "IPL 2026 Mega Auction",
                new BigDecimal("100.00"),
                "IPL-2026"
        ));

        auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Mumbai Titans"));
        auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Chennai Kings"));
        auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Bengaluru Challengers"));

        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Rishabh Pant", "Wicketkeeper", new BigDecimal("2.00")),
                room.hostToken()
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Jasprit Bumrah", "Bowler", new BigDecimal("2.00")),
                room.hostToken()
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Virat Kohli", "Batter", new BigDecimal("2.00")),
                room.hostToken()
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Hardik Pandya", "All-Rounder", new BigDecimal("1.50")),
                room.hostToken()
        );
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Mitchell Starc", "Bowler (Overseas)", new BigDecimal("2.00")),
                room.hostToken()
        );

        log.info("=============================================================");
        log.info("Seeded sample room: {} (Title: {})", room.roomCode(), room.title());
        log.info("Host Token (X-Host-Token): {}", room.hostToken());
        log.info("Participants: 3 | Sample Items: 5 (all UPCOMING)");
        log.info("H2 Console: http://localhost:9000/h2-console");
        log.info("=============================================================");
    }
}
