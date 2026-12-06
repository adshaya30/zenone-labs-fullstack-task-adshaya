package com.adshaya.todo.exception;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AuthExceptionHandlerTests {
    private final AuthExceptionHandler handler = new AuthExceptionHandler();

    @Test
    void loginFailuresHaveOnePublicResponse() {
        List<ResponseEntity<AuthExceptionHandler.ApiError>> responses = List.of(
            handler.loginFailure(new UserNotFoundException()),
            handler.loginFailure(new InvalidPasswordException()),
            handler.loginFailure(new AccountLockedException())
        );

        for (var response : responses) {
            assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
            assertEquals("Invalid email or password. Please try again.", response.getBody().message());
        }
    }

    @Test
    void registrationFailuresUseTheirRequestedResponses() {
        var mismatch = handler.passwordMismatch(new PasswordMismatchException());
        var duplicate = handler.emailAlreadyRegistered(new EmailAlreadyRegisteredException());

        assertEquals(HttpStatus.BAD_REQUEST, mismatch.getStatusCode());
        assertEquals("Passwords do not match", mismatch.getBody().fieldErrors().get("confirmPassword"));
        assertEquals(HttpStatus.CONFLICT, duplicate.getStatusCode());
        assertEquals("Email already registered", duplicate.getBody().message());
    }

    @Test
    void missingOrUnownedTaskUsesThePublicNotFoundResponse() {
        ResponseEntity<AuthExceptionHandler.ApiError> response = handler.taskNotFound(new TaskNotFoundException());

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertEquals("Task not found", response.getBody().message());
    }
}
