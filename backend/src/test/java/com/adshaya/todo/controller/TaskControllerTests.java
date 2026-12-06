package com.adshaya.todo.controller;

import com.adshaya.todo.service.TaskService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ExtendWith(MockitoExtension.class)
class TaskControllerTests {
    @Mock
    private TaskService tasks;

    @InjectMocks
    private TaskController controller;

    @Test
    void derivesTheAccountIdFromTheAuthenticatedJwt() {
        var jwt = Jwt.withTokenValue("test")
            .header("alg", "none")
            .subject("42")
            .build();
        when(tasks.listForAccount(42L)).thenReturn(List.of());

        assertTrue(controller.list(jwt).isEmpty());

        verify(tasks).listForAccount(42L);
    }
}
