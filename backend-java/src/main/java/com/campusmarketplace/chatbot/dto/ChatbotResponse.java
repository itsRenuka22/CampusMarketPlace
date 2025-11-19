package com.campusmarketplace.chatbot.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class ChatbotResponse {
    
    private String message;
    private String sessionId;
    private List<ListingSearchResult> results;
    private List<String> suggestions;
    private LocalDateTime timestamp;
    private SearchMetadata searchMetadata;
    private String conversationState;
    
    // Constructors
    public ChatbotResponse() {}
    
    public ChatbotResponse(String message, String sessionId, List<ListingSearchResult> results, 
                          List<String> suggestions, LocalDateTime timestamp, SearchMetadata searchMetadata) {
        this.message = message;
        this.sessionId = sessionId;
        this.results = results;
        this.suggestions = suggestions;
        this.timestamp = timestamp;
        this.searchMetadata = searchMetadata;
    }
    
    // Getters and Setters
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    
    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }
    
    public List<ListingSearchResult> getResults() { return results; }
    public void setResults(List<ListingSearchResult> results) { this.results = results; }
    
    public List<String> getSuggestions() { return suggestions; }
    public void setSuggestions(List<String> suggestions) { this.suggestions = suggestions; }
    
    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
    
    public SearchMetadata getSearchMetadata() { return searchMetadata; }
    public void setSearchMetadata(SearchMetadata searchMetadata) { this.searchMetadata = searchMetadata; }

    public String getConversationState() { return conversationState; }
    public void setConversationState(String conversationState) { this.conversationState = conversationState; }
    
    // Builder pattern
    public static Builder builder() {
        return new Builder();
    }
    
    public static class Builder {
        private String message;
        private String sessionId;
        private List<ListingSearchResult> results;
        private List<String> suggestions;
        private LocalDateTime timestamp;
        private SearchMetadata searchMetadata;
        
        public Builder message(String message) {
            this.message = message;
            return this;
        }
        
        public Builder sessionId(String sessionId) {
            this.sessionId = sessionId;
            return this;
        }
        
        public Builder results(List<ListingSearchResult> results) {
            this.results = results;
            return this;
        }
        
        public Builder suggestions(List<String> suggestions) {
            this.suggestions = suggestions;
            return this;
        }
        
        public Builder timestamp(LocalDateTime timestamp) {
            this.timestamp = timestamp;
            return this;
        }
        
        public Builder searchMetadata(SearchMetadata searchMetadata) {
            this.searchMetadata = searchMetadata;
            return this;
        }
        
        public ChatbotResponse build() {
            return new ChatbotResponse(message, sessionId, results, suggestions, timestamp, searchMetadata);
        }
    }
    
    public static class ListingSearchResult {
        private String id;
        private String title;
        private String description;
        private BigDecimal price;
        private String category;
        private String condition;
        private String imageUrl;
        private SellerInfo seller;
        private Double relevanceScore;
        
        // Constructors
        public ListingSearchResult() {}
        
        public ListingSearchResult(String id, String title, String description, BigDecimal price, 
                                 String category, String condition, String imageUrl, SellerInfo seller, Double relevanceScore) {
            this.id = id;
            this.title = title;
            this.description = description;
            this.price = price;
            this.category = category;
            this.condition = condition;
            this.imageUrl = imageUrl;
            this.seller = seller;
            this.relevanceScore = relevanceScore;
        }
        
        // Getters and Setters
        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
        
        public BigDecimal getPrice() { return price; }
        public void setPrice(BigDecimal price) { this.price = price; }
        
        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }
        
        public String getCondition() { return condition; }
        public void setCondition(String condition) { this.condition = condition; }
        
        public String getImageUrl() { return imageUrl; }
        public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
        
        public SellerInfo getSeller() { return seller; }
        public void setSeller(SellerInfo seller) { this.seller = seller; }
        
        public Double getRelevanceScore() { return relevanceScore; }
        public void setRelevanceScore(Double relevanceScore) { this.relevanceScore = relevanceScore; }
        
        // Builder pattern
        public static Builder builder() {
            return new Builder();
        }
        
        public static class Builder {
            private String id;
            private String title;
            private String description;
            private BigDecimal price;
            private String category;
            private String condition;
            private String imageUrl;
            private SellerInfo seller;
            private Double relevanceScore;
            
            public Builder id(String id) { this.id = id; return this; }
            public Builder title(String title) { this.title = title; return this; }
            public Builder description(String description) { this.description = description; return this; }
            public Builder price(BigDecimal price) { this.price = price; return this; }
            public Builder category(String category) { this.category = category; return this; }
            public Builder condition(String condition) { this.condition = condition; return this; }
            public Builder imageUrl(String imageUrl) { this.imageUrl = imageUrl; return this; }
            public Builder seller(SellerInfo seller) { this.seller = seller; return this; }
            public Builder relevanceScore(Double relevanceScore) { this.relevanceScore = relevanceScore; return this; }
            
            public ListingSearchResult build() {
                return new ListingSearchResult(id, title, description, price, category, condition, imageUrl, seller, relevanceScore);
            }
        }
    }
    
    public static class SellerInfo {
        private String id;
        private String username;
        private String fullName;
        private Boolean isVerified;
        
        // Constructors
        public SellerInfo() {}
        
        public SellerInfo(String id, String username, String fullName, Boolean isVerified) {
            this.id = id;
            this.username = username;
            this.fullName = fullName;
            this.isVerified = isVerified;
        }
        
        // Getters and Setters
        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        
        public String getUsername() { return username; }
        public void setUsername(String username) { this.username = username; }
        
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        
        public Boolean getIsVerified() { return isVerified; }
        public void setIsVerified(Boolean isVerified) { this.isVerified = isVerified; }
        
        // Builder pattern
        public static Builder builder() {
            return new Builder();
        }
        
        public static class Builder {
            private String id;
            private String username;
            private String fullName;
            private Boolean isVerified;
            
            public Builder id(String id) { this.id = id; return this; }
            public Builder username(String username) { this.username = username; return this; }
            public Builder fullName(String fullName) { this.fullName = fullName; return this; }
            public Builder isVerified(Boolean isVerified) { this.isVerified = isVerified; return this; }
            
            public SellerInfo build() {
                return new SellerInfo(id, username, fullName, isVerified);
            }
        }
    }
    
    public static class SearchMetadata {
        private String category;
        private BigDecimal minPrice;
        private BigDecimal maxPrice;
        private List<String> keywords;
        private Integer totalResults;
        private Long searchTime;
        private String query;
        
        // Constructors
        public SearchMetadata() {}
        
        public SearchMetadata(String category, BigDecimal minPrice, BigDecimal maxPrice, 
                            List<String> keywords, Integer totalResults) {
            this.category = category;
            this.minPrice = minPrice;
            this.maxPrice = maxPrice;
            this.keywords = keywords;
            this.totalResults = totalResults;
        }
        
        // Getters and Setters
        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }
        
        public BigDecimal getMinPrice() { return minPrice; }
        public void setMinPrice(BigDecimal minPrice) { this.minPrice = minPrice; }
        
        public BigDecimal getMaxPrice() { return maxPrice; }
        public void setMaxPrice(BigDecimal maxPrice) { this.maxPrice = maxPrice; }
        
        public List<String> getKeywords() { return keywords; }
        public void setKeywords(List<String> keywords) { this.keywords = keywords; }
        
        public Integer getTotalResults() { return totalResults; }
        public void setTotalResults(Integer totalResults) { this.totalResults = totalResults; }
        
        public Long getSearchTime() { return searchTime; }
        public void setSearchTime(Long searchTime) { this.searchTime = searchTime; }
        
        public String getQuery() { return query; }
        public void setQuery(String query) { this.query = query; }
        
        // Builder pattern
        public static Builder builder() {
            return new Builder();
        }
        
        public static class Builder {
            private String category;
            private BigDecimal minPrice;
            private BigDecimal maxPrice;
            private List<String> keywords;
            private Integer totalResults;
            private Long searchTime;
            private String query;
            
            public Builder category(String category) { this.category = category; return this; }
            public Builder minPrice(BigDecimal minPrice) { this.minPrice = minPrice; return this; }
            public Builder maxPrice(BigDecimal maxPrice) { this.maxPrice = maxPrice; return this; }
            public Builder keywords(List<String> keywords) { this.keywords = keywords; return this; }
            public Builder totalResults(Integer totalResults) { this.totalResults = totalResults; return this; }
            public Builder searchTime(Long searchTime) { this.searchTime = searchTime; return this; }
            public Builder query(String query) { this.query = query; return this; }
            
            public SearchMetadata build() {
                SearchMetadata metadata = new SearchMetadata(category, minPrice, maxPrice, keywords, totalResults);
                metadata.setSearchTime(searchTime);
                metadata.setQuery(query);
                return metadata;
            }
        }
    }
}