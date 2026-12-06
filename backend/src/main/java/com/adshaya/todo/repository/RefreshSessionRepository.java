package com.adshaya.todo.repository;

import com.adshaya.todo.entity.RefreshSession;
import com.adshaya.todo.entity.Role;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RefreshSessionRepository extends JpaRepository<RefreshSession, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RefreshSession s where s.id = :id")
    Optional<RefreshSession> findLocked(UUID id);

    @Modifying
    @Query("delete from RefreshSession s where s.expiresAt <= :now")
    void removeExpired(Instant now);

    boolean existsByIdAndExpiresAtAfterAndAccountRole(UUID id, Instant now, Role role);
}
