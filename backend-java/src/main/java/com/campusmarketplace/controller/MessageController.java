package com.campusmarketplace.controller;

import com.campusmarketplace.dto.MessageDto;
import com.campusmarketplace.dto.UserDto;
import com.campusmarketplace.entity.Message;
import com.campusmarketplace.entity.User;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.repository.MessageRepository;
import com.campusmarketplace.repository.UserRepository;
import com.campusmarketplace.repository.ListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/messages")
@CrossOrigin(origins = "*")
public class MessageController {

    @Autowired
    private MessageRepository messageRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ListingRepository listingRepository;
    @Autowired
    private com.campusmarketplace.service.StatsPublisher statsPublisher;
    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @PostMapping
    public ResponseEntity<MessageDto> sendMessage(@RequestBody Map<String, String> request) {
        try {
            String receiverId = request.get("receiverId");
            String content = request.get("content");
            String listingId = request.get("listingId");
            String senderId = request.get("senderId");

            if (receiverId == null || content == null || senderId == null) {
                return ResponseEntity.badRequest().build();
            }

            Optional<User> senderOpt = userRepository.findById(senderId);
            Optional<User> receiverOpt = userRepository.findById(receiverId);
            
            if (senderOpt.isEmpty() || receiverOpt.isEmpty()) {
                return ResponseEntity.badRequest().build();
            }

            User sender = senderOpt.get();
            User receiver = receiverOpt.get();
            
            Message message = new Message();
            message.setContent(content);
            message.setSender(sender);
            message.setReceiver(receiver);
            message.setIsRead(false);
            message.setCreatedAt(LocalDateTime.now());
            
            if (listingId != null) {
                Optional<Listing> listingOpt = listingRepository.findById(listingId);
                if (listingOpt.isPresent()) {
                    message.setListing(listingOpt.get());
                }
            }

            Message savedMessage = messageRepository.save(message);
            
            // Convert to DTO
            MessageDto dto = convertToDto(savedMessage);
            
            // Send WebSocket notification to receiver for real-time delivery
            // This ensures receivers get instant notifications even when messages are sent via REST API
            try {
                System.out.println("Sending WebSocket notification to receiver: " + receiverId);
                messagingTemplate.convertAndSendToUser(
                    receiverId,
                    "/queue/messages",
                    dto
                );
                System.out.println("WebSocket notification sent successfully");
            } catch (Exception e) {
                System.out.println("Failed to send WebSocket notification (non-critical): " + e.getMessage());
                // Don't fail the REST request if WebSocket fails - message is already saved
            }
            
            // publish a stats update for "messages today"
            try { statsPublisher.publishCurrentStatsSilently(); } catch (Exception ignored) {}
            return ResponseEntity.ok(dto);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/conversations")
    public ResponseEntity<List<Map<String, Object>>> getConversations(@RequestParam String userId) {
        try {
            List<Message> messages = messageRepository.findByUser(userId, org.springframework.data.domain.Pageable.unpaged()).getContent();
            
            // Group messages by conversation partner
            Map<String, List<Message>> conversations = messages.stream()
                .collect(Collectors.groupingBy(msg -> {
                    if (msg.getSender().getId().equals(userId)) {
                        return msg.getReceiver().getId();
                    } else {
                        return msg.getSender().getId();
                    }
                }));

            List<Map<String, Object>> conversationList = new ArrayList<>();
            
            for (Map.Entry<String, List<Message>> entry : conversations.entrySet()) {
                String otherUserId = entry.getKey();
                List<Message> conversationMessages = entry.getValue();
                
                // Get the other user
                Optional<User> otherUserOpt = userRepository.findById(otherUserId);
                if (otherUserOpt.isEmpty()) continue;
                
                User otherUser = otherUserOpt.get();
                Message lastMessage = conversationMessages.stream()
                    .max(Comparator.comparing(Message::getCreatedAt))
                    .orElse(null);
                
                if (lastMessage != null) {
                    Map<String, Object> conversation = new HashMap<>();
                    conversation.put("id", "conv-" + otherUserId + "-" + userId);
                    conversation.put("name", otherUser.getFullName());
                    conversation.put("lastMessage", lastMessage.getContent());
                    conversation.put("time", lastMessage.getCreatedAt().toString());
                    conversation.put("unread", conversationMessages.stream()
                        .filter(msg -> msg.getReceiver().getId().equals(userId) && !msg.getIsRead())
                        .count());
                    conversation.put("listingTitle", lastMessage.getListing() != null ? 
                        lastMessage.getListing().getTitle() : "General Chat");
                    conversation.put("avatar", otherUser.getFullName().substring(0, 1).toUpperCase());
                    conversation.put("otherUserId", otherUserId);
                    conversation.put("listingId", lastMessage.getListing() != null ? 
                        lastMessage.getListing().getId() : null);
                    
                    conversationList.add(conversation);
                }
            }
            
            return ResponseEntity.ok(conversationList);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/conversation/{conversationId}")
    public ResponseEntity<List<MessageDto>> getMessages(@PathVariable String conversationId) {
        try {
            System.out.println("=== GET MESSAGES DEBUG ===");
            System.out.println("Conversation ID: " + conversationId);
            
            // Extract user IDs from conversation ID
            // Format: conv-{user1Id}-{user2Id}
            // Need to handle UUIDs which contain dashes
            String withoutPrefix = conversationId.replace("conv-", "");
            System.out.println("Without prefix: " + withoutPrefix);
            
            String user1Id, user2Id;
            
            // Parse conversation ID format: {user1Id}-{user2Id}
            // The user IDs are sorted alphabetically, so we need to find the correct split point
            // UUIDs are 36 characters long, so if the first part is 36 chars, it's a UUID
            // Otherwise, we need to find the split between the two user IDs
            
            // Look for UUID pattern in the conversation ID
            // UUID format: 8-4-4-4-12 characters
            String uuidPattern = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
            java.util.regex.Pattern pattern = java.util.regex.Pattern.compile(uuidPattern);
            java.util.regex.Matcher matcher = pattern.matcher(withoutPrefix);
            
            if (matcher.find()) {
                String uuid = matcher.group();
                int uuidStart = matcher.start();
                int uuidEnd = matcher.end();
                
                if (uuidStart == 0) {
                    // Format: {uuid}-{user-id}
                    user1Id = uuid;
                    user2Id = withoutPrefix.substring(uuidEnd + 1);
                } else {
                    // Format: {user-id}-{uuid}
                    user1Id = withoutPrefix.substring(0, uuidStart - 1);
                    user2Id = uuid;
                }
                System.out.println("Parsed conversation ID (UUID format) - User1: " + user1Id + ", User2: " + user2Id);
            } else {
                // No UUID found, treat as two user IDs
                int lastDashIndex = withoutPrefix.lastIndexOf("-");
                if (lastDashIndex != -1) {
                    user1Id = withoutPrefix.substring(0, lastDashIndex);
                    user2Id = withoutPrefix.substring(lastDashIndex + 1);
                    System.out.println("Parsed conversation ID (non-UUID format) - User1: " + user1Id + ", User2: " + user2Id);
                } else {
                    System.out.println("Invalid conversation ID format - no dash found");
                    return ResponseEntity.badRequest().build();
                }
            }
            
            System.out.println("User1 ID: " + user1Id);
            System.out.println("User2 ID: " + user2Id);
            
            List<Message> messages = messageRepository.findConversationBetweenUsers(user1Id, user2Id);
            List<MessageDto> messageDtos = messages.stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
            
            System.out.println("Found " + messages.size() + " messages");
            return ResponseEntity.ok(messageDtos);
        } catch (Exception e) {
            System.out.println("Error parsing conversation ID: " + e.getMessage());
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<MessageDto>> getMessagesWithUser(@RequestParam String currentUserId, @PathVariable String userId) {
        try {
            List<Message> messages = messageRepository.findConversationBetweenUsers(currentUserId, userId);
            List<MessageDto> messageDtos = messages.stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
            
            return ResponseEntity.ok(messageDtos);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PutMapping("/{messageId}/read")
    public ResponseEntity<Void> markMessageAsRead(@PathVariable String messageId) {
        try {
            Optional<Message> messageOpt = messageRepository.findById(messageId);
            if (messageOpt.isPresent()) {
                Message message = messageOpt.get();
                message.setIsRead(true);
                messageRepository.save(message);
            }
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PutMapping("/conversation/{conversationId}/read")
    public ResponseEntity<Void> markConversationAsRead(@PathVariable String conversationId) {
        try {
            // Extract user IDs from conversation ID using simplified parsing
            String withoutPrefix = conversationId.replace("conv-", "");
            String user1Id, user2Id;
            
            // Parse conversation ID format: {user1Id}-{user2Id}
            // Check if the first part is a UUID (36 characters)
            if (withoutPrefix.length() > 36 && withoutPrefix.charAt(36) == '-') {
                // First part is a UUID, second part starts after position 36
                user1Id = withoutPrefix.substring(0, 36);
                user2Id = withoutPrefix.substring(37);
            } else {
                // Both parts are non-UUID user IDs, find the last dash
                int lastDashIndex = withoutPrefix.lastIndexOf("-");
                if (lastDashIndex != -1) {
                    user1Id = withoutPrefix.substring(0, lastDashIndex);
                    user2Id = withoutPrefix.substring(lastDashIndex + 1);
                } else {
                    return ResponseEntity.badRequest().build();
                }
            }
            
            List<Message> messages = messageRepository.findConversationBetweenUsers(user1Id, user2Id);
            for (Message message : messages) {
                if (message.getReceiver().getId().equals(user1Id) || message.getReceiver().getId().equals(user2Id)) {
                    message.setIsRead(true);
                    messageRepository.save(message);
                }
            }
            
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    private MessageDto convertToDto(Message message) {
        MessageDto dto = new MessageDto();
        dto.setId(message.getId());
        dto.setContent(message.getContent());
        dto.setIsRead(message.getIsRead());
        dto.setCreatedAt(message.getCreatedAt());
        dto.setListingId(message.getListing() != null ? message.getListing().getId() : null);
        
        // Convert sender and receiver to UserDto
        UserDto senderDto = new UserDto();
        senderDto.setId(message.getSender().getId());
        senderDto.setFullName(message.getSender().getFullName());
        senderDto.setEmail(message.getSender().getEmail());
        senderDto.setProfileImageUrl(message.getSender().getProfileImageUrl());
        dto.setSender(senderDto);
        
        UserDto receiverDto = new UserDto();
        receiverDto.setId(message.getReceiver().getId());
        receiverDto.setFullName(message.getReceiver().getFullName());
        receiverDto.setEmail(message.getReceiver().getEmail());
        receiverDto.setProfileImageUrl(message.getReceiver().getProfileImageUrl());
        dto.setReceiver(receiverDto);
        
        return dto;
    }
}
