package com.adshaya.todo.exception;

public class InvalidPasswordException extends RuntimeException {
    public InvalidPasswordException() {
        super("Invalid email or password. Please try again.");
    }
}
