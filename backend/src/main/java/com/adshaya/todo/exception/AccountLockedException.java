package com.adshaya.todo.exception;

public class AccountLockedException extends RuntimeException {
    public AccountLockedException() {
        super("Invalid email or password. Please try again.");
    }
}
