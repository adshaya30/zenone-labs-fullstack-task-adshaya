package com.adshaya.todo.service;

import com.adshaya.todo.entity.Account;
import com.adshaya.todo.entity.RefreshSession;
import com.adshaya.todo.repository.RefreshSessionRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SessionServiceTests {
    @Test
    void rotatesRefreshAndKeepsAbsoluteExpiry() {
        Instant now = Instant.parse("2026-12-06T10:00:00Z");
        var clock = mock(Clock.class);
        var repository = mock(RefreshSessionRepository.class);
        var account = mock(Account.class);
        when(clock.instant()).thenReturn(now);
        when(account.getId()).thenReturn(1L);
        when(account.getName()).thenReturn("Test");
        when(repository.save(any(RefreshSession.class))).thenAnswer(call -> call.getArgument(0));

        var service = new SessionService(repository, clock);
        var first = service.start(account);
        assertEquals(now.plus(Duration.ofMinutes(15)), first.accessExpiry());
        var saved = ArgumentCaptor.forClass(RefreshSession.class);
        verify(repository).save(saved.capture());
        var session = saved.getValue();
        assertEquals(now.plus(Duration.ofDays(1)), session.getExpiresAt());
        assertNotEquals(first.refreshToken(), session.getTokenHash());
        when(repository.findLocked(UUID.fromString(first.sessionId()))).thenReturn(Optional.of(session));

        when(clock.instant()).thenReturn(session.getExpiresAt().minusSeconds(60));
        var rotated = service.refresh(first.refreshToken()).orElseThrow();
        assertNotEquals(first.refreshToken(), rotated.refreshToken());
        assertEquals(session.getExpiresAt(), rotated.accessExpiry());
        assertTrue(service.refresh(first.refreshToken()).isEmpty());

        when(clock.instant()).thenReturn(session.getExpiresAt());
        assertTrue(service.refresh(rotated.refreshToken()).isEmpty());
    }
}
