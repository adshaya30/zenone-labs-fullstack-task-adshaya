package com.adshaya.todo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthRequests {
    private AuthRequests() {}

    public record Register(
        @NotBlank(message = "Full name is required")
        @Size(max = 100, message = "Full name must be 100 characters or fewer") String name,
        @NotBlank(message = "Email is required")
        @Email(regexp = "[^\\s@]+@[^\\s@]+", message = "Invalid email format")
        @Size(max = 254, message = "Enter an email address of 254 characters or fewer.") String email,
        @NotBlank(message = "Password is required")
        @Size.List({
            @Size(min = 8, message = "Password must be at least 8 characters"),
            @Size(max = 128, message = "Password must be 128 characters or fewer")
        })
        @Pattern.List({
            @Pattern(regexp = "(?s)(?=.*[0-9]).*", message = "Password must contain at least 1 number"),
            @Pattern(regexp = "(?s)(?=.*[a-z]).*", message = "Password must contain at least 1 lowercase letter"),
            @Pattern(regexp = "(?s)(?=.*[A-Z]).*", message = "Password must contain at least 1 uppercase letter"),
            @Pattern(regexp = "(?s)(?=.*[\\p{P}\\p{S}]).*",
                message = "Password must contain at least 1 special character")
        })
        String password,
        @NotBlank(message = "Confirm password is required")
        @Size(max = 128, message = "Confirm password must be 128 characters or fewer") String confirmPassword
    ) {}

    public record Login(
        @NotBlank(message = "Email is required")
        @Email(regexp = "[^\\s@]+@[^\\s@]+", message = "Invalid email format")
        @Size(max = 254, message = "Enter an email address of 254 characters or fewer.") String email,
        @NotBlank(message = "Password is required")
        @Size(max = 128, message = "Enter a password of 128 characters or fewer.") String password
    ) {}
}
