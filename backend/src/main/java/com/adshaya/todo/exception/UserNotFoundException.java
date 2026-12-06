package com.adshaya.todo.exception;

public class UserNotFoundException extends RuntimeException {
    public UserNotFoundException() {
        super("Invalid email or password. Please try again.");
    }
}
