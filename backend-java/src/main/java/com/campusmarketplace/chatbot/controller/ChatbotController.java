package com.campusmarketplace.chatbot.controller;

import com.campusmarketplace.chatbot.dto.ChatbotRequest;
import com.campusmarketplace.chatbot.dto.ChatbotResponse;
import com.campusmarketplace.chatbot.service.ChatbotServiceAI;
import com.campusmarketplace.chatbot.service.GeminiService;
import com.campusmarketplace.chatbot.repository.ChatbotQueryAnalyticsRepository;
import com.campusmarketplace.chatbot.entity.ChatbotQueryAnalytics;
import com.campusmarketplace.repository.ListingRepository;
import com.campusmarketplace.entity.Listing;
import java.util.Optional;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/chatbot")
@CrossOrigin(origins = {"http://localhost:3000", "http://localhost:5173", "http://localhost:5174", "http://localhost:5000"})
public class ChatbotController {

    private static final Logger logger = LoggerFactory.getLogger(ChatbotController.class);

    @Autowired
    private ChatbotServiceAI chatbotService;

    @Autowired
    private GeminiService geminiService;

    @Autowired
    private ChatbotQueryAnalyticsRepository analyticsRepository;

    @Autowired
    private ListingRepository listingRepository;

    /**
     * Process chatbot query with AI
     */
    @PostMapping("/query")
    public ResponseEntity<?> processQuery(@Valid @RequestBody ChatbotRequest request) {
        try {
            logger.info("Received chatbot query: {}", request.getMessage());

            // Ensure session ID exists
            if (request.getSessionId() == null || request.getSessionId().isEmpty()) {
                request.setSessionId(UUID.randomUUID().toString());
            }

            ChatbotResponse response = chatbotService.processQuery(request);
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            logger.error("Error processing chatbot query: {}", e.getMessage(), e);
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to process query");
            errorResponse.put("message", "I'm sorry, I encountered an error. Please try again.");
            errorResponse.put("sessionId", request.getSessionId());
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
            logger.info("Getting conversation history for session: {}", sessionId);

            List<Map<String, Object>> history = chatbotService.getConversationHistoryForSession(sessionId);

            Map<String, Object> response = new HashMap<>();
            response.put("sessionId", sessionId);
            response.put("messages", history);
            response.put("messageCount", history.size());

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            logger.error("Error retrieving conversation history: {}", e.getMessage(), e);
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
    public ResponseEntity<?> createNewConversation(@RequestBody(required = false) Map<String, String> body) {
        try {
            String userId = body != null ? body.get("userId") : null;
            String sessionId = chatbotService.createNewConversation(userId);

            Map<String, Object> response = new HashMap<>();
            response.put("sessionId", sessionId);
            response.put("message", "New conversation created");
            response.put("timestamp", LocalDateTime.now());

            logger.info("Created new conversation: {}", sessionId);
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            logger.error("Error creating new conversation: {}", e.getMessage(), e);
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
            chatbotService.deleteConversation(sessionId);
            logger.info("Deleted conversation: {}", sessionId);
            return ResponseEntity.noContent().build();

        } catch (Exception e) {
            logger.error("Error deleting conversation: {}", e.getMessage(), e);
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
            String listingId = (String) clickData.get("listingId");
            String sessionId = (String) clickData.get("sessionId");
            String userId = (String) clickData.get("userId");

            // Save analytics
            ChatbotQueryAnalytics analytics = new ChatbotQueryAnalytics();
            analytics.setSessionId(sessionId);
            analytics.setQuery("click_tracking");
            if (listingId != null) {
                Optional<Listing> listing = listingRepository.findById(listingId);
                listing.ifPresent(analytics::setClickedListing);
            }
            analyticsRepository.save(analytics);

            Map<String, Object> response = new HashMap<>();
            response.put("message", "Click tracked successfully");
            response.put("listingId", listingId);
            response.put("sessionId", sessionId);

            logger.debug("Tracked click on listing {} for session {}", listingId, sessionId);
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            logger.error("Error tracking click: {}", e.getMessage(), e);
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("error", "Failed to track click");
            errorResponse.put("message", "Click tracking failed");
            errorResponse.put("timestamp", LocalDateTime.now());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
        }
    }

    /**
     * Get suggested queries based on popular searches
     */
    @GetMapping("/suggestions")
    public ResponseEntity<?> getSuggestions() {
        try {
            Map<String, Object> response = new HashMap<>();
            response.put("suggestions", List.of(
                "Find textbooks for CMPE 202",
                "Laptops under $500",
                "Used furniture",
                "School supplies",
                "Electronics deals"
            ));
            response.put("categories", List.of(
                Map.of("id", "TEXTBOOKS", "name", "Textbooks", "icon", "book"),
                Map.of("id", "GADGETS", "name", "Electronics", "icon", "laptop"),
                Map.of("id", "ESSENTIALS", "name", "Essentials", "icon", "backpack"),
                Map.of("id", "NON_ESSENTIALS", "name", "Furniture & More", "icon", "chair")
            ));

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            logger.error("Error getting suggestions: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("error", "Failed to get suggestions"));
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
        response.put("aiEnabled", geminiService.isAvailable());
        response.put("timestamp", LocalDateTime.now());
        return ResponseEntity.ok(response);
    }

    /**
     * Get AI status
     */
    @GetMapping("/ai-status")
    public ResponseEntity<?> getAIStatus() {
        Map<String, Object> response = new HashMap<>();
        response.put("aiEnabled", geminiService.isAvailable());
        response.put("provider", "Google Gemini");
        response.put("fallbackEnabled", true);
        response.put("timestamp", LocalDateTime.now());
        return ResponseEntity.ok(response);
    }

    /**
     * Global exception handler
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleException(Exception e) {
        logger.error("Unhandled exception in ChatbotController: {}", e.getMessage(), e);
        Map<String, Object> errorResponse = new HashMap<>();
        errorResponse.put("error", "Internal server error");
        errorResponse.put("message", "I'm sorry, something went wrong. Please try again.");
        errorResponse.put("timestamp", LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
    }
}
