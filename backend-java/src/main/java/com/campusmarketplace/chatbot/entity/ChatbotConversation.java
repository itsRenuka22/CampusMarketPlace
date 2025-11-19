package com.campusmarketplace.chatbot.entity;

import com.campusmarketplace.entity.User;
import io.hypersistence.utils.hibernate.type.json.JsonType;
import jakarta.persistence.*;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "chatbot_conversations")
public class ChatbotConversation {
    
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    
    @Column(name = "session_id", unique = true, nullable = false)
    private String sessionId;
    
    @Enumerated(EnumType.STRING)
    @Column(name = "current_state", length = 50)
    private ConversationState currentState = ConversationState.GREETING;
    
    @Type(JsonType.class)
    @Column(name = "context_data", columnDefinition = "jsonb")
    private Map<String, Object> contextData;
    
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
    
    @OneToMany(mappedBy = "conversation", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<ChatbotMessage> messages;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }
    
    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
    
    // Constructors
    public ChatbotConversation() {}
    
    public ChatbotConversation(User user, String sessionId) {
        this.user = user;
        this.sessionId = sessionId;
        this.currentState = ConversationState.GREETING;
    }
    
    // Getters and Setters
    public UUID getId() {
        return id;
    }
    
    public void setId(UUID id) {
        this.id = id;
    }
    
    public User getUser() {
        return user;
    }
    
    public void setUser(User user) {
        this.user = user;
    }
    
    public String getSessionId() {
        return sessionId;
    }
    
    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }
    
    public ConversationState getCurrentState() {
        return currentState;
    }
    
    public void setCurrentState(ConversationState currentState) {
        this.currentState = currentState;
    }
    
    public Map<String, Object> getContextData() {
        return contextData;
    }
    
    public void setContextData(Map<String, Object> contextData) {
        this.contextData = contextData;
    }
    
    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
    
    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
    
    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
    
    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
    
    public List<ChatbotMessage> getMessages() {
        return messages;
    }
    
    public void setMessages(List<ChatbotMessage> messages) {
        this.messages = messages;
    }
    
    // Enum for conversation states
    public enum ConversationState {
        GREETING,
        UNDERSTANDING_INTENT,
        GATHERING_DETAILS,
        SEARCHING,
        PRESENTING_RESULTS,
        REFINING,
        ASSISTING_ACTION,
        CLOSING,
        DORMANT
    }
}


