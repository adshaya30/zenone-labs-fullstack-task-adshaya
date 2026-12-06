package com.adshaya.todo.controller;

import com.adshaya.todo.config.AuthConfig;
import com.adshaya.todo.dto.AuthRequests;
import com.adshaya.todo.exception.AuthValidationException;
import com.adshaya.todo.service.AuthService;
import com.adshaya.todo.service.SessionService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {
    private final AuthService auth;
    private final SessionService sessions;
    private final JwtEncoder tokens;
    private final JwtDecoder decoder;
    private final boolean secureCookie;

    public AuthController(AuthService auth, SessionService sessions, JwtEncoder tokens, JwtDecoder decoder,
        @Value("${app.auth.secure-cookie}") boolean secureCookie) {
        this.auth = auth;
        this.sessions = sessions;
        this.tokens = tokens;
        this.decoder = decoder;
        this.secureCookie = secureCookie;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken csrfToken) {
        return Map.of("token", csrfToken.getToken());
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody AuthRequests.Register request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new AuthValidationException("confirmPassword", "Passwords do not match.");
        }
        try {
            auth.register(request);
        } catch (DataIntegrityViolationException ignored) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Unable to create an account with these details."));
        }
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody AuthRequests.Login request) {
        var account = auth.authenticate(request);
        if (account.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message",
                "Unable to log in. Check your credentials or try again later."));
        }

        return issueCookies(sessions.start(account.get()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<Void> refresh(@CookieValue(name = AuthConfig.REFRESH_COOKIE, required = false) String refresh) {
        return sessions.refresh(refresh).map(this::issueCookies)
            .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build());
    }

    private ResponseEntity<Void> issueCookies(SessionService.Tokens session) {
        var claims = JwtClaimsSet.builder().issuer(AuthConfig.ISSUER)
            .subject(session.accountId()).claim("name", session.name()).claim("sid", session.sessionId())
            .claim("role", session.role().name())
            .issuedAt(session.issuedAt()).expiresAt(session.accessExpiry()).build();
        var header = JwsHeader.with(AuthConfig.ACCESS_JWT_ALGORITHM).build();
        String token = tokens.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,
            sessionCookie(AuthConfig.SESSION_COOKIE, token, false),
            sessionCookie(AuthConfig.REFRESH_COOKIE, session.refreshToken(), false)).build();
    }

    @GetMapping("/me")
    public Map<String, String> me(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("name", jwt.getClaimAsString("name"));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
        @CookieValue(name = AuthConfig.REFRESH_COOKIE, required = false) String refresh,
        @CookieValue(name = AuthConfig.SESSION_COOKIE, required = false) String access) {
        sessions.logout(refresh, accessSessionId(access));
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,
            sessionCookie(AuthConfig.SESSION_COOKIE, "", true),
            sessionCookie(AuthConfig.REFRESH_COOKIE, "", true)).build();
    }

    private String accessSessionId(String access) {
        if (access == null) {
            return null;
        }
        try {
            return decoder.decode(access).getClaimAsString("sid");
        } catch (JwtException ignored) {
            return null;
        }
    }

    private String sessionCookie(String name, String value, boolean clear) {
        var cookie = ResponseCookie.from(name, value)
            .httpOnly(true).secure(secureCookie).sameSite("Lax").path("/");
        if (clear) {
            cookie.maxAge(Duration.ZERO);
        }
        return cookie.build().toString();
    }
}
