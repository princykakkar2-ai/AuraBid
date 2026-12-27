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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuctionPlatformTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String uniqueEmail(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
    }

    private String registerUser(String name, String email, String password) throws Exception {
        String body = """
                {
                  "fullName": "%s",
                  "email": "%s",
                  "password": "%s",
                  "confirmPassword": "%s",
                  "role": "ADMIN"
                }
                """.formatted(name, email, password, password);

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.role").value("PARTICIPANT"))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asString();
    }

    private String createHostUserAndLogin(String name, String email, String password) throws Exception {
        userRepository.save(User.builder()
                .fullName(name)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .role(Role.HOST)
                .enabled(true)
                .build());

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "%s", "password": "%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("HOST"))
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asString();
    }

    @Test
    void dataSeederCreatesPublicRoomWithThreeParticipantsAndFiveItems() throws Exception {
        mockMvc.perform(get("/api/auctions/IPL-2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roomCode").value("IPL-2026"))
                .andExpect(jsonPath("$.status").value("UPCOMING"))
                .andExpect(jsonPath("$.participants.length()").value(3))
                .andExpect(jsonPath("$.upcomingItems.length()").value(5))
                .andExpect(jsonPath("$.hostToken").doesNotExist())
                .andExpect(jsonPath("$.hostTokenHash").doesNotExist());
    }

    @Test
    void registrationValidationDuplicatePreventionLoginAndLogoutWork() throws Exception {
        String email = uniqueEmail("alice");
        String password = "StrongPassword!1";

        // Mismatched confirm password -> 400
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Alice","email":"%s","password":"%s","confirmPassword":"Wrong!1Password"}
                                """.formatted(email, password)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.path").value("/api/auth/register"))
                .andExpect(jsonPath("$.message", containsString("do not match")));

        // Weak password -> 400 with fieldErrors
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Alice","email":"%s","password":"weak","confirmPassword":"weak"}
                                """.formatted(email)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").exists());

        // Valid registration ignores client-supplied ADMIN role & hashes password with BCrypt
        String token = registerUser("Alice Bidder", email, password);
        User stored = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(Role.PARTICIPANT, stored.getRole());
        assertFalse(stored.getPasswordHash().contains(password));
        assertTrue(passwordEncoder.matches(password, stored.getPasswordHash()));

        // Duplicate email -> 409
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Alice Clone","email":"%s","password":"%s","confirmPassword":"%s"}
                                """.formatted(email, password, password)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        // Invalid login credentials -> 401
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"WrongPassword!9"}
                                """.formatted(email)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        // Valid JWT accesses /api/auth/me
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        // Logout revokes token so reuse fails with 401
        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message", containsString("revoked")));
    }

    @Test
    void fullSecurityRoomLifecycleAuthorizationAndBiddingWork() throws Exception {
        String hostTokenJwt = createHostUserAndLogin("Host One", uniqueEmail("host1"), "HostPass!123");
        String otherHostJwt = createHostUserAndLogin("Host Two", uniqueEmail("host2"), "HostPass!123");
        String bidderOneJwt = registerUser("Team Alpha User", uniqueEmail("b1"), "BidPass!123");
        String bidderTwoJwt = registerUser("Team Beta User", uniqueEmail("b2"), "BidPass!123");

        // Participant cannot create an auction room (403)
        mockMvc.perform(post("/api/auctions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Unauthorized Room","defaultBudgetPerParticipant":50.00}
                                """))
                .andExpect(status().isForbidden());

        // Host creates a private room
        MvcResult roomResult = mockMvc.perform(post("/api/auctions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "Private Pro Draft",
                                  "description": "Invite only championship room",
                                  "defaultBudgetPerParticipant": 50.00,
                                  "isPrivate": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hostToken").isNotEmpty())
                .andExpect(jsonPath("$.invitationCode").isNotEmpty())
                .andExpect(jsonPath("$.status").value("UPCOMING"))
                .andReturn();

        JsonNode roomJson = objectMapper.readTree(roomResult.getResponse().getContentAsString());
        String roomCode = roomJson.get("roomCode").asString();
        String rawHostToken = roomJson.get("hostToken").asString();
        String inviteCode = roomJson.get("invitationCode").asString();

        // Anonymous cannot view private room (403)
        mockMvc.perform(get("/api/auctions/" + roomCode))
                .andExpect(status().isForbidden());

        // Wrong invite code cannot join private room (403)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/join")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"participantName":"Alpha","invitationCode":"WRONGCODE"}
                                """))
                .andExpect(status().isForbidden());

        // Valid invite code allows previewing & joining; client-supplied budget is ignored
        mockMvc.perform(get("/api/auctions/" + roomCode)
                        .header("X-Invite-Code", inviteCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roomCode").value(roomCode));

        mockMvc.perform(post("/api/auctions/" + roomCode + "/join")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"participantName":"Alpha","invitationCode":"%s","remainingBudget":999999}
                                """.formatted(inviteCode)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.remainingBudget").value(50.00));

        // Duplicate join by same user fails (409)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/join")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"participantName":"Alpha Two","invitationCode":"%s"}
                                """.formatted(inviteCode)))
                .andExpect(status().isConflict());

        // Second bidder joins
        mockMvc.perform(post("/api/auctions/" + roomCode + "/join")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderTwoJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"participantName":"Beta","invitationCode":"%s"}
                                """.formatted(inviteCode)))
                .andExpect(status().isCreated());

        // Another HOST (not room creator) cannot add items (403)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + otherHostJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Sneaky Item","categoryOrRole":"Batter","basePrice":10.00}
                                """))
                .andExpect(status().isForbidden());

        // Wrong X-Host-Token rejected even for creator (403)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", "bad-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Bad Token Item","categoryOrRole":"Batter","basePrice":10.00}
                                """))
                .andExpect(status().isForbidden());

        // Creator adds two items
        MvcResult item1Result = mockMvc.perform(post("/api/auctions/" + roomCode + "/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Star All-Rounder","categoryOrRole":"All-Rounder","basePrice":10.00}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long item1Id = objectMapper.readTree(item1Result.getResponse().getContentAsString()).get("id").asLong();

        MvcResult item2Result = mockMvc.perform(post("/api/auctions/" + roomCode + "/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Temp Item","categoryOrRole":"Bowler","basePrice":5.00}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long item2Id = objectMapper.readTree(item2Result.getResponse().getContentAsString()).get("id").asLong();

        // Creator edits and removes second item
        mockMvc.perform(put("/api/auctions/" + roomCode + "/items/" + item2Id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Updated Item","categoryOrRole":"Bowler","basePrice":6.00}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Item"));

        mockMvc.perform(delete("/api/auctions/" + roomCode + "/items/" + item2Id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken))
                .andExpect(status().isOk());

        // Participant cannot start next item or hammer (403)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/next-item")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt))
                .andExpect(status().isForbidden());

        // Creator starts item1 -> room becomes LIVE
        mockMvc.perform(post("/api/auctions/" + roomCode + "/next-item")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LIVE"));

        // Search & filter finds LIVE room for creator
        mockMvc.perform(get("/api/auctions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .param("search", "Private Pro")
                        .param("status", "LIVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].roomCode", hasItem(roomCode)));

        // Private room hidden from anonymous listing
        mockMvc.perform(get("/api/auctions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].roomCode", not(hasItem(roomCode))));

        // Bidding validations
        mockMvc.perform(post("/api/auctions/" + roomCode + "/bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"itemId":%d,"bidAmount":5.00}
                                """.formatted(item1Id)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auctions/" + roomCode + "/bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"itemId":%d,"bidAmount":12.00}
                                """.formatted(item1Id)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.participantName").value("Alpha"));

        // Self outbid rejected (400)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderOneJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"itemId":%d,"bidAmount":15.00}
                                """.formatted(item1Id)))
                .andExpect(status().isBadRequest());

        // Over budget rejected (400)
        mockMvc.perform(post("/api/auctions/" + roomCode + "/bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderTwoJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"itemId":%d,"bidAmount":99.00}
                                """.formatted(item1Id)))
                .andExpect(status().isBadRequest());

        // Competing bid accepted & hammer deducts budget atomically
        mockMvc.perform(post("/api/auctions/" + roomCode + "/bid")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderTwoJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"itemId":%d,"bidAmount":22.50}
                                """.formatted(item1Id)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auctions/" + roomCode + "/hammer")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SOLD"))
                .andExpect(jsonPath("$.soldPrice").value(22.50));

        // Verify Beta's budget dropped to 27.50
        mockMvc.perform(get("/api/auctions/" + roomCode)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bidderTwoJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.participants[1].remainingBudget").value(27.50));

        // Creator closes room -> status COMPLETED
        mockMvc.perform(post("/api/auctions/" + roomCode + "/close")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hostTokenJwt)
                        .header("X-Host-Token", rawHostToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // Non-existent room returns clean 404 with path and no stackTrace
        mockMvc.perform(get("/api/auctions/DOES-NOT-EXIST"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.path").value("/api/auctions/DOES-NOT-EXIST"))
                .andExpect(jsonPath("$.trace").doesNotExist());

        // OpenAPI spec is accessible
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths.length()", greaterThanOrEqualTo(5)));
    }
}
