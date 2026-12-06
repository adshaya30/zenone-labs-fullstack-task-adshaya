package com.adshaya.todo.service;

import com.adshaya.todo.dto.AuthRequests;
import com.adshaya.todo.entity.Account;
import com.adshaya.todo.repository.AccountRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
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
        accounts.saveAndFlush(new Account(request.name().strip(),
            normalizeEmail(request.email()), passwords.encode(request.password())));
    }

    @Transactional
    public Optional<Account> authenticate(AuthRequests.Login request) {
        var account = accounts.findByEmail(normalizeEmail(request.email()));
        boolean matches = passwords.matches(request.password(),
            account.map(Account::getPasswordHash).orElse(dummyHash));
        if (account.isEmpty()) {
            return Optional.empty();
        }

        Account user = account.get();
        Instant now = clock.instant();
        if (user.isLocked(now)) {
            return Optional.empty();
        }

        user.clearExpiredLock(now);
        if (!matches) {
            user.recordFailedAttempt(now);
            return Optional.empty();
        }
        user.resetAttempts();
        return account;
    }

    private String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
