package com.adshaya.todo.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "todo_accounts")
public class Account {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String email;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role = Role.USER;
    private int failedAttempts;
    private Instant lockedUntil;

    protected Account() {}

    public Account(String name, String email, String passwordHash) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public Role getRole() { return role; }

    public boolean isLocked(Instant now) {
        return lockedUntil != null && now.isBefore(lockedUntil);
    }

    public void clearExpiredLock(Instant now) {
        if (lockedUntil != null && !isLocked(now)) {
            resetAttempts();
        }
    }

    public void recordFailedAttempt(Instant now) {
        if (++failedAttempts >= 3) {
            lockedUntil = now.plusSeconds(600);
        }
    }

    public void resetAttempts() {
        failedAttempts = 0;
        lockedUntil = null;
    }
}
