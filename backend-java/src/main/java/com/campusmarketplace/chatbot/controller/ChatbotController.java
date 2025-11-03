package com.campusmarketplace.chatbot.controller;

import com.campusmarketplace.chatbot.dto.ChatbotRequest;
import com.campusmarketplace.chatbot.dto.ChatbotResponse;
import com.campusmarketplace.chatbot.service.ChatbotServiceWorking;
import com.campusmarketplace.chatbot.repository.ChatbotConversationRepository;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/chatbot")
@CrossOrigin(origins = {"http://localhost:3000", "http://localhost:5173", "http://localhost:5174"})
public class ChatbotController {
    
    @Autowired
    private ChatbotServiceWorking chatbotService;
    
    @Autowired
    private ChatbotConversationRepository conversationRepository;
    
    /**
     * Process chatbot query
     */
    @PostMapping("/query")
    public ResponseEntity<?> processQuery(@Valid @RequestBody ChatbotRequest request) {
        try {
            ChatbotResponse response = chatbotService.processQuery(request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace(); // Log the actual error
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to process query");
            errorResponse.put("message", "I'm sorry, I encountered an error. Please try again.");
            errorResponse.put("debug", e.getMessage());
            errorResponse.put("timestamp", LocalDateTime.now());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
        }
    }
    
    /**
     * Get conversation history by session ID
     */
    @GetMapping("/conversations/{sessionId}")
    public ResponseEntity<?> getConversationHistory(@PathVariable String sessionId) {
        try {
            // TODO: Implement conversation history retrieval
            Map<String, Object> response = new HashMap<>();
            response.put("message", "Conversation history feature coming soon");
            response.put("sessionId", sessionId);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to retrieve conversation history");
            errorResponse.put("message", "I'm sorry, I couldn't retrieve the conversation history.");
            errorResponse.put("timestamp", LocalDateTime.now());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
        }
    }
    
    /**
     * Create new conversation
     */
    @PostMapping("/conversations/new")
    public ResponseEntity<?> createNewConversation() {
        try {
            String sessionId = UUID.randomUUID().toString();
            Map<String, Object> response = new HashMap<>();
            response.put("sessionId", sessionId);
            response.put("message", "New conversation created");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to create new conversation");
            errorResponse.put("message", "I'm sorry, I couldn't create a new conversation.");
            errorResponse.put("timestamp", LocalDateTime.now());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
        }
    }
    
    /**
     * Delete conversation by session ID
     */
    @DeleteMapping("/conversations/{sessionId}")
    public ResponseEntity<?> deleteConversation(@PathVariable String sessionId) {
        try {
            conversationRepository.deleteBySessionId(sessionId);
            return ResponseEntity.noContent().build();
        } catch (Exception e) {
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to delete conversation");
            errorResponse.put("message", "I'm sorry, I couldn't delete the conversation.");
            errorResponse.put("timestamp", LocalDateTime.now());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
        }
    }
    
    /**
     * Track listing click for analytics
     */
    @PostMapping("/analytics/click")
    public ResponseEntity<?> trackListingClick(@RequestBody Map<String, Object> clickData) {
        try {
            // TODO: Implement click tracking
            String listingId = (String) clickData.get("listingId");
            String sessionId = (String) clickData.get("sessionId");
            
            Map<String, Object> response = new HashMap<>();
            response.put("message", "Click tracked successfully");
            response.put("listingId", listingId);
            response.put("sessionId", sessionId);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to track click");
            errorResponse.put("message", "I'm sorry, I couldn't track the click.");
            errorResponse.put("timestamp", LocalDateTime.now());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
        }
    }
    
    /**
     * Health check endpoint
     */
    @GetMapping("/health")
    public ResponseEntity<?> healthCheck() {
        Map<String, Object> response = new HashMap<>();
        response.put("status", "healthy");
        response.put("service", "chatbot");
        response.put("timestamp", LocalDateTime.now());
        return ResponseEntity.ok(response);
    }
    
    /**
     * Global exception handler
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleException(Exception e) {
        Map<String, Object> errorResponse = new HashMap<>();
        errorResponse.put("error", "Internal server error");
        errorResponse.put("message", "I'm sorry, something went wrong. Please try again.");
        errorResponse.put("timestamp", LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
    }
}
