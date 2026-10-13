package com.campuslfp.service;

import com.campuslfp.dto.request.ItemCreateRequest;
import com.campuslfp.dto.request.ItemUpdateRequest;
import com.campuslfp.dto.response.ItemDto;
import com.campuslfp.dto.response.ItemMatchCandidate;
import com.campuslfp.dto.response.ItemMatchGroup;
import com.campuslfp.enums.ItemStatus;
import com.campuslfp.enums.ItemType;
import com.campuslfp.enums.Role;
import com.campuslfp.exception.BadRequestException;
import com.campuslfp.exception.ResourceNotFoundException;
import com.campuslfp.mapper.ItemMapper;
import com.campuslfp.model.Item;
import com.campuslfp.model.User;
import com.campuslfp.repository.ItemRepository;
import com.campuslfp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ItemService {
    private final ItemRepository itemRepository;
    private final UserRepository userRepository;
    private final ItemMapper itemMapper;

    public Item createItem(ItemCreateRequest request, MultipartFile image, String userEmail) {
        validateImage(image);

        String normalizedEmail = normalizeEmail(userEmail);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseGet(() -> {
                    User newUser = new User();
                    newUser.setEmail(normalizedEmail);
                    newUser.setName(buildDisplayName(normalizedEmail, null));
                    newUser.setRole(Role.ROLE_STUDENT);
                    newUser.setVerified(isCampusEmail(normalizedEmail));
                    newUser.setApproved(isCampusEmail(normalizedEmail));
                    newUser.setIgnored(false);
                    newUser.setBlocked(false);
                    newUser.setTermsAccepted(true);
                    newUser.setCreatedAt(Instant.now());
                    return userRepository.save(newUser);
                });

        ItemDto dto = itemMapper.toDto(request);
        dto.setImageUrl(toDataUri(image));

        Item item = itemMapper.toEntity(dto);
        item.setPostedBy(user);
        item.setStatus(item.getStatus() == null ? ItemStatus.OPEN : item.getStatus());
        item.setDateReported(item.getDateReported() == null ? Instant.now() : item.getDateReported());
        item.setMatched(Boolean.FALSE);
        item.setFlagged(Boolean.FALSE);
        return itemRepository.save(item);
    }

    public List<Item> getItems(Optional<ItemType> type, Optional<String> category, Optional<String> location) {
        List<Item> items = itemRepository.findAll();
        return items.stream()
                .filter(item -> type.map(selectedType -> item.getType() == selectedType).orElse(true))
                .filter(item -> category.map(selectedCategory -> selectedCategory.equalsIgnoreCase(item.getCategory()))
                        .orElse(true))
                .filter(item -> location.map(selectedLocation -> selectedLocation.equalsIgnoreCase(item.getLocation()))
                        .orElse(true))
                .collect(Collectors.toList());
    }

    public Item getItemById(Long id) {
        return itemRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Item not found"));
    }

    public Item updateItem(Long id, ItemUpdateRequest request, Authentication authentication) {
        Item item = getItemById(id);
        boolean isAdmin = hasRole(authentication, "ROLE_ADMIN");

        if (!isAdmin && !Objects.equals(item.getPostedBy().getEmail(), authentication.getName())) {
            throw new BadRequestException("Unauthorized");
        }

        ItemDto dto = itemMapper.toDto(request);
        if (dto.getImageUrl() == null || dto.getImageUrl().isBlank()) {
            dto.setImageUrl(item.getImageUrl());
        }
        if (dto.getFlagged() == null) {
            dto.setFlagged(item.getFlagged());
        }

        boolean statusTransition = request.getStatus() != null
                && !Objects.equals(request.getStatus(), item.getStatus());
        if (isAdmin && statusTransition) {
            dto.setFlagged(item.getFlagged());
        }

        if (isAdmin) {
            itemMapper.updateAdminFields(item, dto);
            return itemRepository.save(item);
        }

        itemMapper.updateUserFields(item, dto);
        return itemRepository.save(item);
    }

    public Item flagItem(Long id, Authentication authentication) {
        Item item = getItemById(id);
        item.setFlagged(true);
        return itemRepository.save(item);
    }

    public Item unflagItem(Long id, Authentication authentication) {
        if (authentication == null) {
            throw new BadRequestException("Authentication required");
        }
        if (!hasRole(authentication, "ROLE_ADMIN")) {
            throw new BadRequestException("Admin only");
        }
        Item item = getItemById(id);
        item.setFlagged(false);
        return itemRepository.save(item);
    }

    public List<Item> getFlaggedItems(Authentication authentication) {
        if (authentication == null || !hasRole(authentication, "ROLE_ADMIN")) {
            throw new BadRequestException("Admin only");
        }
        return itemRepository.findByFlaggedTrue();
    }

    public void deleteItem(Long id, Authentication authentication) {
        Item item = getItemById(id);
        if (!hasRole(authentication, "ROLE_ADMIN")
                && !Objects.equals(item.getPostedBy().getEmail(), authentication.getName())) {
            throw new BadRequestException("Unauthorized");
        }
        itemRepository.delete(item);
    }

    public List<Item> findMatches(Long itemId) {
        Item item = getItemById(itemId);
        ItemType oppositeType = item.getType() == ItemType.LOST ? ItemType.FOUND : ItemType.LOST;
        List<Item> candidateItems = itemRepository.findByType(oppositeType);

        java.util.function.Function<String, Set<String>> normalizeTags = value -> {
            if (value == null || value.isBlank()) {
                return Collections.emptySet();
            }
            return Arrays.stream(value.split("[,;]"))
                    .map(String::trim)
                    .map(String::toLowerCase)
                    .filter(tag -> !tag.isEmpty())
                    .collect(Collectors.toSet());
        };

        Set<String> itemTags = normalizeTags.apply(item.getTags());
        List<Item> matchedItems = new ArrayList<>();
        Map<Long, Integer> matchScores = new HashMap<>();

        for (Item candidate : candidateItems) {
            if (candidate.getId().equals(item.getId())) {
                continue;
            }
            if (Boolean.TRUE.equals(candidate.getMatched())) {
                continue;
            }
            if (candidate.getStatus() != null && candidate.getStatus() != ItemStatus.OPEN) {
                continue;
            }
            if (item.getPostedBy() != null && candidate.getPostedBy() != null &&
                    Objects.equals(item.getPostedBy().getId(), candidate.getPostedBy().getId())) {
                continue;
            }

            int score = 0;

            if (item.getCategory() != null && candidate.getCategory() != null &&
                    item.getCategory().equalsIgnoreCase(candidate.getCategory())) {
                score += 2;
            }

            if (item.getLocation() != null && candidate.getLocation() != null &&
                    item.getLocation().equalsIgnoreCase(candidate.getLocation())) {
                score += 1;
            }

            Set<String> candidateTags = normalizeTags.apply(candidate.getTags());
            Set<String> tagIntersection = new HashSet<>(candidateTags);
            tagIntersection.retainAll(itemTags);
            score += tagIntersection.size();

            if (score > 0) {
                matchedItems.add(candidate);
                matchScores.put(candidate.getId(), score);
            }
        }

        matchedItems.sort((left, right) -> {
            int leftScore = matchScores.getOrDefault(left.getId(), 0);
            int rightScore = matchScores.getOrDefault(right.getId(), 0);
            if (rightScore != leftScore) {
                return Integer.compare(rightScore, leftScore);
            }
            Instant leftReported = left.getDateReported() == null ? Instant.EPOCH : left.getDateReported();
            Instant rightReported = right.getDateReported() == null ? Instant.EPOCH : right.getDateReported();
            return rightReported.compareTo(leftReported);
        });

        return matchedItems;
    }

    public List<ItemMatchGroup> findAllPossibleMatches() {
        List<Item> activeItems = itemRepository.findAll().stream()
                .filter(item -> item.getStatus() == null || item.getStatus() == ItemStatus.OPEN)
                .filter(item -> !Boolean.TRUE.equals(item.getMatched()))
                .sorted(Comparator.comparing(Item::getDateReported, Comparator.nullsLast(Instant::compareTo))
                        .reversed())
                .collect(Collectors.toList());

        List<ItemMatchGroup> groups = new ArrayList<>();
        for (Item sourceItem : activeItems) {
            List<ItemMatchCandidate> matches = activeItems.stream()
                    .filter(candidate -> !Objects.equals(candidate.getId(), sourceItem.getId()))
                    .filter(candidate -> candidate.getType() != sourceItem.getType())
                    .filter(candidate -> candidate.getStatus() == null || candidate.getStatus() == ItemStatus.OPEN)
                    .filter(candidate -> !Boolean.TRUE.equals(candidate.getMatched()))
                    .filter(candidate -> !sameOwner(sourceItem, candidate))
                    .map(candidate -> scoreCandidate(sourceItem, candidate))
                    .filter(Objects::nonNull)
                    .filter(candidate -> candidate.getScore() >= 30)
                    .sorted(Comparator.comparing(ItemMatchCandidate::getScore, Comparator.reverseOrder())
                            .thenComparing(ItemMatchCandidate::getTargetItemId))
                    .limit(10)
                    .collect(Collectors.toList());

            if (!matches.isEmpty()) {
                groups.add(
                        new ItemMatchGroup(sourceItem.getId(), sourceItem.getTitle(), sourceItem.getType(), matches));
            }
        }

        return groups.stream()
                .sorted(Comparator.comparing(ItemMatchGroup::getItemId))
                .collect(Collectors.toList());
    }

    public Item markItemsAsMatched(Long itemId, Long matchedItemId, String userEmail) {
        return markItemsAsMatched(itemId, matchedItemId, new UsernamePasswordAuthenticationToken(userEmail, null));
    }

    public Item markItemsAsMatched(Long itemId, Long matchedItemId, Authentication authentication) {
        if (authentication == null) {
            throw new BadRequestException("Authentication required");
        }

        Item primaryItem = getItemById(itemId);
        Item matchedItem = getItemById(matchedItemId);

        User currentUser = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        boolean userOwnsPrimaryItem = Objects.equals(primaryItem.getPostedBy().getId(), currentUser.getId());
        boolean userOwnsMatchedItem = Objects.equals(matchedItem.getPostedBy().getId(), currentUser.getId());
        if (!userOwnsPrimaryItem && !userOwnsMatchedItem) {
            throw new BadRequestException("Only the item owner can mark items as matched");
        }
        if (primaryItem.getType() == matchedItem.getType()) {
            throw new BadRequestException("A lost item can only be matched with a found item, and vice versa");
        }
        if (Boolean.TRUE.equals(primaryItem.getMatched()) || Boolean.TRUE.equals(matchedItem.getMatched())) {
            throw new BadRequestException("One or both items are already marked as matched");
        }
        if ((primaryItem.getStatus() == ItemStatus.CLOSED) || (matchedItem.getStatus() == ItemStatus.CLOSED)) {
            throw new BadRequestException("Closed items cannot be matched");
        }

        primaryItem.setMatched(true);
        primaryItem.setStatus(ItemStatus.MATCHED);

        matchedItem.setMatched(true);
        matchedItem.setStatus(ItemStatus.MATCHED);

        itemRepository.save(primaryItem);
        itemRepository.save(matchedItem);

        return primaryItem;
    }

    private boolean sameOwner(Item left, Item right) {
        return left.getPostedBy() != null
                && right.getPostedBy() != null
                && Objects.equals(left.getPostedBy().getId(), right.getPostedBy().getId());
    }

    private ItemMatchCandidate scoreCandidate(Item sourceItem, Item candidate) {
        int score = 0;
        List<String> reasons = new ArrayList<>();

        if (hasSameValue(sourceItem.getCategory(), candidate.getCategory())) {
            score += 30;
            reasons.add("same category");
        }

        if (hasSameValue(sourceItem.getLocation(), candidate.getLocation())) {
            score += 25;
            reasons.add("same location");
        }

        if (hasSameValue(sourceItem.getColor(), candidate.getColor())) {
            score += 10;
            reasons.add("same color");
        }

        Set<String> sourceTags = normalizeTags(sourceItem.getTags());
        Set<String> candidateTags = normalizeTags(candidate.getTags());
        Set<String> tagOverlap = new HashSet<>(sourceTags);
        tagOverlap.retainAll(candidateTags);
        if (!tagOverlap.isEmpty()) {
            score += tagOverlap.size() * 12;
            reasons.add("tag overlap");
        }

        Set<String> sourceWords = wordTokens(sourceItem.getTitle());
        Set<String> candidateWords = wordTokens(candidate.getTitle());
        Set<String> titleOverlap = new HashSet<>(sourceWords);
        titleOverlap.retainAll(candidateWords);
        if (!titleOverlap.isEmpty()) {
            score += titleOverlap.size() * 8;
            reasons.add("title similarity");
        }

        if (sourceItem.getDateReported() != null && candidate.getDateReported() != null) {
            long daysBetween = Math
                    .abs(Duration.between(sourceItem.getDateReported(), candidate.getDateReported()).toDays());
            if (daysBetween <= 7) {
                score += 10;
                reasons.add("reported within 7 days");
            }
        }

        if (score <= 0) {
            return null;
        }

        return new ItemMatchCandidate(
                candidate.getId(),
                candidate.getTitle(),
                candidate.getType(),
                score,
                reasons);
    }

    private boolean hasSameValue(String firstValue, String secondValue) {
        return firstValue != null && secondValue != null && firstValue.equalsIgnoreCase(secondValue);
    }

    private Set<String> normalizeTags(String value) {
        if (value == null || value.isBlank()) {
            return Collections.emptySet();
        }

        return Arrays.stream(value.split("[,;]"))
                .map(String::trim)
                .map(String::toLowerCase)
                .filter(tag -> !tag.isEmpty())
                .collect(Collectors.toSet());
    }

    private Set<String> wordTokens(String text) {
        if (text == null || text.isBlank()) {
            return Collections.emptySet();
        }

        return Arrays.stream(text.toLowerCase().split("[^a-z0-9]+"))
                .map(String::trim)
                .filter(token -> !token.isEmpty())
                .collect(Collectors.toSet());
    }

    private String normalizeEmail(String email) {
        if (email == null) {
            return null;
        }
        return email.trim().toLowerCase();
    }

    private boolean isCampusEmail(String email) {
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

        return normalized.endsWith("@college.edu")
                || normalized.endsWith("@collage.edu")
                || normalized.endsWith("@college.edu.in")
                || normalized.endsWith("@collage.edu.in");
    }

    private String buildDisplayName(String email, String fallbackName) {
        if (fallbackName != null && !fallbackName.isBlank()) {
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

    private boolean hasRole(Authentication authentication, String role) {
        if (authentication == null) {
            return false;
        }
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals(role));
    }

    private void validateImage(MultipartFile image) {
        if (image == null || image.isEmpty()) {
            throw new BadRequestException("Image is required");
        }

        String contentType = image.getContentType();
        if (contentType == null
                || !("image/jpeg".equalsIgnoreCase(contentType) || "image/jpg".equalsIgnoreCase(contentType))) {
            throw new BadRequestException("Invalid image type. Only JPG/JPEG allowed.");
        }

        long maxSize = 5L * 1024L * 1024L;
        if (image.getSize() > maxSize) {
            throw new BadRequestException("Image size exceeds 5MB limit.");
        }
    }

    private String toDataUri(MultipartFile image) {
        try {
            byte[] bytes = image.getBytes();
            String contentType = image.getContentType();
            String base64 = Base64.getEncoder().encodeToString(bytes);
            return "data:" + contentType + ";base64," + base64;
        } catch (Exception exc) {
            throw new BadRequestException("Failed to process image");
        }
    }
}
