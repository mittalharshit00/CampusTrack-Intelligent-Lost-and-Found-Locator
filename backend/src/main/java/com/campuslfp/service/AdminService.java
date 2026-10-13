package com.campuslfp.service;

import com.campuslfp.enums.Role;
import com.campuslfp.exception.ResourceNotFoundException;
import com.campuslfp.model.Flag;
import com.campuslfp.model.Item;
import com.campuslfp.model.User;
import com.campuslfp.repository.FlagRepository;
import com.campuslfp.repository.ItemRepository;
import com.campuslfp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminService {

    private static final Comparator<User> USER_SORT = Comparator
            .comparing(User::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()))
            .reversed();

    private final ItemRepository itemRepository;
    private final FlagRepository flagRepository;
    private final UserRepository userRepository;

    public List<Item> getAllItems() {
        return itemRepository.findAll();
    }

    public void deleteItem(Long id) {
        if (!itemRepository.existsById(id)) {
            throw new ResourceNotFoundException("Item not found");
        }
        itemRepository.deleteById(id);
    }

    public List<Flag> getAllFlags() {
        return flagRepository.findAll();
    }

    public List<User> getPendingUsers() {
        ensureSystemAdminExists();
        List<User> pendingUsers = new java.util.ArrayList<>(userRepository.findPending());

        if (pendingUsers.isEmpty()) {
            pendingUsers.addAll(userRepository.findByApprovedFalseAndIgnoredFalse());
        }
        if (pendingUsers.isEmpty()) {
            pendingUsers.addAll(userRepository.findByApprovedFalse());
        }

        return pendingUsers.stream()
                .filter(this::isUsableUser)
                .filter(user -> !user.isBlocked())
                .filter(user -> !Boolean.TRUE.equals(user.getIgnored()))
                .sorted(USER_SORT)
                .toList();
    }

    public List<User> getIgnoredUsers() {
        ensureSystemAdminExists();
        return userRepository.findByApprovedFalseAndIgnoredTrue().stream()
                .filter(this::isUsableUser)
                .filter(user -> !user.isBlocked())
                .sorted(USER_SORT)
                .toList();
    }

    public void approveUser(Long id) {
        User user = findUser(id);
        user.setApproved(true);
        userRepository.save(user);
    }

    public void ignoreUser(Long id) {
        User user = findUser(id);
        user.setIgnored(true);
        userRepository.save(user);
    }

    public List<User> getAllUsers() {
        ensureSystemAdminExists();
        return userRepository.findAll().stream()
                .filter(this::isUsableUser)
                .sorted(USER_SORT)
                .toList();
    }

    public void blockUser(Long id) {
        User user = findUser(id);
        user.setBlocked(true);
        userRepository.save(user);
    }

    public void unblockUser(Long id) {
        User user = findUser(id);
        user.setBlocked(false);
        userRepository.save(user);
    }

    private void ensureSystemAdminExists() {
        User admin = userRepository.findByEmail("admin@college.edu").orElse(null);
        if (admin == null) {
            admin = User.builder()
                    .name("System Admin")
                    .email("admin@college.edu")
                    .password("")
                    .role(Role.ROLE_ADMIN)
                    .verified(true)
                    .approved(true)
                    .ignored(false)
                    .blocked(false)
                    .department("Administration")
                    .contactNo("+0000000000")
                    .termsAccepted(true)
                    .createdAt(Instant.now())
                    .build();
            userRepository.save(admin);
            return;
        }

        boolean needsUpdate = false;
        if (admin.getRole() == null || admin.getRole() != Role.ROLE_ADMIN) {
            admin.setRole(Role.ROLE_ADMIN);
            needsUpdate = true;
        }
        if (admin.getName() == null || admin.getName().isBlank()) {
            admin.setName("System Admin");
            needsUpdate = true;
        }
        if (!admin.isVerified()) {
            admin.setVerified(true);
            needsUpdate = true;
        }
        if (!admin.isApproved()) {
            admin.setApproved(true);
            needsUpdate = true;
        }
        if (Boolean.TRUE.equals(admin.getIgnored())) {
            admin.setIgnored(false);
            needsUpdate = true;
        }
        if (admin.isBlocked()) {
            admin.setBlocked(false);
            needsUpdate = true;
        }
        if (admin.getCreatedAt() == null) {
            admin.setCreatedAt(Instant.now());
            needsUpdate = true;
        }

        if (needsUpdate) {
            userRepository.save(admin);
        }
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private boolean isUsableUser(User user) {
        if (user == null) {
            return false;
        }

        String email = user.getEmail();
        String name = user.getName();
        if (email != null) {
            email = email.trim();
        }
        if (name != null) {
            name = name.trim();
        }

        if ((email == null || email.isBlank()) && (name == null || name.isBlank())) {
            return false;
        }

        return true;
    }
}
