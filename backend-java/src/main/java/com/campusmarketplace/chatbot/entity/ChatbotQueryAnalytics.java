package com.campusmarketplace.chatbot.entity;

import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.entity.User;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "chatbot_query_analytics")
public class ChatbotQueryAnalytics {
    
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    
    @Column(name = "query", nullable = false, columnDefinition = "TEXT")
    private String query;
    
    @Column(name = "extracted_category", length = 50)
    private String extractedCategory;
    
    @Column(name = "extracted_price_min", precision = 10, scale = 2)
    private BigDecimal extractedPriceMin;
    
    @Column(name = "extracted_price_max", precision = 10, scale = 2)
    private BigDecimal extractedPriceMax;
    
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "extracted_keywords", columnDefinition = "text[]")
    private String[] extractedKeywords;
    
    @Column(name = "results_count")
    private Integer resultsCount = 0;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "clicked_listing_id")
    private Listing clickedListing;
    
    @Column(name = "session_id")
    private String sessionId;
    
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
    
    // Constructors
    public ChatbotQueryAnalytics() {}
    
    public ChatbotQueryAnalytics(User user, String query, String sessionId) {
        this.user = user;
        this.query = query;
        this.sessionId = sessionId;
        this.resultsCount = 0;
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
    
    public String getQuery() {
        return query;
    }
    
    public void setQuery(String query) {
        this.query = query;
    }
    
    public String getExtractedCategory() {
        return extractedCategory;
    }
    
    public void setExtractedCategory(String extractedCategory) {
        this.extractedCategory = extractedCategory;
    }
    
    public BigDecimal getExtractedPriceMin() {
        return extractedPriceMin;
    }
    
    public void setExtractedPriceMin(BigDecimal extractedPriceMin) {
        this.extractedPriceMin = extractedPriceMin;
    }
    
    public BigDecimal getExtractedPriceMax() {
        return extractedPriceMax;
    }
    
    public void setExtractedPriceMax(BigDecimal extractedPriceMax) {
        this.extractedPriceMax = extractedPriceMax;
    }
    
    public String[] getExtractedKeywords() {
        return extractedKeywords;
    }
    
    public void setExtractedKeywords(String[] extractedKeywords) {
        this.extractedKeywords = extractedKeywords;
    }
    
    public Integer getResultsCount() {
        return resultsCount;
    }
    
    public void setResultsCount(Integer resultsCount) {
        this.resultsCount = resultsCount;
    }
    
    public Listing getClickedListing() {
        return clickedListing;
    }
    
    public void setClickedListing(Listing clickedListing) {
        this.clickedListing = clickedListing;
    }
    
    public String getSessionId() {
        return sessionId;
    }
    
    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }
    
    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
    
    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}


