package com.campuslfp.service;

import com.campuslfp.exception.BadRequestException;
import com.campuslfp.model.Item;
import com.campuslfp.model.User;
import com.campuslfp.repository.ConversationRepository;
import com.campuslfp.repository.ItemRepository;
import com.campuslfp.repository.MessageRepository;
import com.campuslfp.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChatServiceTest {

    @Mock
    private ConversationRepository conversationRepository;

    @Mock
    private MessageRepository messageRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ItemRepository itemRepository;

    @Mock
    private ItemService itemService;

    @InjectMocks
    private ChatService chatService;

    @Test
    void shouldRejectStartingConversationWithTheSameUser() {
        User currentUser = new User();
        currentUser.setId(1L);
        currentUser.setEmail("alice@college.edu");

        Item item = new Item();
        item.setId(42L);

        when(userRepository.findByEmail("alice@college.edu")).thenReturn(Optional.of(currentUser));
        when(itemRepository.findById(42L)).thenReturn(Optional.of(item));

        assertThrows(BadRequestException.class,
                () -> chatService.startConversation(42L, "alice@college.edu", "alice@college.edu"));
    }

    @Test
    void shouldRejectStartingConversationWhenUsersAreNotMutualMatches() {
        User currentUser = new User();
        currentUser.setId(1L);
        currentUser.setEmail("alice@college.edu");

        User otherUser = new User();
        otherUser.setId(2L);
        otherUser.setEmail("bob@college.edu");

        Item currentItem = new Item();
        currentItem.setId(10L);
        currentItem.setPostedBy(currentUser);

        Item otherItem = new Item();
        otherItem.setId(20L);
        otherItem.setPostedBy(otherUser);

        when(userRepository.findByEmail("alice@college.edu")).thenReturn(Optional.of(currentUser));
        when(userRepository.findByEmail("bob@college.edu")).thenReturn(Optional.of(otherUser));
        when(itemRepository.findById(10L)).thenReturn(Optional.of(currentItem));
        when(itemService.findMatches(10L)).thenReturn(java.util.List.of());

        assertThrows(BadRequestException.class,
                () -> chatService.startConversation(10L, "bob@college.edu", "alice@college.edu"));
    }
}
