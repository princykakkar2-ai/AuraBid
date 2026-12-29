package com.aura.aurabid;

import com.aura.aurabid.dto.AddItemRequest;
import com.aura.aurabid.dto.AuctionItemResponse;
import com.aura.aurabid.dto.BidRecordResponse;
import com.aura.aurabid.dto.CreateRoomRequest;
import com.aura.aurabid.dto.CreateRoomResponse;
import com.aura.aurabid.dto.JoinRoomRequest;
import com.aura.aurabid.dto.PlaceBidRequest;
import com.aura.aurabid.dto.RoomStateResponse;
import com.aura.aurabid.dto.TimerSnapshot;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.exception.InsufficientBudgetException;
import com.aura.aurabid.exception.InvalidBidException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.UserRepository;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.security.JwtService;
import com.aura.aurabid.security.WebSocketAuthChannelInterceptor;
import com.aura.aurabid.service.AuctionService;
import com.aura.aurabid.service.AuctionTimerService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class Priority2AuctionTests {

    @Autowired
    private AuctionService auctionService;

    @Autowired
    private AuctionTimerService timerService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private WebSocketAuthChannelInterceptor wsInterceptor;

    private User saveUser(String name, Role role) {
        String email = name.toLowerCase().replaceAll("[^a-z0-9]", "") + "-"
                + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        return userRepository.save(User.builder()
                .fullName(name)
                .email(email)
                .passwordHash(passwordEncoder.encode("StrongPass!123"))
                .role(role)
                .enabled(true)
                .build());
    }

    @Test
    void hostItemSelectionTimerControlsAndBidHistoryWork() {
        User host = saveUser("Timer Host", Role.HOST);
        User b1 = saveUser("Bidder One", Role.PARTICIPANT);
        User b2 = saveUser("Bidder Two", Role.PARTICIPANT);
        User outsider = saveUser("Outsider", Role.PARTICIPANT);

        CustomUserDetails hostD = new CustomUserDetails(host);
        CustomUserDetails b1D = new CustomUserDetails(b1);
        CustomUserDetails b2D = new CustomUserDetails(b2);
        CustomUserDetails outD = new CustomUserDetails(outsider);

        CreateRoomResponse room = auctionService.createRoom(new CreateRoomRequest(
                "Priority2 Timer Room",
                "Testing item selection, timer controls, and bid history",
                new BigDecimal("100.00"),
                null,
                false,
                null
        ), hostD);

        auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Team One", null), b1D);
        auctionService.joinRoom(room.roomCode(), new JoinRoomRequest("Team Two", null), b2D);

        AuctionItemResponse item1 = auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("First Item", "Batter", "Desc 1", "https://example.com/1.png", new BigDecimal("5.00")),
                room.hostToken(),
                hostD
        );
        AuctionItemResponse item2 = auctionService.addItem(
                room.roomCode(),
                new AddItemRequest("Second Item", "Bowler", "Desc 2", "https://example.com/2.png", new BigDecimal("10.00")),
                room.hostToken(),
                hostD
        );

        // Host selects item2 specifically (out of queue order)
        AuctionItemResponse live = auctionService.selectItemForStage(room.roomCode(), item2.id(), room.hostToken(), hostD);
        assertEquals(item2.id(), live.id());
        assertEquals(ItemStatus.LIVE, live.status());
        assertEquals("https://example.com/2.png", live.imageUrl());

        // Non-host cannot start/pause/resume timer or hammer
        assertThrows(UnauthorizedHostException.class, () -> auctionService.startTimer(room.roomCode(), null, b1D));
        assertThrows(UnauthorizedHostException.class, () -> auctionService.pauseTimer(room.roomCode(), null, b1D));
        assertThrows(UnauthorizedHostException.class, () -> auctionService.resumeTimer(room.roomCode(), null, b1D));
        assertThrows(UnauthorizedHostException.class, () -> auctionService.hammerCurrentItem(room.roomCode(), null, b1D));

        // Non-participant cannot bid
        assertThrows(UnauthorizedHostException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(item2.id(), new BigDecimal("12.00")), outD));

        // Start & pause timer blocks bids
        TimerSnapshot started = auctionService.startTimer(room.roomCode(), room.hostToken(), hostD);
        assertTrue(started.running());
        assertEquals(30, started.durationSeconds());

        TimerSnapshot paused = auctionService.pauseTimer(room.roomCode(), room.hostToken(), hostD);
        assertTrue(paused.paused());
        assertFalse(paused.running());
        assertThrows(InvalidBidException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(item2.id(), new BigDecimal("12.00")), b1D));

        // Resume timer allows bids and resets countdown to 30s
        TimerSnapshot resumed = auctionService.resumeTimer(room.roomCode(), room.hostToken(), hostD);
        assertTrue(resumed.running());

        auctionService.placeBid(room.roomCode(), new PlaceBidRequest(item2.id(), new BigDecimal("15.00")), b1D);
        assertThrows(InvalidBidException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(item2.id(), new BigDecimal("15.00")), b2D));
        assertThrows(InsufficientBudgetException.class, () ->
                auctionService.placeBid(room.roomCode(), new PlaceBidRequest(item2.id(), new BigDecimal("150.00")), b2D));
        auctionService.placeBid(room.roomCode(), new PlaceBidRequest(item2.id(), new BigDecimal("25.00")), b2D);

        List<BidRecordResponse> itemBids = auctionService.getItemBidHistory(room.roomCode(), item2.id(), null, b1D);
        assertEquals(2, itemBids.size());
        assertEquals(0, new BigDecimal("25.00").compareTo(itemBids.get(0).bidAmount()));

        // Auto-finalization sells item2 once; repeated calls do NOT double-deduct budget!
        auctionService.autoFinalizeExpiredItem(room.roomCode(), item2.id());
        auctionService.autoFinalizeExpiredItem(room.roomCode(), item2.id());

        RoomStateResponse state = auctionService.getRoomState(room.roomCode(), null, hostD);
        assertEquals(0, new BigDecimal("75.00").compareTo(state.participants().get(1).remainingBudget()));
        assertEquals(1, state.soldItems().size());
        assertEquals(item1.id(), state.upcomingItems().get(0).id());

        // Start item1 with zero bids -> auto-finalize marks UNSOLD
        auctionService.startNextItem(room.roomCode(), room.hostToken(), hostD);
        auctionService.autoFinalizeExpiredItem(room.roomCode(), item1.id());
        RoomStateResponse afterUnsold = auctionService.getRoomState(room.roomCode(), null, hostD);
        assertEquals(1, afterUnsold.unsoldItems().size());

        // Close room prevents further actions
        auctionService.closeRoom(room.roomCode(), room.hostToken(), hostD);
        assertEquals(RoomStatus.COMPLETED, auctionService.getRoomState(room.roomCode(), null, hostD).status());
        assertThrows(Exception.class, () ->
                auctionService.addItem(room.roomCode(),
                        new AddItemRequest("Late Item", "Batter", null, new BigDecimal("5.00")),
                        room.hostToken(), hostD));

        timerService.stopTimer(room.roomCode());
    }

    @Test
    void simultaneousBidsRespectOptimisticLockingAndTwoRoomsStayIsolated() throws Exception {
        User hostA = saveUser("Host A", Role.HOST);
        User hostB = saveUser("Host B", Role.HOST);
        User b1 = saveUser("Conc Bidder 1", Role.PARTICIPANT);
        User b2 = saveUser("Conc Bidder 2", Role.PARTICIPANT);

        CustomUserDetails hostAD = new CustomUserDetails(hostA);
        CustomUserDetails hostBD = new CustomUserDetails(hostB);
        CustomUserDetails b1D = new CustomUserDetails(b1);
        CustomUserDetails b2D = new CustomUserDetails(b2);

        CreateRoomResponse roomA = auctionService.createRoom(new CreateRoomRequest(
                "Room Alpha", "Alpha", new BigDecimal("100.00"), null, false, null), hostAD);
        CreateRoomResponse roomB = auctionService.createRoom(new CreateRoomRequest(
                "Room Beta", "Beta", new BigDecimal("100.00"), null, false, null), hostBD);

        auctionService.joinRoom(roomA.roomCode(), new JoinRoomRequest("Alpha 1", null), b1D);
        auctionService.joinRoom(roomA.roomCode(), new JoinRoomRequest("Alpha 2", null), b2D);
        auctionService.joinRoom(roomB.roomCode(), new JoinRoomRequest("Beta 1", null), b1D);

        AuctionItemResponse itemA = auctionService.addItem(
                roomA.roomCode(), new AddItemRequest("Alpha Star", "Batter", null, new BigDecimal("10.00")), roomA.hostToken(), hostAD);
        AuctionItemResponse itemB = auctionService.addItem(
                roomB.roomCode(), new AddItemRequest("Beta Star", "Bowler", null, new BigDecimal("10.00")), roomB.hostToken(), hostBD);

        auctionService.startNextItem(roomA.roomCode(), roomA.hostToken(), hostAD);
        auctionService.startNextItem(roomB.roomCode(), roomB.hostToken(), hostBD);

        // Two simultaneous bids on Room A at the exact same millisecond
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);

        Future<String> f1 = pool.submit(() -> {
            ready.countDown();
            go.await();
            try {
                auctionService.placeBid(roomA.roomCode(), new PlaceBidRequest(itemA.id(), new BigDecimal("20.00")), b1D);
                return "SUCCESS";
            } catch (ObjectOptimisticLockingFailureException | InvalidBidException ex) {
                return "REJECTED";
            }
        });
        Future<String> f2 = pool.submit(() -> {
            ready.countDown();
            go.await();
            try {
                auctionService.placeBid(roomA.roomCode(), new PlaceBidRequest(itemA.id(), new BigDecimal("20.00")), b2D);
                return "SUCCESS";
            } catch (ObjectOptimisticLockingFailureException | InvalidBidException ex) {
                return "REJECTED";
            }
        });

        ready.await();
        go.countDown();
        String r1 = f1.get();
        String r2 = f2.get();
        pool.shutdown();

        // Exactly one bid at 20.00 succeeds; the other is safely rejected!
        int successes = ("SUCCESS".equals(r1) ? 1 : 0) + ("SUCCESS".equals(r2) ? 1 : 0);
        assertEquals(1, successes);

        // Room B stays completely untouched and isolated
        RoomStateResponse stateB = auctionService.getRoomState(roomB.roomCode(), null, hostBD);
        assertEquals(itemB.id(), stateB.activeItem().id());
        assertEquals(0, stateB.recentBids().size());

        timerService.stopTimer(roomA.roomCode());
        timerService.stopTimer(roomB.roomCode());
    }

    @Test
    void webSocketInterceptorEnforcesJwtAndPrivateRoomAccess() {
        User host = saveUser("WS Host", Role.HOST);
        User member = saveUser("WS Member", Role.PARTICIPANT);
        User stranger = saveUser("WS Stranger", Role.PARTICIPANT);

        CustomUserDetails hostD = new CustomUserDetails(host);
        CustomUserDetails memberD = new CustomUserDetails(member);
        CreateRoomResponse privateRoom = auctionService.createRoom(new CreateRoomRequest(
                "Secret WS Room", "Invite only", new BigDecimal("80.00"), null, true, "WSINVITE"
        ), hostD);
        auctionService.joinRoom(privateRoom.roomCode(), new JoinRoomRequest("Member Team", "WSINVITE"), memberD);

        String hostJwt = jwtService.generateToken(host);
        String memberJwt = jwtService.generateToken(member);
        String strangerJwt = jwtService.generateToken(stranger);

        // Invalid JWT on CONNECT -> rejected
        StompHeaderAccessor badConnect = StompHeaderAccessor.create(StompCommand.CONNECT);
        badConnect.setNativeHeader(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token");
        Message<byte[]> badMsg = MessageBuilder.createMessage(new byte[0], badConnect.getMessageHeaders());
        assertThrows(MessageDeliveryException.class, () -> wsInterceptor.preSend(badMsg, null));

        // Valid JWT CONNECT attaches Principal
        StompHeaderAccessor goodConnect = StompHeaderAccessor.create(StompCommand.CONNECT);
        goodConnect.setLeaveMutable(true);
        goodConnect.setNativeHeader(HttpHeaders.AUTHORIZATION, "Bearer " + strangerJwt);
        wsInterceptor.preSend(MessageBuilder.createMessage(new byte[0], goodConnect.getMessageHeaders()), null);
        assertNotNull(goodConnect.getUser());

        // Stranger subscribing to private room -> denied
        StompHeaderAccessor strangerSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        strangerSub.setDestination("/topic/auction/" + privateRoom.roomCode());
        strangerSub.setUser(goodConnect.getUser());
        Message<byte[]> strangerSubMsg = MessageBuilder.createMessage(new byte[0], strangerSub.getMessageHeaders());
        assertThrows(MessageDeliveryException.class, () -> wsInterceptor.preSend(strangerSubMsg, null));

        // Member subscribing to private room -> allowed
        StompHeaderAccessor memberConnect = StompHeaderAccessor.create(StompCommand.CONNECT);
        memberConnect.setLeaveMutable(true);
        memberConnect.setNativeHeader(HttpHeaders.AUTHORIZATION, "Bearer " + memberJwt);
        wsInterceptor.preSend(MessageBuilder.createMessage(new byte[0], memberConnect.getMessageHeaders()), null);

        StompHeaderAccessor memberSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        memberSub.setDestination("/topic/auction/" + privateRoom.roomCode());
        memberSub.setUser(memberConnect.getUser());
        wsInterceptor.preSend(MessageBuilder.createMessage(new byte[0], memberSub.getMessageHeaders()), null);

        // Anonymous SEND to /app/** -> denied
        StompHeaderAccessor anonSend = StompHeaderAccessor.create(StompCommand.SEND);
        anonSend.setDestination("/app/auction/" + privateRoom.roomCode() + "/bid");
        Message<byte[]> anonSendMsg = MessageBuilder.createMessage(new byte[0], anonSend.getMessageHeaders());
        assertThrows(MessageDeliveryException.class, () -> wsInterceptor.preSend(anonSendMsg, null));

        // Host CONNECT + SUBSCRIBE -> allowed
        StompHeaderAccessor hostConnect = StompHeaderAccessor.create(StompCommand.CONNECT);
        hostConnect.setLeaveMutable(true);
        hostConnect.setNativeHeader(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt);
        wsInterceptor.preSend(MessageBuilder.createMessage(new byte[0], hostConnect.getMessageHeaders()), null);
        StompHeaderAccessor hostSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        hostSub.setDestination("/topic/auction/" + privateRoom.roomCode());
        hostSub.setUser(hostConnect.getUser());
        wsInterceptor.preSend(MessageBuilder.createMessage(new byte[0], hostSub.getMessageHeaders()), null);
    }
}
