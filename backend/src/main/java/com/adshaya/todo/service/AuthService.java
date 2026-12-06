package com.adshaya.todo.service;

import com.adshaya.todo.dto.AuthRequests;
import com.adshaya.todo.entity.Account;
import com.adshaya.todo.exception.AccountLockedException;
import com.adshaya.todo.exception.EmailAlreadyRegisteredException;
import com.adshaya.todo.exception.InvalidPasswordException;
import com.adshaya.todo.exception.UserNotFoundException;
import com.adshaya.todo.repository.AccountRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {
    private final AccountRepository accounts;
    private final PasswordEncoder passwords;
    private final Clock clock;
    private final String dummyHash;

    public AuthService(AccountRepository accounts, PasswordEncoder passwords, Clock clock) {
        this.accounts = accounts;
        this.passwords = passwords;
        this.clock = clock;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public void register(AuthRequests.Register request) {
        String email = normalizeEmail(request.email());
        if (accounts.existsByEmail(email)) {
            throw new EmailAlreadyRegisteredException();
        }
        accounts.saveAndFlush(new Account(request.name().strip(),
            email, passwords.encode(request.password())));
    }

    @Transactional(noRollbackFor = InvalidPasswordException.class)
    public Account authenticate(AuthRequests.Login request) {
        var account = accounts.findByEmail(normalizeEmail(request.email()));
        boolean matches = passwords.matches(request.password(),
            account.map(Account::getPasswordHash).orElse(dummyHash));
        if (account.isEmpty()) {
            throw new UserNotFoundException();
        }

        Account user = account.get();
        Instant now = clock.instant();
        if (user.isLocked(now)) {
            throw new AccountLockedException();
        }

        user.clearExpiredLock(now);
        if (!matches) {
            user.recordFailedAttempt(now);
            accounts.saveAndFlush(user);
            throw new InvalidPasswordException();
        }
        user.resetAttempts();
        return user;
    }

    private String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
