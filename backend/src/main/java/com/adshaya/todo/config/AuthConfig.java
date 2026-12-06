package com.adshaya.todo.config;

import com.adshaya.todo.service.SessionService;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.Set;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.Cookie;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;

@Configuration
public class AuthConfig {
    public static final String SESSION_COOKIE = "todo_session";
    public static final String REFRESH_COOKIE = "todo_refresh";
    public static final String ISSUER = "todo";
    public static final MacAlgorithm ACCESS_JWT_ALGORITHM = MacAlgorithm.HS512;
    private static final Set<String> PUBLIC_AUTH_PATHS = Set.of(
        "/auth/csrf", "/auth/login", "/auth/register", "/auth/logout", "/auth/refresh");

    @Bean
    Clock authClock() {
        return Clock.systemUTC();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    @Bean
    SecretKey authKey(@Value("${app.auth.jwt-secret}") String secret,
                      @Value("${app.auth.secure-cookie}") boolean secureCookie) {
        byte[] key = secret.getBytes(StandardCharsets.UTF_8);
        if (key.length == 0 && !secureCookie) {
            key = new byte[64];
            new SecureRandom().nextBytes(key);
        }
        if (key.length < 64) {
            throw new IllegalArgumentException("AUTH_JWT_SECRET must be at least 64 bytes.");
        }
        return new SecretKeySpec(key, "HmacSHA512");
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey authKey) {
        return NimbusJwtEncoder.withSecretKey(authKey).algorithm(ACCESS_JWT_ALGORITHM).build();
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey authKey, SessionService sessions, Clock clock) {
        var decoder = NimbusJwtDecoder.withSecretKey(authKey).macAlgorithm(ACCESS_JWT_ALGORITHM).build();
        var timestamps = new JwtTimestampValidator(Duration.ZERO);
        timestamps.setClock(clock);
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
            timestamps, new JwtIssuerValidator(ISSUER),
            jwt -> sessions.isActive(jwt.getClaimAsString("sid"), jwt.getClaimAsString("role"))
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"))));
        return decoder;
    }

    @Bean
    SecurityFilterChain authSecurity(HttpSecurity http,
        @Value("${app.auth.secure-cookie}") boolean secureCookie) {
        var csrf = new CookieCsrfTokenRepository();
        csrf.setCookieCustomizer(cookie -> cookie.path("/").sameSite("Lax").secure(secureCookie));
        var authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("role");
        authorities.setAuthorityPrefix("ROLE_");
        var authentication = new JwtAuthenticationConverter();
        authentication.setJwtGrantedAuthoritiesConverter(authorities);
        return http
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(config -> config.csrfTokenRepository(csrf))
            .logout(logout -> logout.disable())
            .authorizeHttpRequests(auth -> auth
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(PUBLIC_AUTH_PATHS.toArray(String[]::new)).permitAll()
                .requestMatchers("/admin", "/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth -> oauth
                .bearerTokenResolver(request -> {
                    String path = request.getServletPath();
                    if (PUBLIC_AUTH_PATHS.contains(path)) {
                        return null;
                    }
                    Cookie[] cookies = request.getCookies();
                    if (cookies != null) {
                        for (Cookie cookie : cookies) {
                            if (SESSION_COOKIE.equals(cookie.getName())) {
                                return cookie.getValue();
                            }
                        }
                    }
                    return null;
                })
                .jwt(jwt -> jwt.jwtAuthenticationConverter(authentication)))
            .build();
    }
}
