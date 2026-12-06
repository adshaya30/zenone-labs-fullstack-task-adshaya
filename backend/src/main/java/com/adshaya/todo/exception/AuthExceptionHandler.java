package com.adshaya.todo.exception;

import com.adshaya.todo.controller.AuthController;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = AuthController.class)
public class AuthExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ValidationResponse invalidFields(MethodArgumentNotValidException exception) {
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
        return new ValidationResponse("Check the highlighted fields.", errors);
    }

    @ExceptionHandler(AuthValidationException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ValidationResponse invalidField(AuthValidationException exception) {
        return new ValidationResponse("Check the highlighted fields.",
            Map.of(exception.getField(), exception.getMessage()));
    }

    public record ValidationResponse(String message, Map<String, String> fieldErrors) {}
}
