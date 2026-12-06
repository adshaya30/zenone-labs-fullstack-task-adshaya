package com.adshaya.todo.service;

import com.adshaya.todo.dto.AuthRequests;
import com.adshaya.todo.entity.Account;
import com.adshaya.todo.exception.AccountLockedException;
import com.adshaya.todo.exception.EmailAlreadyRegisteredException;
import com.adshaya.todo.exception.InvalidPasswordException;
import com.adshaya.todo.exception.UserNotFoundException;
import com.adshaya.todo.repository.AccountRepository;
import java.time.Clock;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class AuthServiceIntegrationTests {
    @Autowired
    private AuthService auth;

    @Autowired
    private AccountRepository accounts;

    @Autowired
    private Clock clock;

    @Test
    void commitsTheThirdFailedAttemptBeforeReturningTheLockoutError() {
        String email = uniqueEmail();
        auth.register(registerRequest(email));

        try {
            var wrongPassword = new AuthRequests.Login(email, "wrong-password");
            assertThrows(InvalidPasswordException.class, () -> auth.authenticate(wrongPassword));
            assertThrows(InvalidPasswordException.class, () -> auth.authenticate(wrongPassword));
            assertThrows(InvalidPasswordException.class, () -> auth.authenticate(wrongPassword));

            Account saved = findAccount(email);
            assertTrue(saved.isLocked(clock.instant()));
            assertThrows(AccountLockedException.class,
                () -> auth.authenticate(new AuthRequests.Login(email, "correct-Password1!")));
        } finally {
            deleteAccount(email);
        }
    }

    @Test
    void reportsUnknownUsersAndDuplicateRegistrationsWithDedicatedExceptions() {
        String email = uniqueEmail();
        assertThrows(UserNotFoundException.class,
            () -> auth.authenticate(new AuthRequests.Login(email, "unknown-password")));
        auth.register(registerRequest(email));

        try {
            assertThrows(EmailAlreadyRegisteredException.class, () -> auth.register(registerRequest(email)));
        } finally {
            deleteAccount(email);
        }
    }

    private AuthRequests.Register registerRequest(String email) {
        return new AuthRequests.Register("Test User", email, "correct-Password1!", "correct-Password1!");
    }

    private String uniqueEmail() {
        return "error-test-" + UUID.randomUUID() + "@example.test";
    }

    private Account findAccount(String email) {
        return accounts.findAll().stream()
            .filter(account -> email.equals(account.getEmail()))
            .findFirst()
            .orElseThrow();
    }

    private void deleteAccount(String email) {
        accounts.findAll().stream()
            .filter(account -> email.equals(account.getEmail()))
            .findFirst()
            .ifPresent(accounts::delete);
    }
}
