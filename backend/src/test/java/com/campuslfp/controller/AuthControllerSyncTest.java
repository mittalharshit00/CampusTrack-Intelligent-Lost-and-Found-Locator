package com.campuslfp.controller;

import com.campuslfp.dto.request.UserSyncRequest;
import com.campuslfp.enums.Role;
import com.campuslfp.exception.BadRequestException;
import com.campuslfp.model.User;
import com.campuslfp.repository.UserRepository;
import com.campuslfp.service.AuthService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthControllerSyncTest {

    @Mock
    private AuthService authService;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private AuthController authController;

    @Test
    void shouldReplaceStaleUuidUserWithRealIdentityDuringSync() {
        User staleUser = new User();
        staleUser.setId(8L);
        staleUser.setEmail("11111111-2222-3333-4444-555555666666");
        staleUser.setName("Alice Johnson");
        staleUser.setRole(Role.ROLE_STUDENT);
        staleUser.setApproved(true);
        staleUser.setBlocked(false);
        staleUser.setCreatedAt(Instant.now());

        when(userRepository.findByEmail("student@college.edu")).thenReturn(Optional.empty());
        when(userRepository.findAll()).thenReturn(List.of(staleUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ResponseEntity<User> response = authController.syncUser(UserSyncRequest.builder()
                .email("student@college.edu")
                .name("Alice Johnson")
                .role("ROLE_STUDENT")
                .build());

        assertNotNull(response.getBody());
        assertEquals("student@college.edu", response.getBody().getEmail());
        assertEquals("Alice Johnson", response.getBody().getName());
        assertEquals(Role.ROLE_STUDENT, response.getBody().getRole());
    }

    @Test
    void shouldMapKeycloakUserRoleToStudentRoleDuringSync() {
        User existingUser = new User();
        existingUser.setEmail("student@college.edu");
        existingUser.setName("Student User");
        existingUser.setBlocked(false);
        existingUser.setApproved(true);
        existingUser.setRole(Role.ROLE_STUDENT);

        when(userRepository.findByEmail("student@college.edu")).thenReturn(Optional.of(existingUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ResponseEntity<User> response = authController.syncUser(UserSyncRequest.builder()
                .email("student@college.edu")
                .name("Student User")
                .role("ROLE_USER")
                .build());

        assertNotNull(response.getBody());
        assertEquals(Role.ROLE_STUDENT, response.getBody().getRole());
    }

    @Test
    void shouldRejectBlockedUsersDuringSync() {
        User blockedUser = new User();
        blockedUser.setEmail("blocked@student.edu");
        blockedUser.setBlocked(true);
        blockedUser.setApproved(true);
        blockedUser.setRole(Role.ROLE_STUDENT);

        when(userRepository.findByEmail("blocked@student.edu")).thenReturn(Optional.of(blockedUser));

        BadRequestException ex = assertThrows(BadRequestException.class, () -> authController.syncUser(
                UserSyncRequest.builder()
                        .email("blocked@student.edu")
                        .name("Blocked Student")
                        .role("ROLE_STUDENT")
                        .build()));

        assertEquals("You are blocked", ex.getMessage());
    }

    @Test
    void shouldRejectUuidLikeEmailsDuringSync() {
        BadRequestException ex = assertThrows(BadRequestException.class, () -> authController.syncUser(
                UserSyncRequest.builder()
                        .email("11111111-2222-3333-4444-555555666666")
                        .name("11111111-2222-3333-4444-555555666666")
                        .role("ROLE_STUDENT")
                        .build()));

        assertEquals("A valid email is required", ex.getMessage());
    }

    @Test
    void shouldKeepUnapprovedNonCampusUsersPendingDuringSync() {
        User pendingUser = new User();
        pendingUser.setEmail("student@example.com");
        pendingUser.setBlocked(false);
        pendingUser.setApproved(false);
        pendingUser.setRole(Role.ROLE_STUDENT);

        when(userRepository.findByEmail("student@example.com")).thenReturn(Optional.of(pendingUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ResponseEntity<User> response = authController.syncUser(UserSyncRequest.builder()
                .email("student@example.com")
                .name("Pending Student")
                .role("ROLE_STUDENT")
                .build());

        assertNotNull(response.getBody());
        assertEquals("student@example.com", response.getBody().getEmail());
        assertEquals(false, response.getBody().isApproved());
        assertEquals("Pending Student", response.getBody().getName());
    }

    @Test
    void shouldAutoApproveEducationalDomainUserDuringSync() {
        User pendingCampusUser = new User();
        pendingCampusUser.setEmail("john@collage.edu.in");
        pendingCampusUser.setBlocked(false);
        pendingCampusUser.setApproved(false);
        pendingCampusUser.setRole(Role.ROLE_STUDENT);

        when(userRepository.findByEmail("john@collage.edu.in")).thenReturn(Optional.of(pendingCampusUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ResponseEntity<User> response = authController.syncUser(UserSyncRequest.builder()
                .email("john@collage.edu.in")
                .name("John")
                .role("ROLE_STUDENT")
                .build());

        assertNotNull(response.getBody());
        assertEquals("john@collage.edu.in", response.getBody().getEmail());
        assertEquals(true, response.getBody().isApproved());
    }

    @Test
    void shouldAutoApproveUnapprovedCampusUsersDuringSync() {
        User pendingCampusUser = new User();
        pendingCampusUser.setEmail("student@college.edu");
        pendingCampusUser.setBlocked(false);
        pendingCampusUser.setApproved(false);
        pendingCampusUser.setRole(Role.ROLE_STUDENT);

        when(userRepository.findByEmail("student@college.edu")).thenReturn(Optional.of(pendingCampusUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ResponseEntity<User> response = authController.syncUser(UserSyncRequest.builder()
                .email("student@college.edu")
                .name("Pending Campus Student")
                .role("ROLE_STUDENT")
                .build());

        assertNotNull(response.getBody());
        assertEquals("student@college.edu", response.getBody().getEmail());
        assertEquals(true, response.getBody().isApproved());
    }
}
