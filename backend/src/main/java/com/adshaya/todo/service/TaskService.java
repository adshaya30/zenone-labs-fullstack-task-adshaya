package com.adshaya.todo.service;

import com.adshaya.todo.dto.TaskRequest;
import com.adshaya.todo.dto.TaskResponse;
import com.adshaya.todo.entity.Task;
import com.adshaya.todo.exception.TaskNotFoundException;
import com.adshaya.todo.repository.AccountRepository;
import com.adshaya.todo.repository.TaskRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {
    private final TaskRepository tasks;
    private final AccountRepository accounts;

    public TaskService(TaskRepository tasks, AccountRepository accounts) {
        this.tasks = tasks;
        this.accounts = accounts;
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> listForAccount(Long accountId) {
        return tasks.findAllByAccount_IdOrderByDueDateAscIdAsc(accountId)
            .stream().map(TaskResponse::from).toList();
    }

    @Transactional
    public TaskResponse create(Long accountId, TaskRequest request) {
        Task task = tasks.save(new Task(accounts.getReferenceById(accountId), request));
        return TaskResponse.from(task);
    }

    @Transactional
    public TaskResponse update(Long id, Long accountId, TaskRequest request) {
        Task task = findOwned(id, accountId);
        task.update(request);
        return TaskResponse.from(task);
    }

    @Transactional
    public void delete(Long id, Long accountId) {
        tasks.delete(findOwned(id, accountId));
    }

    private Task findOwned(Long id, Long accountId) {
        return tasks.findByIdAndAccount_Id(id, accountId)
            .orElseThrow(TaskNotFoundException::new);
    }
}
