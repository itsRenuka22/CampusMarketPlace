package com.campusmarketplace.chatbot.repository;

import com.campusmarketplace.chatbot.entity.ChatbotConversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ChatbotConversationRepository extends JpaRepository<ChatbotConversation, UUID> {
    
    /**
     * Find conversation by session ID
     */
    Optional<ChatbotConversation> findBySessionId(String sessionId);
    
    /**
     * Find all conversations for a user
     */
    List<ChatbotConversation> findByUser_Id(String userId);
    
    /**
     * Find conversations created before a specific time (for cleanup)
     */
    List<ChatbotConversation> findByCreatedAtBefore(LocalDateTime before);
    
    /**
     * Delete conversation by session ID
     */
    void deleteBySessionId(String sessionId);
    
    /**
     * Find conversations by user ID ordered by creation date
     */
    List<ChatbotConversation> findByUser_IdOrderByCreatedAtDesc(String userId);
    
    /**
     * Find active conversations (not dormant) for a user
     */
    @Query("SELECT c FROM ChatbotConversation c WHERE c.user.id = :userId AND c.currentState != 'DORMANT' ORDER BY c.updatedAt DESC")
    List<ChatbotConversation> findActiveConversationsByUserId(@Param("userId") String userId);
}
