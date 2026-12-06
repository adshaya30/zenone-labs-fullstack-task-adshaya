package com.adshaya.todo.exception;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class AuthExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ValidationResponse> invalidFields(MethodArgumentNotValidException exception) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (var error : exception.getBindingResult().getFieldErrors()) {
            String message = error.getDefaultMessage();
            if (message == null) continue;
            if ("NotBlank".equals(error.getCode())) {
                errors.put(error.getField(), message);
            } else {
                errors.putIfAbsent(error.getField(), message);
            }
        }
        return ResponseEntity.badRequest().body(new ValidationResponse("Check the highlighted fields.", errors));
    }

    @ExceptionHandler(AuthValidationException.class)
    public ResponseEntity<ValidationResponse> invalidField(AuthValidationException exception) {
        return ResponseEntity.badRequest().body(new ValidationResponse("Check the highlighted fields.",
            Map.of(exception.getField(), exception.getMessage())));
    }

    @ExceptionHandler(PasswordMismatchException.class)
    public ResponseEntity<ValidationResponse> passwordMismatch(PasswordMismatchException exception) {
        return ResponseEntity.badRequest().body(new ValidationResponse("Check the highlighted fields.",
            Map.of("confirmPassword", exception.getMessage())));
    }

    @ExceptionHandler({
        UserNotFoundException.class,
        InvalidPasswordException.class,
        AccountLockedException.class
    })
    public ResponseEntity<ApiError> loginFailure(RuntimeException exception) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(new ApiError("Invalid email or password. Please try again."));
    }

    @ExceptionHandler(EmailAlreadyRegisteredException.class)
    public ResponseEntity<ApiError> emailAlreadyRegistered(EmailAlreadyRegisteredException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new ApiError("Email already registered"));
    }

    @ExceptionHandler(TaskNotFoundException.class)
    public ResponseEntity<ApiError> taskNotFound(TaskNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ApiError("Task not found"));
    }

    public record ValidationResponse(String message, Map<String, String> fieldErrors) {}
    public record ApiError(String message) {}
}
