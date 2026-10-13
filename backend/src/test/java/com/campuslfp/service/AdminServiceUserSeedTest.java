package com.campuslfp.service;

import com.campuslfp.dto.request.LoginRequest;
import com.campuslfp.dto.response.AuthResponse;
import com.campuslfp.enums.Role;
import com.campuslfp.mapper.RegistrationMapper;
import com.campuslfp.mapper.UserMapper;
import com.campuslfp.model.User;
import com.campuslfp.repository.FlagRepository;
import com.campuslfp.repository.ItemRepository;
import com.campuslfp.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminServiceUserSeedTest {

    @Mock
    private ItemRepository itemRepository;

    @Mock
    private FlagRepository flagRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserMapper userMapper;

    @Mock
    private RegistrationMapper registrationMapper;

    @InjectMocks
    private AdminService adminService;

    @InjectMocks
    private AuthService authService;

    @Test
    void shouldEnsureSystemAdminExistsWhenUserListIsEmpty() {
        AtomicReference<User> savedAdmin = new AtomicReference<>();

        when(userRepository.findByEmail("admin@college.edu")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(1L);
            saved.setCreatedAt(Instant.now());
            savedAdmin.set(saved);
            return saved;
        });
        when(userRepository.findAll())
                .thenAnswer(invocation -> savedAdmin.get() == null ? List.of() : List.of(savedAdmin.get()));

        List<User> users = adminService.getAllUsers();

        assertFalse(users.isEmpty());
        assertEquals("System Admin", users.get(0).getName());
        assertEquals(Role.ROLE_ADMIN, users.get(0).getRole());
    }

    @Test
    void shouldReturnUnapprovedUsersInPendingApprovalList() {
        User pendingUser = User.builder()
                .id(10L)
                .email("pending@college.edu")
                .name("Pending Student")
                .approved(false)
                .blocked(false)
                .role(Role.ROLE_STUDENT)
                .createdAt(Instant.now())
                .build();

        when(userRepository.findPending()).thenReturn(List.of(pendingUser));

        List<User> pending = adminService.getPendingUsers();

        assertEquals(1, pending.size());
        assertEquals("pending@college.edu", pending.get(0).getEmail());
    }

    @Test
    void shouldFallBackToApprovedFalseUsersWhenPendingQueryIsEmpty() {
        User pendingUser = User.builder()
                .id(11L)
                .email("pending@protonmail.com")
                .name("Pending External Student")
                .approved(false)
                .blocked(false)
                .ignored(false)
                .role(Role.ROLE_STUDENT)
                .createdAt(Instant.now())
                .build();

        when(userRepository.findPending()).thenReturn(List.of());
        when(userRepository.findByApprovedFalseAndIgnoredFalse()).thenReturn(List.of(pendingUser));

        List<User> pending = adminService.getPendingUsers();

        assertEquals(1, pending.size());
        assertEquals("pending@protonmail.com", pending.get(0).getEmail());
    }

    @Test
    void shouldReturnIgnoredUsersSeparately() {
        User ignoredUser = User.builder()
                .id(13L)
                .email("ignored@protonmail.com")
                .name("Ignored Student")
                .approved(false)
                .blocked(false)
                .ignored(true)
                .role(Role.ROLE_STUDENT)
                .createdAt(Instant.now())
                .build();

        when(userRepository.findByApprovedFalseAndIgnoredTrue()).thenReturn(List.of(ignoredUser));

        List<User> ignored = adminService.getIgnoredUsers();

        assertEquals(1, ignored.size());
        assertEquals("ignored@protonmail.com", ignored.get(0).getEmail());
    }

    @Test
    void shouldAutoApproveEducationalEmailDuringLogin() {
        User educationalUser = User.builder()
                .id(12L)
                .email("john@collage.edu.in")
                .name("John")
                .approved(false)
                .verified(false)
                .blocked(false)
                .role(Role.ROLE_STUDENT)
                .createdAt(Instant.now())
                .build();

        LoginRequest loginRequest = new LoginRequest();
        loginRequest.setEmail("john@collage.edu.in");
        loginRequest.setPassword("Password@123");

        when(userRepository.findByEmail("john@collage.edu.in")).thenReturn(Optional.of(educationalUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userMapper.toAuthResponse(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            AuthResponse response = new AuthResponse();
            response.setEmail(user.getEmail());
            response.setRole(user.getRole());
            return response;
        });

        AuthResponse response = authService.login(loginRequest);

        assertTrue(educationalUser.isApproved());
        assertTrue(educationalUser.isVerified());
        assertEquals("john@collage.edu.in", response.getEmail());
    }
}
