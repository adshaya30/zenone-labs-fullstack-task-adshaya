package com.adshaya.todo.service;

import com.adshaya.todo.dto.TaskRequest;
import com.adshaya.todo.entity.Account;
import com.adshaya.todo.entity.Task;
import com.adshaya.todo.entity.TaskStatus;
import com.adshaya.todo.exception.TaskNotFoundException;
import com.adshaya.todo.repository.AccountRepository;
import com.adshaya.todo.repository.TaskRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TaskServiceTests {
    @Mock
    private TaskRepository tasks;

    @Mock
    private AccountRepository accounts;

    @InjectMocks
    private TaskService service;

    @Test
    void listsOnlyTasksForTheRequestedAccount() {
        var owner = new Account("User Two", "two@example.com", "hash");
        var task = new Task(owner, request("Second user's task", TaskStatus.TODO));
        when(tasks.findAllByAccount_IdOrderByDueDateAscIdAsc(2L)).thenReturn(List.of(task));

        var result = service.listForAccount(2L);

        assertEquals(1, result.size());
        assertEquals("Second user's task", result.get(0).title());
        verify(tasks).findAllByAccount_IdOrderByDueDateAscIdAsc(2L);
    }

    @Test
    void assignsTheRequestedAccountWhenCreatingATask() {
        var owner = mock(Account.class);
        when(accounts.getReferenceById(2L)).thenReturn(owner);
        when(tasks.save(any(Task.class))).thenAnswer(call -> call.getArgument(0));

        service.create(2L, request("Owned task", TaskStatus.TODO));

        var saved = ArgumentCaptor.forClass(Task.class);
        verify(tasks).save(saved.capture());
        assertSame(owner, saved.getValue().getAccount());
    }

    @Test
    void updatesAnOwnedTaskAndKeepsItsOwner() {
        var owner = new Account("User Two", "two@example.com", "hash");
        var task = new Task(owner, request("Old title", TaskStatus.TODO));
        when(tasks.findByIdAndAccount_Id(9L, 2L)).thenReturn(Optional.of(task));

        var result = service.update(9L, 2L, request("Updated title", TaskStatus.COMPLETED));

        assertEquals("Updated title", result.title());
        assertEquals(TaskStatus.COMPLETED, result.status());
        assertSame(owner, task.getAccount());
    }

    @Test
    void doesNotUpdateAnotherAccountsTask() {
        when(tasks.findByIdAndAccount_Id(9L, 2L)).thenReturn(Optional.empty());

        var exception = assertThrows(TaskNotFoundException.class,
            () -> service.update(9L, 2L, request("Attempted edit", TaskStatus.TODO)));

        assertEquals("Task not found", exception.getMessage());
        verify(tasks, never()).save(any(Task.class));
    }

    @Test
    void deletesAnOwnedTask() {
        var task = new Task(new Account("User Two", "two@example.com", "hash"),
            request("Owned task", TaskStatus.TODO));
        when(tasks.findByIdAndAccount_Id(9L, 2L)).thenReturn(Optional.of(task));

        service.delete(9L, 2L);

        verify(tasks).delete(task);
    }

    @Test
    void doesNotDeleteAnotherAccountsTask() {
        when(tasks.findByIdAndAccount_Id(9L, 2L)).thenReturn(Optional.empty());

        var exception = assertThrows(TaskNotFoundException.class, () -> service.delete(9L, 2L));

        assertEquals("Task not found", exception.getMessage());
        verify(tasks, never()).delete(any(Task.class));
    }

    private static TaskRequest request(String title, TaskStatus status) {
        return new TaskRequest(title, "Description", status, LocalDate.parse("2026-12-10"));
    }
}
