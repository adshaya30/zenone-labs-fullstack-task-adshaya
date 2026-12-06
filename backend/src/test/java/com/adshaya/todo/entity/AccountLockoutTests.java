package com.adshaya.todo.entity;

import org.junit.jupiter.api.Test;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AccountLockoutTests {
    @Test
    void locksOnThirdFailureForTenMinutesAndClearsExpiredAttempts() {
        var account = new Account("Test User", "test@example.com", "test-hash");
        Instant firstAttempt = Instant.parse("2026-12-05T12:00:00Z");
        account.recordFailedAttempt(firstAttempt);
        account.recordFailedAttempt(firstAttempt.plusSeconds(1));
        assertFalse(account.isLocked(firstAttempt.plusSeconds(1)));

        Instant thirdAttempt = firstAttempt.plusSeconds(2);
        account.recordFailedAttempt(thirdAttempt);
        assertTrue(account.isLocked(thirdAttempt.plusSeconds(599)));
        assertFalse(account.isLocked(thirdAttempt.plusSeconds(600)));

        Instant retry = thirdAttempt.plusSeconds(600);
        account.clearExpiredLock(retry);
        account.recordFailedAttempt(retry);
        assertFalse(account.isLocked(retry));
    }
}
