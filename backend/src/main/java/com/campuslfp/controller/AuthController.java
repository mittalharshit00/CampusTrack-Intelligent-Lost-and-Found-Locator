package com.campuslfp.controller;

import com.campuslfp.dto.response.AuthResponse;
import com.campuslfp.dto.request.LoginRequest;
import com.campuslfp.dto.request.RegisterRequest;
import com.campuslfp.dto.request.UserSyncRequest;
import com.campuslfp.enums.Role;
import com.campuslfp.exception.BadRequestException;
import com.campuslfp.model.User;
import com.campuslfp.repository.UserRepository;
import com.campuslfp.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
// Legacy local auth is disabled in favor of Keycloak.
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.ok(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/sync")
    public ResponseEntity<User> syncUser(@Valid @RequestBody UserSyncRequest request) {
        String normalizedEmail = AuthService.normalizeEmail(request.getEmail());
        if (normalizedEmail == null || normalizedEmail.isBlank() || looksLikePlaceholderIdentity(normalizedEmail)
                || !normalizedEmail.contains("@")) {
            throw new BadRequestException("A valid email is required");
        }

        String safeName = looksLikePlaceholderIdentity(request.getName()) ? null : request.getName();
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseGet(() -> findStaleIdentityUser(normalizedEmail, safeName));

        if (user == null) {
            user = new User();
            user.setEmail(normalizedEmail);
            user.setRole(Role.ROLE_STUDENT);
            user.setCreatedAt(Instant.now());
        }

        boolean isCampusUser = AuthService.isCampusEmail(normalizedEmail);

        if (user.isBlocked()) {
            throw new BadRequestException("You are blocked");
        }

        user.setEmail(normalizedEmail);
        user.setName(AuthService.buildDisplayName(normalizedEmail, safeName));

        user.setRole(resolveRole(request.getRole()));
        user.setVerified(true);
        user.setApproved(user.isApproved() || isCampusUser);
        user.setCreatedAt(user.getCreatedAt() == null ? Instant.now() : user.getCreatedAt());

        User saved = userRepository.save(user);
        return ResponseEntity.ok(saved);
    }

    private User findStaleIdentityUser(String normalizedEmail, String requestName) {
        String fallbackName = (requestName == null || requestName.isBlank()) ? normalizedEmail : requestName;
        for (User existing : userRepository.findAll()) {
            if (existing == null) {
                continue;
            }
            String existingEmail = existing.getEmail();
            String existingName = existing.getName();
            boolean isUuidLikeEmail = looksLikePlaceholderIdentity(existingEmail);
            boolean isUuidLikeName = looksLikePlaceholderIdentity(existingName);
            boolean sameEmail = existingEmail != null && existingEmail.equalsIgnoreCase(normalizedEmail);
            boolean sameName = existingName != null && existingName.equalsIgnoreCase(fallbackName);
            if ((isUuidLikeEmail || isUuidLikeName)
                    && (sameEmail || sameName || existingEmail == null || existingName == null)) {
                return existing;
            }
        }
        return null;
    }

    private Role resolveRole(String rawRole) {
        String normalized = (rawRole == null || rawRole.isBlank()) ? "ROLE_STUDENT" : rawRole.trim();
        normalized = normalized.replace("role_", "").replace("ROLE_", "").toUpperCase();

        if ("ADMIN".equals(normalized)) {
            return Role.ROLE_ADMIN;
        }

        return Role.ROLE_STUDENT;
    }

    private boolean looksLikePlaceholderIdentity(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }

        String trimmed = value.trim();
        return trimmed.matches("^[0-9a-fA-F-]{36}$")
                || trimmed.matches("^[0-9]{8,}$")
                || trimmed.equalsIgnoreCase("anonymous")
                || trimmed.equalsIgnoreCase("unknown user");
    }
}
