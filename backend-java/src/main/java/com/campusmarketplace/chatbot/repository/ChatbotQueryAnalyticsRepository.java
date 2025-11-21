package com.campusmarketplace.chatbot.repository;

import com.campusmarketplace.chatbot.entity.ChatbotQueryAnalytics;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface ChatbotQueryAnalyticsRepository extends JpaRepository<ChatbotQueryAnalytics, UUID> {
    
    /**
     * Find analytics by user ID
     */
    List<ChatbotQueryAnalytics> findByUser_Id(String userId);
    
    /**
     * Find recent queries for a user
     */
    List<ChatbotQueryAnalytics> findByUser_IdOrderByCreatedAtDesc(String userId);
    
    /**
     * Get category distribution for analytics
     */
    @Query("SELECT a.extractedCategory, COUNT(a) FROM ChatbotQueryAnalytics a WHERE a.user.id = :userId GROUP BY a.extractedCategory")
    List<Object[]> getCategoryDistribution(@Param("userId") String userId);
    
    /**
     * Find failed queries (queries with 0 results)
     */
    @Query("SELECT a FROM ChatbotQueryAnalytics a WHERE a.resultsCount = 0 ORDER BY a.createdAt DESC")
    List<ChatbotQueryAnalytics> findFailedQueries();
    
    /**
     * Find failed queries for a specific user
     */
    @Query("SELECT a FROM ChatbotQueryAnalytics a WHERE a.user.id = :userId AND a.resultsCount = 0 ORDER BY a.createdAt DESC")
    List<ChatbotQueryAnalytics> findFailedQueriesByUserId(@Param("userId") String userId);
    
    /**
     * Find analytics by session ID
     */
    List<ChatbotQueryAnalytics> findBySessionId(String sessionId);
    
    /**
     * Count total queries for a user
     */
    long countByUser_Id(String userId);
    
    /**
     * Count successful queries (with results > 0) for a user
     */
    @Query("SELECT COUNT(a) FROM ChatbotQueryAnalytics a WHERE a.user.id = :userId AND a.resultsCount > 0")
    long countSuccessfulQueriesByUserId(@Param("userId") String userId);
    
    /**
     * Find analytics created after a specific time
     */
    @Query("SELECT a FROM ChatbotQueryAnalytics a WHERE a.createdAt >= :since ORDER BY a.createdAt DESC")
    List<ChatbotQueryAnalytics> findAnalyticsSince(@Param("since") LocalDateTime since);
    
    /**
     * Get most popular categories
     */
    @Query("SELECT a.extractedCategory, COUNT(a) as queryCount FROM ChatbotQueryAnalytics a WHERE a.extractedCategory IS NOT NULL GROUP BY a.extractedCategory ORDER BY queryCount DESC")
    List<Object[]> getMostPopularCategories();
}
