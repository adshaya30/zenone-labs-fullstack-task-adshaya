package com.adshaya.todo.repository;

import com.adshaya.todo.entity.Task;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findAllByAccount_IdOrderByDueDateAscIdAsc(Long accountId);
    Optional<Task> findByIdAndAccount_Id(Long id, Long accountId);
}
