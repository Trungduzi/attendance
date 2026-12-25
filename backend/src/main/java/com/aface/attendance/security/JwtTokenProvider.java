package com.aface.attendance.security;

import com.aface.attendance.entity.User;
import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtTokenProvider {

    private final SecretKey key;
    private final long expirationMs;
    private final long refreshExpirationMs;

    public JwtTokenProvider(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:3600000}") long expirationMs,
            @Value("${app.jwt.refresh-expiration-ms:86400000}") long refreshExpirationMs) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    public String generateAccessToken(User user) {
        return tokenBuilder(user, expirationMs)
                .claim("username", user.getUsername())
                .claim("role", user.getRole())
                .signWith(key)
                .compact();
    }

    public String generateRefreshToken(User user) {
        return tokenBuilder(user, refreshExpirationMs)
                .claim("type", "refresh")
                .signWith(key)
                .compact();
    }

    private JwtBuilder tokenBuilder(User user, long lifetimeMs) {
        Date now = new Date();
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("passwordVersion", user.getPasswordVersion())
                .issuedAt(now)
                .expiration(new Date(now.getTime() + lifetimeMs));
    }

    public Claims parseAccessToken(String token) {
        Claims claims = parse(token);
        if (claims.get("role", String.class) == null || "refresh".equals(claims.get("type"))) {
            throw new JwtException("Not an access token");
        }
        return claims;
    }

    public boolean isCurrent(Claims claims, User user) {
        // Tokens issued before V27 remain valid until the first password change.
        Integer version = claims.get("passwordVersion", Integer.class);
        return Boolean.TRUE.equals(user.getEnabled())
                && user.getPasswordVersion() == (version == null ? 0 : version)
                && (claims.get("role") == null || user.getRole().equals(claims.get("role")));
    }

    public long getExpirationMs() { return expirationMs; }
    public long getRefreshExpirationMs() { return refreshExpirationMs; }

    public Claims parseRefreshToken(String token) {
        Claims claims = parse(token);
        String type = claims.get("type", String.class);
        if (!"refresh".equals(type)) throw new JwtException("Not a refresh token");
        return claims;
    }

    private Claims parse(String token) {
        if (token == null || token.isBlank()) throw new JwtException("Missing token");
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }
}
