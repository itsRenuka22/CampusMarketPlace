package com.campusmarketplace.chatbot.dto;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class ConversationContext {
    
    private ExtractedSearchParams lastSearchParams;
    private ExtractedSearchParams partialSearchParams;
    private List<UUID> viewedListings;
    private String lastCategory;
    private UUID selectedListingId;
    private String pendingAction;
    private String conversationGoal;
    private List<ExtractedSearchParams> searchHistory;
    private LocalDateTime lastActivity;
    
    // Constructors
    public ConversationContext() {}
    
    public ConversationContext(ExtractedSearchParams lastSearchParams, ExtractedSearchParams partialSearchParams,
                             List<UUID> viewedListings, String lastCategory, UUID selectedListingId,
                             String pendingAction, String conversationGoal, List<ExtractedSearchParams> searchHistory,
                             LocalDateTime lastActivity) {
        this.lastSearchParams = lastSearchParams;
        this.partialSearchParams = partialSearchParams;
        this.viewedListings = viewedListings;
        this.lastCategory = lastCategory;
        this.selectedListingId = selectedListingId;
        this.pendingAction = pendingAction;
        this.conversationGoal = conversationGoal;
        this.searchHistory = searchHistory;
        this.lastActivity = lastActivity;
    }
    
    // Getters and Setters
    public ExtractedSearchParams getLastSearchParams() { return lastSearchParams; }
    public void setLastSearchParams(ExtractedSearchParams lastSearchParams) { this.lastSearchParams = lastSearchParams; }
    
    public ExtractedSearchParams getPartialSearchParams() { return partialSearchParams; }
    public void setPartialSearchParams(ExtractedSearchParams partialSearchParams) { this.partialSearchParams = partialSearchParams; }
    
    public List<UUID> getViewedListings() { return viewedListings; }
    public void setViewedListings(List<UUID> viewedListings) { this.viewedListings = viewedListings; }
    
    public String getLastCategory() { return lastCategory; }
    public void setLastCategory(String lastCategory) { this.lastCategory = lastCategory; }
    
    public UUID getSelectedListingId() { return selectedListingId; }
    public void setSelectedListingId(UUID selectedListingId) { this.selectedListingId = selectedListingId; }
    
    public String getPendingAction() { return pendingAction; }
    public void setPendingAction(String pendingAction) { this.pendingAction = pendingAction; }
    
    public String getConversationGoal() { return conversationGoal; }
    public void setConversationGoal(String conversationGoal) { this.conversationGoal = conversationGoal; }
    
    public List<ExtractedSearchParams> getSearchHistory() { return searchHistory; }
    public void setSearchHistory(List<ExtractedSearchParams> searchHistory) { this.searchHistory = searchHistory; }
    
    public LocalDateTime getLastActivity() { return lastActivity; }
    public void setLastActivity(LocalDateTime lastActivity) { this.lastActivity = lastActivity; }
    
    // Additional fields for state machine
    private List<com.campusmarketplace.chatbot.dto.ChatbotResponse.ListingSearchResult> lastSearchResults;
    
    public List<com.campusmarketplace.chatbot.dto.ChatbotResponse.ListingSearchResult> getLastSearchResults() { 
        return lastSearchResults; 
    }
    
    public void setLastSearchResults(List<com.campusmarketplace.chatbot.dto.ChatbotResponse.ListingSearchResult> lastSearchResults) { 
        this.lastSearchResults = lastSearchResults; 
    }
    
    /**
     * Create an empty conversation context
     * @return new empty ConversationContext
     */
    public static ConversationContext createEmpty() {
        return ConversationContext.builder()
                .viewedListings(new ArrayList<>())
                .searchHistory(new ArrayList<>())
                .lastActivity(LocalDateTime.now())
                .build();
    }
    
    /**
     * Add a viewed listing to the context
     * @param listingId the listing ID to add
     */
    public void addViewedListing(UUID listingId) {
        if (viewedListings == null) {
            viewedListings = new ArrayList<>();
        }
        if (!viewedListings.contains(listingId)) {
            viewedListings.add(listingId);
        }
    }
    
    /**
     * Add search parameters to the search history
     * @param searchParams the search parameters to add
     */
    public void addToSearchHistory(ExtractedSearchParams searchParams) {
        if (searchHistory == null) {
            searchHistory = new ArrayList<>();
        }
        searchHistory.add(searchParams);
        
        // Keep only the last 10 searches
        if (searchHistory.size() > 10) {
            searchHistory.remove(0);
        }
    }
    
    /**
     * Check if there are recent searches in the history
     * @return true if there are searches in the history
     */
    public boolean hasRecentSearches() {
        return searchHistory != null && !searchHistory.isEmpty();
    }
    
    /**
     * Get the most recent search parameters
     * @return the most recent search parameters or null if none exist
     */
    public ExtractedSearchParams getMostRecentSearch() {
        if (searchHistory == null || searchHistory.isEmpty()) {
            return null;
        }
        return searchHistory.get(searchHistory.size() - 1);
    }
    
    /**
     * Update the last activity timestamp
     */
    public void updateLastActivity() {
        this.lastActivity = LocalDateTime.now();
    }
    
    /**
     * Check if the context is stale (older than specified minutes)
     * @param timeoutMinutes the timeout in minutes
     * @return true if the context is stale
     */
    public boolean isStale(int timeoutMinutes) {
        if (lastActivity == null) {
            return true;
        }
        return lastActivity.isBefore(LocalDateTime.now().minusMinutes(timeoutMinutes));
    }
    
    // Builder pattern
    public static Builder builder() {
        return new Builder();
    }
    
    public Builder toBuilder() {
        return new Builder()
            .lastSearchParams(this.lastSearchParams)
            .partialSearchParams(this.partialSearchParams)
            .viewedListings(this.viewedListings)
            .lastCategory(this.lastCategory)
            .selectedListingId(this.selectedListingId)
            .pendingAction(this.pendingAction)
            .conversationGoal(this.conversationGoal)
            .searchHistory(this.searchHistory)
            .lastActivity(this.lastActivity);
    }
    
    public static class Builder {
        private ExtractedSearchParams lastSearchParams;
        private ExtractedSearchParams partialSearchParams;
        private List<UUID> viewedListings;
        private String lastCategory;
        private UUID selectedListingId;
        private String pendingAction;
        private String conversationGoal;
        private List<ExtractedSearchParams> searchHistory;
        private LocalDateTime lastActivity;
        
        public Builder lastSearchParams(ExtractedSearchParams lastSearchParams) {
            this.lastSearchParams = lastSearchParams;
            return this;
        }
        
        public Builder partialSearchParams(ExtractedSearchParams partialSearchParams) {
            this.partialSearchParams = partialSearchParams;
            return this;
        }
        
        public Builder viewedListings(List<UUID> viewedListings) {
            this.viewedListings = viewedListings;
            return this;
        }
        
        public Builder lastCategory(String lastCategory) {
            this.lastCategory = lastCategory;
            return this;
        }
        
        public Builder selectedListingId(UUID selectedListingId) {
            this.selectedListingId = selectedListingId;
            return this;
        }
        
        public Builder pendingAction(String pendingAction) {
            this.pendingAction = pendingAction;
            return this;
        }
        
        public Builder conversationGoal(String conversationGoal) {
            this.conversationGoal = conversationGoal;
            return this;
        }
        
        public Builder searchHistory(List<ExtractedSearchParams> searchHistory) {
            this.searchHistory = searchHistory;
            return this;
        }
        
        public Builder lastActivity(LocalDateTime lastActivity) {
            this.lastActivity = lastActivity;
            return this;
        }
        
        public ConversationContext build() {
            return new ConversationContext(lastSearchParams, partialSearchParams, viewedListings, lastCategory,
                                        selectedListingId, pendingAction, conversationGoal, searchHistory, lastActivity);
        }
    }
}