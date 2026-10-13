package com.campuslfp.service;

import com.campuslfp.dto.response.AuthResponse;
import com.campuslfp.dto.request.LoginRequest;
import com.campuslfp.dto.request.RegisterRequest;
import com.campuslfp.enums.Role;
import com.campuslfp.exception.BadRequestException;
import com.campuslfp.exception.ConflictException;
import com.campuslfp.exception.ResourceNotFoundException;
import com.campuslfp.mapper.RegistrationMapper;
import com.campuslfp.mapper.UserMapper;
import com.campuslfp.model.User;
import com.campuslfp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

// Legacy local auth service is disabled in favor of Keycloak.
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;
    private final RegistrationMapper registrationMapper;

    private static final String[] CAMPUS_EMAIL_SUFFIXES = {
            "@college.edu",
            "@collage.edu",
            "@college.edu.in",
            "@collage.edu.in",
            ".edu",
            ".edu.in",
            ".ac.in"
    };

    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ConflictException("Email already in use");
        }

        String normalizedEmail = normalizeEmail(request.getEmail());
        boolean verified = isCampusEmail(normalizedEmail);
        boolean approved = verified;

        String rawPassword = request.getPassword();
        if (!isPasswordStrong(rawPassword)) {
            throw new BadRequestException(
                    "Password must include uppercase, lowercase, number and a special character and be at least 6 characters long");
        }

        if (!Boolean.TRUE.equals(request.getTermsAccepted())) {
            throw new BadRequestException("You must accept the terms and policy to register");
        }

        User user = registrationMapper.toEntity(request);
        user.setEmail(normalizeEmail(request.getEmail()));
        user.setName(buildDisplayName(normalizeEmail(request.getEmail()), request.getName()));
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.ROLE_STUDENT);
        user.setVerified(verified);
        user.setApproved(approved);
        user.setCreatedAt(java.time.Instant.now());

        userRepository.save(user);

        AuthResponse response = userMapper.toAuthResponse(user);
        response.setToken(null);
        return response;
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.getEmail());
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (user.isBlocked()) {
            throw new BadRequestException("You are blocked");
        }
        if (user.getRole() == null) {
            user.setRole(Role.ROLE_STUDENT);
            userRepository.save(user);
        }

        boolean isCampusUser = isCampusEmail(normalizedEmail);
        if (!user.isApproved()) {
            if (isCampusUser) {
                user.setVerified(true);
                user.setApproved(true);
                userRepository.save(user);
            } else {
                throw new BadRequestException("Pending admin approval");
            }
        }

        AuthResponse response = userMapper.toAuthResponse(user);
        response.setToken(null);
        return response;
    }

    public static boolean isCampusEmail(String email) {
        String normalized = normalizeEmail(email);
        if (normalized == null || normalized.isBlank()) {
            return false;
        }

        int atIndex = normalized.lastIndexOf('@');
        if (atIndex >= 0 && atIndex < normalized.length() - 1) {
            String domain = normalized.substring(atIndex + 1).toLowerCase();
            if (domain.endsWith(".edu") || domain.endsWith(".edu.in") || domain.endsWith(".ac.in")) {
                return true;
            }
        }

        for (String suffix : CAMPUS_EMAIL_SUFFIXES) {
            if (normalized.endsWith(suffix)) {
                return true;
            }
        }
        return false;
    }

    public static String normalizeEmail(String email) {
        if (email == null) {
            return null;
        }
        return email.trim().toLowerCase();
    }

    public static String buildDisplayName(String email, String fallbackName) {
        if (fallbackName != null && !fallbackName.isBlank() && !looksLikePlaceholderIdentity(fallbackName)) {
            return fallbackName.trim();
        }
        if (email == null || email.isBlank()) {
            return "Campus User";
        }
        int atIndex = email.indexOf('@');
        if (atIndex > 0) {
            return email.substring(0, atIndex);
        }
        return email;
    }

    public static boolean looksLikePlaceholderIdentity(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }

        String trimmed = value.trim();
        return trimmed.matches("^[0-9a-fA-F-]{36}$")
                || trimmed.matches("^[0-9]{8,}$")
                || trimmed.equalsIgnoreCase("anonymous")
                || trimmed.equalsIgnoreCase("unknown user");
    }

    private boolean isPasswordStrong(String pwd) {
        if (pwd == null || pwd.length() < 6) {
            return false;
        }
        boolean hasUpper = pwd.matches(".*[A-Z].*");
        boolean hasLower = pwd.matches(".*[a-z].*");
        boolean hasDigit = pwd.matches(".*\\d.*");
        boolean hasSpecial = pwd.matches(".*[!@#$%^&*()_+\\-=\\[\\]{};':\"\\\\|,.<>/?].*");
        return hasUpper && hasLower && hasDigit && hasSpecial;
    }
}
