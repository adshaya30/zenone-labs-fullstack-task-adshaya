package com.adshaya.todo.dto;

import com.adshaya.todo.entity.TaskStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record TaskRequest(
    @NotBlank(message = "Enter a task title.")
    @Size(max = 200, message = "Use 200 characters or fewer.")
    String title,
    @Size(max = 5000, message = "Use 5000 characters or fewer.")
    String description,
    @NotNull(message = "Choose a task status.")
    TaskStatus status,
    @NotNull(message = "Choose a due date.")
    LocalDate dueDate
) {}
