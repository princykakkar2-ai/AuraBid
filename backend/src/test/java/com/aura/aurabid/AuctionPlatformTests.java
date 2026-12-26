package com.aura.aurabid;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.AuctionItemResponse;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.dto.ParticipantResponse;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.dto.RoomStateResponse;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.exception.InsufficientBudgetException;
import com.aura.aurabid.exception.InvalidBidException;
import com.aura.aurabid.service.AuctionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
class AuctionPlatformTests {

    @Autowired
    private AuctionService auctionService;

    @Test
    void dataSeederCreatesDefaultRoomWithThreeParticipantsAndFiveItems() {
        RoomStateResponse state = auctionService.getRoomState("IPL-2026");

        assertEquals("IPL-2026", state.roomCode());
        assertEquals(3, state.participants().size());
        assertEquals(5, state.upcomingItems().size());
    }

    @Test
    void fullRoomLifecycleValidatesBidsAndAtomicallyDeductsBudget() {
        CreateRoomResponse room = auctionService.createRoom(new CreateRoomRequest(
                "Test Cup",
                new BigDecimal("50.00"),
                null
        ));

        ParticipantResponse teamA = auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Team Alpha"));
        ParticipantResponse teamB = auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Team Beta"));
        AuctionItemResponse item = auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Star Player", "Batter", new BigDecimal("10.00")),
                room.hostToken()
        );

        // Bidding before item is LIVE must fail
        assertThrows(InvalidBidException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamA.id(), item.id(), new BigDecimal("10.00")))
        );

        AuctionItemResponse liveItem = auctionService.startNextItem(room.roomCode(), room.hostToken());
        assertEquals(ItemStatus.LIVE, liveItem.status());

        // Bid below base price must fail
        assertThrows(InvalidBidException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamA.id(), item.id(), new BigDecimal("5.00")))
        );

        // Valid opening bid
        auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamA.id(), item.id(), new BigDecimal("10.00")));

        // Leading bidder cannot outbid themselves
        assertThrows(InvalidBidException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamA.id(), item.id(), new BigDecimal("15.00")))
        );

        // Equal bid must fail
        assertThrows(InvalidBidException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamB.id(), item.id(), new BigDecimal("10.00")))
        );

        // Exceeding budget must fail
        assertThrows(InsufficientBudgetException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamB.id(), item.id(), new BigDecimal("55.00")))
        );

        // Valid competing bid
        auctionService.placeBid(room.roomCode(), new PlaceBidRequest(teamB.id(), item.id(), new BigDecimal("22.50")));

        // Hammer sells item and atomically deducts winning budget
        AuctionItemResponse sold = auctionService.hammerCurrentItem(room.roomCode(), room.hostToken());
        assertEquals(ItemStatus.SOLD, sold.status());
        assertEquals(0, new BigDecimal("22.50").compareTo(sold.soldPrice()));
        assertEquals(teamB.id(), sold.winnerParticipantId());

        RoomStateResponse finalState = auctionService.getRoomState(room.roomCode());
        ParticipantResponse updatedTeamB = finalState.participants().stream()
                .filter(p -> p.id().equals(teamB.id()))
                .findFirst()
                .orElseThrow();
        assertEquals(0, new BigDecimal("27.50").compareTo(updatedTeamB.remainingBudget()));
        assertNotNull(finalState.recentBids());
        assertEquals(2, finalState.recentBids().size());
    }

    @Test
    void hammeringItemWithZeroBidsMarksItUnsold() {
        CreateRoomResponse room = auctionService.createRoom(new CreateRoomRequest(
                "Unsold Test",
                new BigDecimal("25.00"),
                null
        ));
        auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Backup Bowler", "Bowler", new BigDecimal("5.00")),
                room.hostToken()
        );

        auctionService.startNextItem(room.roomCode(), room.hostToken());
        AuctionItemResponse unsold = auctionService.hammerCurrentItem(room.roomCode(), room.hostToken());
        assertEquals(ItemStatus.UNSOLD, unsold.status());
    }
}
