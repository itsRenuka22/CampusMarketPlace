package com.campusmarketplace.controller;

import com.campusmarketplace.dto.MessageDto;
import com.campusmarketplace.entity.Message;
import com.campusmarketplace.entity.User;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.repository.MessageRepository;
import com.campusmarketplace.repository.UserRepository;
import com.campusmarketplace.repository.ListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

@Controller
public class WebSocketController {

    @Autowired
    private MessageRepository messageRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ListingRepository listingRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @MessageMapping("/chat.sendMessage")
    @SendTo("/topic/public")
    public MessageDto sendMessage(@Payload Map<String, String> messageData) {
        try {
            System.out.println("=== WEBSOCKET MESSAGE RECEIVED ===");
            System.out.println("Message data: " + messageData);
            
            String senderId = messageData.get("senderId");
            String receiverId = messageData.get("receiverId");
            String content = messageData.get("content");
            String listingId = messageData.get("listingId");

            System.out.println("Sender ID: " + senderId);
            System.out.println("Receiver ID: " + receiverId);
            System.out.println("Content: " + content);
            System.out.println("Listing ID: " + listingId);

            if (senderId == null || receiverId == null || content == null) {
                System.out.println("Missing required fields - returning null");
                return null;
            }

            Optional<User> senderOpt = userRepository.findById(senderId);
            Optional<User> receiverOpt = userRepository.findById(receiverId);
            
            System.out.println("Sender found: " + senderOpt.isPresent());
            System.out.println("Receiver found: " + receiverOpt.isPresent());
            
            if (senderOpt.isEmpty() || receiverOpt.isEmpty()) {
                System.out.println("User not found - returning null");
                return null;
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
            
            // Send to receiver only (sender already has the message in UI)
            System.out.println("Sending message to receiver: " + receiverId);
            messagingTemplate.convertAndSendToUser(
                receiverId, 
                "/queue/messages", 
                dto
            );
            
            System.out.println("Message sent successfully via WebSocket to receiver only");
            return null; // Don't send back via @SendTo to prevent duplicates
        } catch (Exception e) {
            return null;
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
        com.campusmarketplace.dto.UserDto senderDto = new com.campusmarketplace.dto.UserDto();
        senderDto.setId(message.getSender().getId());
        senderDto.setFullName(message.getSender().getFullName());
        senderDto.setEmail(message.getSender().getEmail());
        senderDto.setProfileImageUrl(message.getSender().getProfileImageUrl());
        dto.setSender(senderDto);
        
        com.campusmarketplace.dto.UserDto receiverDto = new com.campusmarketplace.dto.UserDto();
        receiverDto.setId(message.getReceiver().getId());
        receiverDto.setFullName(message.getReceiver().getFullName());
        receiverDto.setEmail(message.getReceiver().getEmail());
        receiverDto.setProfileImageUrl(message.getReceiver().getProfileImageUrl());
        dto.setReceiver(receiverDto);
        
        return dto;
    }
}
