package com.aura.aurabid;

import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Priority3PlatformTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String loginUser(String fullName, Role role) throws Exception {
        String email = fullName.toLowerCase().replaceAll("[^a-z0-9]", "")
                + "-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        String password = "StrongPassword!123";
        userRepository.save(User.builder()
                .fullName(fullName)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .role(role)
                .enabled(true)
                .build());

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asString();
    }

    @Test
    void watchlistNotificationsChatRateLimitAutoBidAnalyticsLeaderboardPdfAndAdminWork() throws Exception {
        String adminJwt = loginUser("P3 Admin", Role.ADMIN);
        String hostJwt = loginUser("P3 Host", Role.HOST);
        String b1Jwt = loginUser("P3 Bidder One", Role.PARTICIPANT);
        String b2Jwt = loginUser("P3 Bidder Two", Role.PARTICIPANT);

        // 1. Host creates a categorized public room
        MvcResult roomRes = mockMvc.perform(post("/api/auctions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "Priority 3 Showcase",
                                  "description": "Full platform test",
                                  "category": "Memorabilia",
                                  "defaultBudgetPerParticipant": 100.00,
                                  "isPrivate": false
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("Memorabilia"))
                .andReturn();
        JsonNode roomJson = objectMapper.readTree(roomRes.getResponse().getContentAsString());
        String roomCode = roomJson.get("roomCode").asString();

        // 2. Paginated discovery & category filter
        mockMvc.perform(get("/api/auctions/discover")
                        .param("category", "Memorabilia")
                        .param("sort", "newest")
                        .param("page", "0")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/auctions/categories"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Memorabilia")));

        // 3. Watchlist add & duplicate prevention (409)
        mockMvc.perform(post("/api/watchlist/" + roomCode)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/watchlist/" + roomCode)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isConflict());

        // 4. Both participants join & host adds item
        mockMvc.perform(post("/api/auctions/" + roomCode + "/join")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"participantName":"Collector One"}
                                """))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/auctions/" + roomCode + "/join")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b2Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"participantName":"Collector Two"}
                                """))
                .andExpect(status().isCreated());

        MvcResult itemRes = mockMvc.perform(post("/api/auctions/" + roomCode + "/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Signed Jersey","categoryOrRole":"Jersey","basePrice":10.00}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long itemId = objectMapper.readTree(itemRes.getResponse().getContentAsString()).get("id").asLong();

        // 5. Auto-bidding configuration respects budget & triggers on LIVE + manual outbid
        mockMvc.perform(post("/api/auctions/" + roomCode + "/items/" + itemId + "/auto-bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"maxAmount":500.00,"incrementAmount":2.00}
                                """))
                .andExpect(status().isBadRequest()); // Exceeds 100.00 budget

        mockMvc.perform(post("/api/auctions/" + roomCode + "/items/" + itemId + "/auto-bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"maxAmount":30.00,"incrementAmount":2.00}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maxAmount").value(30.00));

        // Start item -> b1 auto-bids 10.00 and watcher gets notified
        mockMvc.perform(post("/api/auctions/" + roomCode + "/next-item")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt))
                .andExpect(status().isOk());

        // Bidder 2 bids 15.00 -> b1 auto-bids 17.00 (stays below 30.00 limit)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b2Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"itemId":%d,"bidAmount":15.00}
                                """.formatted(itemId)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auctions/" + roomCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeItem.currentBid").value(17.00))
                .andExpect(jsonPath("$.activeItem.leadingParticipantName").value("Collector One"));

        // Verify bidder 2 cannot read bidder 1's max auto-bid (204 No Content)
        mockMvc.perform(get("/api/auctions/" + roomCode + "/items/" + itemId + "/auto-bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b2Jwt))
                .andExpect(status().isNoContent());

        // 6. Notifications ownership & mark-all-read
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount", greaterThanOrEqualTo(1)));

        mockMvc.perform(put("/api/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isOk());

        // 7. Chat send, report, host remove, and rate limiting (5/10s)
        MvcResult msgRes = mockMvc.perform(post("/api/auctions/" + roomCode + "/chat")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b2Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"Great item!"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long msgId = objectMapper.readTree(msgRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/auctions/" + roomCode + "/chat/" + msgId + "/report")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Spam check"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reported").value(true));

        // 4 more quick messages succeed (total 5), 6th gets rate-limited (400)
        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/auctions/" + roomCode + "/chat")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + b2Jwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"content\":\"msg " + i + "\"}"))
                    .andExpect(status().isCreated());
        }
        mockMvc.perform(post("/api/auctions/" + roomCode + "/chat")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b2Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"too fast\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Rate limit")));

        // Admin sees reported message & removes it with audit log
        mockMvc.perform(get("/api/admin/chat/reported")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(msgId));

        mockMvc.perform(delete("/api/admin/rooms/" + roomCode + "/chat/" + msgId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.removed").value(true));

        // 8. Hammer item SOLD, close room, download PDF report
        mockMvc.perform(post("/api/auctions/" + roomCode + "/hammer")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SOLD"));

        // PDF rejected before room is COMPLETED
        mockMvc.perform(get("/api/auctions/" + roomCode + "/report/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auctions/" + roomCode + "/close")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt))
                .andExpect(status().isOk());

        // Participant forbidden from downloading PDF (403)
        mockMvc.perform(get("/api/auctions/" + roomCode + "/report/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isForbidden());

        // Host downloads real PDF bytes
        MvcResult pdfRes = mockMvc.perform(get("/api/auctions/" + roomCode + "/report/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertTrue(pdfBytes.length > 500);
        assertEquals('%', (char) pdfBytes[0]);
        assertEquals('P', (char) pdfBytes[1]);
        assertEquals('D', (char) pdfBytes[2]);
        assertEquals('F', (char) pdfBytes[3]);

        // 9. Dashboard, Analytics (participant 403, host 200), and Leaderboard
        mockMvc.perform(get("/api/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itemsWon").value(1));

        mockMvc.perform(get("/api/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItemsSold").value(1));

        mockMvc.perform(get("/api/leaderboard").param("period", "all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mostItemsWon.length()", greaterThanOrEqualTo(1)));

        // 10. Profile update ignores role escalation + rejects fake avatar bytes
        mockMvc.perform(put("/api/users/me/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Updated Collector","bio":"Auction fan","role":"ADMIN","themePreference":"light"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("PARTICIPANT"))
                .andExpect(jsonPath("$.themePreference").value("light"));

        MockMultipartFile fakePng = new MockMultipartFile("file", "evil.png", "image/png", "not-actually-a-png".getBytes());
        mockMvc.perform(multipart("/api/users/me/avatar")
                        .file(fakePng)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + b1Jwt))
                .andExpect(status().isBadRequest());

        // 11. Admin audit logs recorded
        mockMvc.perform(get("/api/admin/audit-logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(1)));
    }
}
