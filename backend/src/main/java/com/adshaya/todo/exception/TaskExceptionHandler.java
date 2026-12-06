package com.adshaya.todo.exception;

import com.adshaya.todo.controller.TaskController;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = TaskController.class)
public class TaskExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ValidationResponse invalidFields(MethodArgumentNotValidException exception) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (var error : exception.getBindingResult().getFieldErrors()) {
            if (error.getDefaultMessage() != null) {
                errors.putIfAbsent(error.getField(), error.getDefaultMessage());
            }
        }
        return new ValidationResponse("Check the highlighted fields.", errors);
    }

    public record ValidationResponse(String message, Map<String, String> fieldErrors) {}
}
