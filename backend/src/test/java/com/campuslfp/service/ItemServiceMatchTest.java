package com.campuslfp.service;

import com.campuslfp.dto.request.ItemCreateRequest;
import com.campuslfp.dto.request.ItemUpdateRequest;
import com.campuslfp.dto.response.ItemDto;
import com.campuslfp.dto.response.ItemMatchGroup;
import com.campuslfp.enums.ItemStatus;
import com.campuslfp.enums.ItemType;
import com.campuslfp.enums.Role;
import com.campuslfp.mapper.ItemMapper;
import com.campuslfp.model.Item;
import com.campuslfp.model.User;
import com.campuslfp.repository.ItemRepository;
import com.campuslfp.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ItemServiceMatchTest {

    @Mock
    private ItemRepository itemRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ItemMapper itemMapper;

    @InjectMocks
    private ItemService itemService;

    @Test
    void shouldMarkLostAndFoundItemsAsMatched() {
        User owner = new User();
        owner.setId(1L);
        owner.setEmail("owner@college.edu");

        Item lostItem = new Item();
        lostItem.setId(10L);
        lostItem.setType(ItemType.LOST);
        lostItem.setStatus(ItemStatus.OPEN);
        lostItem.setMatched(false);
        lostItem.setPostedBy(owner);
        lostItem.setDateReported(Instant.now());

        Item foundItem = new Item();
        foundItem.setId(11L);
        foundItem.setType(ItemType.FOUND);
        foundItem.setStatus(ItemStatus.OPEN);
        foundItem.setMatched(false);
        foundItem.setPostedBy(owner);
        foundItem.setDateReported(Instant.now());

        when(itemRepository.findById(10L)).thenReturn(Optional.of(lostItem));
        when(itemRepository.findById(11L)).thenReturn(Optional.of(foundItem));
        when(userRepository.findByEmail("owner@college.edu")).thenReturn(Optional.of(owner));
        when(itemRepository.save(lostItem)).thenReturn(lostItem);
        when(itemRepository.save(foundItem)).thenReturn(foundItem);

        Item updated = itemService.markItemsAsMatched(10L, 11L, "owner@college.edu");

        assertEquals(ItemStatus.MATCHED, updated.getStatus());
        assertTrue(updated.getMatched());
        assertEquals(ItemStatus.MATCHED, foundItem.getStatus());
        assertTrue(foundItem.getMatched());
    }

    @Test
    void shouldCreateMissingUserWhenKeycloakUserReportsItem() {
        ItemCreateRequest request = new ItemCreateRequest();
        request.setTitle("Blue notebook");
        request.setDescription("Lost blue notebook");
        request.setType(ItemType.LOST);
        request.setCategory("Stationery");
        request.setTags("blue, notebook");
        request.setLocation("Library");
        request.setColor("Blue");

        MultipartFile image = org.mockito.Mockito.mock(MultipartFile.class);
        when(image.isEmpty()).thenReturn(false);
        when(image.getContentType()).thenReturn("image/jpeg");
        when(image.getSize()).thenReturn(1024L);
        try {
            doReturn(new byte[] { 1, 2, 3, 4 }).when(image).getBytes();
        } catch (Exception ignored) {
            // no-op: this is a mocked response for the image bytes used in the test
        }

        ItemDto dto = new ItemDto();
        dto.setTitle(request.getTitle());
        dto.setDescription(request.getDescription());
        dto.setType(request.getType());
        dto.setCategory(request.getCategory());
        dto.setTags(request.getTags());
        dto.setLocation(request.getLocation());
        dto.setColor(request.getColor());

        Item savedItem = new Item();
        savedItem.setId(99L);
        savedItem.setTitle(request.getTitle());
        savedItem.setLocation(request.getLocation());

        when(userRepository.findByEmail("student@campus.edu")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(7L);
            user.setRole(Role.ROLE_STUDENT);
            return user;
        });
        when(itemMapper.toDto(request)).thenReturn(dto);
        when(itemMapper.toEntity(dto)).thenReturn(savedItem);
        when(itemRepository.save(savedItem)).thenReturn(savedItem);

        Item created = itemService.createItem(request, image, "student@campus.edu");

        assertNotNull(created);
        assertEquals("Blue notebook", created.getTitle());
    }

    @Test
    void shouldDefaultNewItemsToOpenStatusAndReportedTimestamp() {
        ItemCreateRequest request = new ItemCreateRequest();
        request.setTitle("Silver keychain");
        request.setDescription("Lost silver keychain");
        request.setType(ItemType.LOST);
        request.setCategory("Accessories");
        request.setTags("silver, keychain");
        request.setLocation("Engineering Block");
        request.setColor("Silver");

        MultipartFile image = org.mockito.Mockito.mock(MultipartFile.class);
        when(image.isEmpty()).thenReturn(false);
        when(image.getContentType()).thenReturn("image/jpeg");
        when(image.getSize()).thenReturn(512L);
        try {
            doReturn(new byte[] { 1, 2, 3 }).when(image).getBytes();
        } catch (Exception ignored) {
            // no-op for the mocked image bytes used in the test
        }

        ItemDto dto = new ItemDto();
        dto.setTitle(request.getTitle());
        dto.setDescription(request.getDescription());
        dto.setType(request.getType());
        dto.setCategory(request.getCategory());
        dto.setTags(request.getTags());
        dto.setLocation(request.getLocation());
        dto.setColor(request.getColor());

        Item savedItem = new Item();
        savedItem.setTitle(request.getTitle());
        savedItem.setLocation(request.getLocation());
        savedItem.setType(request.getType());
        savedItem.setCategory(request.getCategory());
        savedItem.setTags(request.getTags());
        savedItem.setColor(request.getColor());

        when(userRepository.findByEmail("student@campus.edu")).thenReturn(Optional.of(new User()));
        when(itemMapper.toDto(request)).thenReturn(dto);
        when(itemMapper.toEntity(dto)).thenReturn(savedItem);
        when(itemRepository.save(savedItem)).thenReturn(savedItem);

        Item created = itemService.createItem(request, image, "student@campus.edu");

        assertEquals(ItemStatus.OPEN, created.getStatus());
        assertNotNull(created.getDateReported());
    }

    @Test
    void shouldPreserveExistingImageWhenAdminUpdatesItemStatus() {
        Item item = new Item();
        item.setId(42L);
        item.setTitle("Lost wallet");
        item.setDescription("Brown leather wallet");
        item.setType(ItemType.LOST);
        item.setStatus(ItemStatus.OPEN);
        item.setMatched(false);
        item.setFlagged(false);
        item.setImageUrl("data:image/png;base64,existing-image");

        ItemUpdateRequest request = new ItemUpdateRequest();
        request.setTitle("Lost wallet");
        request.setDescription("Brown leather wallet");
        request.setType(ItemType.LOST);
        request.setCategory("Accessories");
        request.setTags("wallet,brown");
        request.setLocation("Library");
        request.setColor("Brown");
        request.setStatus(ItemStatus.MATCHED);
        request.setMatched(true);
        request.setFlagged(false);

        ItemDto dto = new ItemDto();
        dto.setTitle(request.getTitle());
        dto.setDescription(request.getDescription());
        dto.setType(request.getType());
        dto.setCategory(request.getCategory());
        dto.setTags(request.getTags());
        dto.setLocation(request.getLocation());
        dto.setColor(request.getColor());
        dto.setStatus(request.getStatus());
        dto.setMatched(request.getMatched());
        dto.setFlagged(request.getFlagged());

        when(itemRepository.findById(42L)).thenReturn(Optional.of(item));
        when(itemMapper.toDto(request)).thenReturn(dto);
        doAnswer(invocation -> {
            Item target = invocation.getArgument(0);
            ItemDto source = invocation.getArgument(1);
            target.setTitle(source.getTitle());
            target.setDescription(source.getDescription());
            target.setType(source.getType());
            target.setCategory(source.getCategory());
            target.setTags(source.getTags());
            target.setLocation(source.getLocation());
            target.setColor(source.getColor());
            target.setStatus(source.getStatus());
            target.setMatched(source.getMatched());
            target.setFlagged(source.getFlagged());
            target.setImageUrl(source.getImageUrl());
            return null;
        }).when(itemMapper).updateAdminFields(any(Item.class), any(ItemDto.class));
        when(itemRepository.save(item)).thenReturn(item);

        Item updated = itemService.updateItem(42L, request,
                org.springframework.security.authentication.UsernamePasswordAuthenticationToken.authenticated(
                        "admin@college.edu", "pw", java.util.List.of(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_ADMIN"))));

        assertEquals("data:image/png;base64,existing-image", updated.getImageUrl());
    }

    @Test
    void shouldKeepFlaggedItemsFlaggedWhenAdminChangesStatus() {
        Item item = new Item();
        item.setId(99L);
        item.setTitle("Lost backpack");
        item.setDescription("Black backpack");
        item.setType(ItemType.LOST);
        item.setCategory("Accessories");
        item.setTags("black, backpack");
        item.setLocation("Library");
        item.setColor("Black");
        item.setStatus(ItemStatus.OPEN);
        item.setMatched(false);
        item.setFlagged(true);
        item.setImageUrl("data:image/png;base64,existing-image");

        ItemUpdateRequest request = new ItemUpdateRequest();
        request.setTitle("Lost backpack");
        request.setDescription("Black backpack");
        request.setType(ItemType.LOST);
        request.setCategory("Accessories");
        request.setTags("black, backpack");
        request.setLocation("Library");
        request.setColor("Black");
        request.setStatus(ItemStatus.MATCHED);
        request.setMatched(true);
        request.setFlagged(false);

        ItemDto dto = new ItemDto();
        dto.setTitle(request.getTitle());
        dto.setDescription(request.getDescription());
        dto.setType(request.getType());
        dto.setCategory(request.getCategory());
        dto.setTags(request.getTags());
        dto.setLocation(request.getLocation());
        dto.setColor(request.getColor());
        dto.setStatus(request.getStatus());
        dto.setMatched(request.getMatched());
        dto.setFlagged(request.getFlagged());
        dto.setImageUrl("data:image/png;base64,existing-image");

        when(itemRepository.findById(99L)).thenReturn(Optional.of(item));
        when(itemMapper.toDto(request)).thenReturn(dto);
        doAnswer(invocation -> {
            Item target = invocation.getArgument(0);
            ItemDto source = invocation.getArgument(1);
            target.setTitle(source.getTitle());
            target.setDescription(source.getDescription());
            target.setType(source.getType());
            target.setCategory(source.getCategory());
            target.setTags(source.getTags());
            target.setLocation(source.getLocation());
            target.setColor(source.getColor());
            target.setStatus(source.getStatus());
            target.setMatched(source.getMatched());
            target.setFlagged(source.getFlagged());
            target.setImageUrl(source.getImageUrl());
            return null;
        }).when(itemMapper).updateAdminFields(any(Item.class), any(ItemDto.class));
        when(itemRepository.save(item)).thenReturn(item);

        Item updated = itemService.updateItem(99L, request,
                org.springframework.security.authentication.UsernamePasswordAuthenticationToken.authenticated(
                        "admin@college.edu", "pw", java.util.List.of(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_ADMIN"))));

        assertEquals(ItemStatus.MATCHED, updated.getStatus());
        assertTrue(updated.getFlagged());
    }

    @Test
    void shouldFindPossibleMatchesAcrossAllActiveItems() {
        User ownerA = new User();
        ownerA.setId(1L);
        ownerA.setEmail("ownerA@campus.edu");

        User ownerB = new User();
        ownerB.setId(2L);
        ownerB.setEmail("ownerB@campus.edu");

        Item lostItem = new Item();
        lostItem.setId(10L);
        lostItem.setTitle("Black wallet");
        lostItem.setType(ItemType.LOST);
        lostItem.setCategory("Accessories");
        lostItem.setTags("black, wallet, leather");
        lostItem.setLocation("Library");
        lostItem.setColor("Black");
        lostItem.setStatus(ItemStatus.OPEN);
        lostItem.setMatched(false);
        lostItem.setPostedBy(ownerA);

        Item foundItem = new Item();
        foundItem.setId(11L);
        foundItem.setTitle("Found leather wallet");
        foundItem.setType(ItemType.FOUND);
        foundItem.setCategory("Accessories");
        foundItem.setTags("wallet, leather, black");
        foundItem.setLocation("Library");
        foundItem.setColor("Black");
        foundItem.setStatus(ItemStatus.OPEN);
        foundItem.setMatched(false);
        foundItem.setPostedBy(ownerB);

        Item unrelatedItem = new Item();
        unrelatedItem.setId(12L);
        unrelatedItem.setTitle("Blue bottle");
        unrelatedItem.setType(ItemType.FOUND);
        unrelatedItem.setCategory("Kitchen");
        unrelatedItem.setTags("bottle");
        unrelatedItem.setLocation("Cafeteria");
        unrelatedItem.setColor("Blue");
        unrelatedItem.setStatus(ItemStatus.OPEN);
        unrelatedItem.setMatched(false);
        unrelatedItem.setPostedBy(ownerB);

        when(itemRepository.findAll()).thenReturn(java.util.List.of(lostItem, foundItem, unrelatedItem));

        java.util.List<ItemMatchGroup> matches = itemService.findAllPossibleMatches();

        assertEquals(2, matches.size());
        assertTrue(matches.stream().anyMatch(group -> group.getItemId().equals(10L)
                && group.getMatches().stream().anyMatch(candidate -> candidate.getTargetItemId().equals(11L))));
        assertTrue(matches.stream().anyMatch(group -> group.getItemId().equals(11L)
                && group.getMatches().stream().anyMatch(candidate -> candidate.getTargetItemId().equals(10L))));
    }
}
