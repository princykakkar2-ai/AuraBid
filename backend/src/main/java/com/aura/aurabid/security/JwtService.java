package com.aura.aurabid.security;

import com.aura.aurabid.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Service
@Slf4j
public class JwtService {

    @Value("${aurabid.jwt.secret:}")
    private String configuredSecret;

    @Getter
    @Value("${aurabid.jwt.expiration-ms:86400000}")
    private long expirationMs;

    private SecretKey signingKey;

    @PostConstruct
    void initKey() {
        if (configuredSecret != null && !configuredSecret.isBlank()) {
            byte[] keyBytes = Decoders.BASE64.decode(configuredSecret.trim());
            if (keyBytes.length < 32) {
                throw new IllegalStateException("AURABID_JWT_SECRET must decode to at least 256 bits (32 bytes)");
            }
            this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        } else {
            byte[] randomBytes = new byte[32];
            new SecureRandom().nextBytes(randomBytes);
            this.signingKey = Keys.hmacShaKeyFor(randomBytes);
            log.warn("AURABID_JWT_SECRET is not set. Generated an ephemeral 256-bit JWT key for this session. "
                    + "Set AURABID_JWT_SECRET in production so tokens survive restarts.");
        }
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(expirationMs);

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getEmail())
                .claim("uid", user.getId())
                .claim("role", user.getRole().name())
                .claim("name", user.getFullName())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }

    public Claims parseAndValidate(String token) throws ExpiredJwtException, JwtException {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractEmail(String token) {
        return parseAndValidate(token).getSubject();
    }

    public Instant extractExpiration(String token) {
        return parseAndValidate(token).getExpiration().toInstant();
    }
}
