package com.adshaya.todo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthRequests {
    private AuthRequests() {}

    public record Register(
        @NotBlank(message = "Enter your name.")
        @Size(max = 100, message = "Enter a name of 100 characters or fewer.") String name,
        @NotBlank(message = "Enter your email address.")
        @Email(regexp = "[^\\s@]+@[^\\s@]+", message = "Enter a valid email address including @, such as name@example.com.")
        @Size(max = 254, message = "Enter an email address of 254 characters or fewer.") String email,
        @NotBlank(message = "Enter your password.")
        @Size(min = 8, max = 128, message = "Use 8 to 128 characters for your password.")
        @Pattern(regexp = "(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[\\p{P}\\p{S}]).*",
            message = "Use uppercase, lowercase, a number and a special character.")
        String password,
        @NotBlank(message = "Confirm your password.")
        @Size(max = 128, message = "Enter a password of 128 characters or fewer.") String confirmPassword
    ) {}

    public record Login(
        @NotBlank(message = "Enter your email address.")
        @Email(regexp = "[^\\s@]+@[^\\s@]+", message = "Enter a valid email address including @, such as name@example.com.")
        @Size(max = 254, message = "Enter an email address of 254 characters or fewer.") String email,
        @NotBlank(message = "Enter your password.")
        @Size(max = 128, message = "Enter a password of 128 characters or fewer.") String password
    ) {}
}
