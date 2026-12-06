package com.adshaya.todo.service;

import com.adshaya.todo.entity.Account;
import com.adshaya.todo.entity.RefreshSession;
import com.adshaya.todo.entity.Role;
import com.adshaya.todo.repository.RefreshSessionRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SessionService {
    private static final Duration SESSION_LIFETIME = Duration.ofDays(1);
    private static final Duration ACCESS_LIFETIME = Duration.ofMinutes(15);
    private final SecureRandom random = new SecureRandom();
    private final RefreshSessionRepository sessions;
    private final Clock clock;

    public SessionService(RefreshSessionRepository sessions, Clock clock) {
        this.sessions = sessions;
        this.clock = clock;
    }

    @Transactional
    public Tokens start(Account account) {
        Instant now = clock.instant();
        sessions.removeExpired(now);
        UUID id = UUID.randomUUID();
        String token = generateToken(id);
        var session = sessions.save(new RefreshSession(id, account, hash(token), now.plus(SESSION_LIFETIME)));
        return pair(session, token, now);
    }

    @Transactional
    public Optional<Tokens> refresh(String token) {
        return findMatching(token).flatMap(session -> {
            Instant now = clock.instant();
            if (!now.isBefore(session.getExpiresAt())) {
                return Optional.empty();
            }
            String next = generateToken(session.getId());
            session.rotate(hash(next));
            return Optional.of(pair(session, next, now));
        });
    }

    @Transactional
    public void logout(String refreshToken, String accessSessionId) {
        Optional<UUID> accessId = parseId(accessSessionId);
        if (accessId.isPresent()) {
            sessions.findLocked(accessId.get()).ifPresent(sessions::delete);
        } else {
            findMatching(refreshToken).ifPresent(sessions::delete);
        }
    }

    public boolean isActive(String id, String roleClaim) {
        return parseId(id).filter(value -> {
            for (Role role : Role.values()) {
                if (role.name().equals(roleClaim)) {
                    return sessions.existsByIdAndExpiresAtAfterAndAccountRole(value, clock.instant(), role);
                }
            }
            return false;
        }).isPresent();
    }

    private Optional<RefreshSession> findMatching(String token) {
        if (token == null || token.length() != 80 || token.charAt(36) != '.') {
            return Optional.empty();
        }
        return parseId(token.substring(0, 36)).flatMap(sessions::findLocked)
            .filter(session -> MessageDigest.isEqual(
                session.getTokenHash().getBytes(StandardCharsets.US_ASCII),
                hash(token).getBytes(StandardCharsets.US_ASCII)));
    }

    private Optional<UUID> parseId(String id) {
        if (id == null || id.length() != 36) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(id));
        } catch (IllegalArgumentException exception) {
            return Optional.empty();
        }
    }

    private String generateToken(UUID id) {
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        return id + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
    }

    private static String hash(String token) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private Tokens pair(RefreshSession session, String token, Instant now) {
        Instant accessExpiry = now.plus(ACCESS_LIFETIME);
        if (accessExpiry.isAfter(session.getExpiresAt())) {
            accessExpiry = session.getExpiresAt();
        }
        return new Tokens(session.getId().toString(), session.getAccount().getId().toString(),
            session.getAccount().getName(), session.getAccount().getRole(), token, now, accessExpiry);
    }

    public record Tokens(String sessionId, String accountId, String name, Role role, String refreshToken,
                         Instant issuedAt, Instant accessExpiry) {}
}
