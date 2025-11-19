package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ConversationContext;
import com.campusmarketplace.chatbot.dto.ExtractedSearchParams;
import com.campusmarketplace.chatbot.entity.ChatbotConversation;
import com.campusmarketplace.chatbot.repository.ChatbotConversationRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Service
public class ChatbotContextService {
    
    @Autowired
    private ChatbotConversationRepository conversationRepository;
    
    @Autowired
    private ObjectMapper objectMapper;
    
    /**
     * Save conversation context to database
     */
    @Transactional
    public void saveContext(String sessionId, ConversationContext context) {
        try {
            ChatbotConversation conversation = conversationRepository.findBySessionId(sessionId)
                    .orElseThrow(() -> new RuntimeException("Conversation not found for session: " + sessionId));
            
            // Serialize context to Map
            Map<String, Object> contextData = objectMapper.convertValue(context, new TypeReference<Map<String, Object>>() {});
            
            conversation.setContextData(contextData);
            conversationRepository.save(conversation);
        } catch (Exception e) {
            throw new RuntimeException("Failed to save context for session: " + sessionId, e);
        }
    }
    
    /**
     * Load conversation context from database
     */
    public ConversationContext loadContext(String sessionId) {
        try {
            ChatbotConversation conversation = conversationRepository.findBySessionId(sessionId)
                    .orElse(null);
            
            if (conversation == null || conversation.getContextData() == null) {
                return ConversationContext.createEmpty();
            }
            
            // Deserialize context from Map
            return objectMapper.convertValue(conversation.getContextData(), ConversationContext.class);
        } catch (Exception e) {
            // Return empty context if deserialization fails
            return ConversationContext.createEmpty();
        }
    }
    
    /**
     * Update conversation state
     */
    @Transactional
    public void updateState(String sessionId, ChatbotConversation.ConversationState state) {
        try {
            ChatbotConversation conversation = conversationRepository.findBySessionId(sessionId)
                    .orElseThrow(() -> new RuntimeException("Conversation not found for session: " + sessionId));
            
            conversation.setCurrentState(state);
            conversationRepository.save(conversation);
        } catch (Exception e) {
            throw new RuntimeException("Failed to update state for session: " + sessionId, e);
        }
    }
    
    /**
     * Add viewed listing to context
     */
    @Transactional
    public void addViewedListing(String sessionId, UUID listingId) {
        ConversationContext context = loadContext(sessionId);
        context.addViewedListing(listingId);
        context.updateLastActivity();
        saveContext(sessionId, context);
    }
    
    /**
     * Add search parameters to search history
     */
    @Transactional
    public void addToSearchHistory(String sessionId, ExtractedSearchParams searchParams) {
        ConversationContext context = loadContext(sessionId);
        context.addToSearchHistory(searchParams);
        context.updateLastActivity();
        saveContext(sessionId, context);
    }
    
    /**
     * Update last search parameters in context
     */
    @Transactional
    public void updateLastSearchParams(String sessionId, ExtractedSearchParams searchParams) {
        ConversationContext context = loadContext(sessionId);
        context.setLastSearchParams(searchParams);
        context.updateLastActivity();
        saveContext(sessionId, context);
    }
    
    /**
     * Update partial search parameters in context
     */
    @Transactional
    public void updatePartialSearchParams(String sessionId, ExtractedSearchParams searchParams) {
        ConversationContext context = loadContext(sessionId);
        context.setPartialSearchParams(searchParams);
        context.updateLastActivity();
        saveContext(sessionId, context);
    }
    
    /**
     * Clear context for a session
     */
    @Transactional
    public void clearContext(String sessionId) {
        ConversationContext emptyContext = ConversationContext.createEmpty();
        saveContext(sessionId, emptyContext);
    }
    
    /**
     * Check if context is stale and needs refresh
     */
    public boolean isContextStale(String sessionId, int timeoutMinutes) {
        ConversationContext context = loadContext(sessionId);
        return context.isStale(timeoutMinutes);
    }
}


