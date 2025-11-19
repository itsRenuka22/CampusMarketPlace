package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ChatbotRequest;
import com.campusmarketplace.chatbot.dto.ChatbotResponse;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Arrays;

@Service
public class ChatbotServiceSimple {
    
    public ChatbotResponse processQuery(ChatbotRequest request) {
        try {
            // Very simple response for testing
            ChatbotResponse response = new ChatbotResponse();
            response.setSessionId(request.getSessionId());
            response.setTimestamp(LocalDateTime.now());
            
            // Just return a simple message for now
            response.setMessage("Hello! I received your message: " + request.getMessage());
            response.setSuggestions(Arrays.asList(
                "Try saying 'hello'",
                "Try saying 'textbook'",
                "Try saying 'show me all listings'"
            ));

            return response;

        } catch (Exception e) {
            e.printStackTrace();
            throw new RuntimeException("Failed to process chatbot query", e);
        }
    }
}


