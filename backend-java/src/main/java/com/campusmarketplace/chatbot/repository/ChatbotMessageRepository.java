package com.campusmarketplace.chatbot.repository;

import com.campusmarketplace.chatbot.entity.ChatbotMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ChatbotMessageRepository extends JpaRepository<ChatbotMessage, UUID> {
    
    /**
     * Find messages by conversation ID ordered by creation time
     */
    List<ChatbotMessage> findByConversationIdOrderByCreatedAtAsc(UUID conversationId);
    
    /**
     * Find messages by session ID ordered by creation time
     */
    @Query("SELECT m FROM ChatbotMessage m JOIN m.conversation c WHERE c.sessionId = :sessionId ORDER BY m.createdAt ASC")
    List<ChatbotMessage> findBySessionIdOrderByCreatedAtAsc(@Param("sessionId") String sessionId);
    
    /**
     * Find recent messages for a conversation with limit
     */
    @Query(value = "SELECT * FROM chatbot_messages WHERE conversation_id = :conversationId ORDER BY created_at DESC LIMIT :limit", nativeQuery = true)
    List<ChatbotMessage> findRecentMessages(@Param("conversationId") UUID conversationId, @Param("limit") int limit);
    
    /**
     * Find recent messages by session ID with limit
     */
    @Query(value = """
        SELECT m.* FROM chatbot_messages m 
        JOIN chatbot_conversations c ON m.conversation_id = c.id 
        WHERE c.session_id = :sessionId 
        ORDER BY m.created_at DESC 
        LIMIT :limit
        """, nativeQuery = true)
    List<ChatbotMessage> findRecentMessagesBySessionId(@Param("sessionId") String sessionId, @Param("limit") int limit);
    
    /**
     * Count messages in a conversation
     */
    long countByConversationId(UUID conversationId);
    
    /**
     * Find messages by role in a conversation
     */
    @Query("SELECT m FROM ChatbotMessage m WHERE m.conversation.id = :conversationId AND m.role = :role ORDER BY m.createdAt ASC")
    List<ChatbotMessage> findByConversationIdAndRoleOrderByCreatedAtAsc(@Param("conversationId") UUID conversationId, @Param("role") ChatbotMessage.MessageRole role);
}


