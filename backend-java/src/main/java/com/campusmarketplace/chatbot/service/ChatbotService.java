package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.*;
import com.campusmarketplace.chatbot.entity.ChatbotConversation;
import com.campusmarketplace.chatbot.entity.ChatbotMessage;
import com.campusmarketplace.chatbot.entity.ChatbotQueryAnalytics;
import com.campusmarketplace.chatbot.repository.ChatbotConversationRepository;
import com.campusmarketplace.chatbot.repository.ChatbotMessageRepository;
import com.campusmarketplace.chatbot.repository.ChatbotQueryAnalyticsRepository;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.entity.User;
import com.campusmarketplace.repository.ListingRepository;
import com.campusmarketplace.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ChatbotService {
    
    @Autowired
    private GeminiService geminiService;
    
    @Autowired
    private ListingSearchService listingSearchService;
    
    @Autowired
    private ChatbotContextService contextService;
    
    @Autowired
    private QueryExtractionService queryExtractionService;
    
    @Autowired
    private ChatbotConversationRepository conversationRepository;
    
    @Autowired
    private ChatbotMessageRepository messageRepository;
    
    @Autowired
    private ChatbotQueryAnalyticsRepository analyticsRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private ListingRepository listingRepository;
    
    @Autowired
    private ObjectMapper objectMapper;
    
    @Value("${chatbot.max-results-per-search}")
    private int maxResultsPerSearch;
    
    /**
     * Main entry point for processing chatbot queries
     */
    public ChatbotResponse processQuery(ChatbotRequest request) {
        try {
            // Simple state-based response for now
            ChatbotResponse response = new ChatbotResponse();
            response.setSessionId(request.getSessionId());
            response.setTimestamp(LocalDateTime.now());
            
            // Determine state based on message content
            String message = request.getMessage().toLowerCase();
            
            if (message.contains("hello") || message.contains("hi") || message.contains("greeting")) {
                // GREETING state
                response.setMessage("Hello! 👋 Welcome to Campus Marketplace! I'm here to help you find textbooks, electronics, and other items. What are you looking for today?");
                response.setSuggestions(Arrays.asList(
                    "Find textbooks for my classes",
                    "Look for electronics under $200",
                    "Browse furniture and essentials",
                    "Search by course code (e.g., CMPE 202)"
                ));
            } else if (message.contains("laptop") || message.contains("textbook") || message.contains("electronics") || message.contains("show") || message.contains("all")) {
                // SEARCHING state - perform actual search
                // For now, let's just get all active listings to test
                List<Listing> listings = listingRepository.findByStatus(Listing.ListingStatus.ACTIVE);
                
                if (listings.isEmpty()) {
                    response.setMessage("I couldn't find any listings matching your search. Let me help you refine your search:");
                    response.setSuggestions(Arrays.asList(
                        "Try broader search terms",
                        "Adjust your price range",
                        "Search in different categories",
                        "Browse all available listings"
                    ));
                } else {
                    // Convert listings to search results
                    List<ChatbotResponse.ListingSearchResult> searchResults = listings.stream()
                        .limit(maxResultsPerSearch)
                        .map(this::convertToSearchResult)
                        .collect(Collectors.toList());
                    
                    response.setResults(searchResults);
                    response.setMessage("I found " + listings.size() + " listings that match your search:");
                    
                    // Add search metadata
                    ChatbotResponse.SearchMetadata metadata = new ChatbotResponse.SearchMetadata();
                    metadata.setTotalResults(listings.size());
                    metadata.setSearchTime(System.currentTimeMillis());
                    metadata.setQuery(request.getMessage());
                    response.setSearchMetadata(metadata);
                }
            } else {
                // Default response
                response.setMessage("I'd be happy to help you find what you're looking for! Could you tell me more about what you need? For example:");
                response.setSuggestions(Arrays.asList(
                    "What type of item? (textbooks, electronics, etc.)",
                    "What's your budget range?",
                    "Any specific course or subject?",
                    "What condition are you looking for?"
                ));
            }
            
            return response;
            
        } catch (Exception e) {
            e.printStackTrace();
            throw new RuntimeException("Failed to process chatbot query", e);
        }
    }
    
    /**
     * Process query based on current conversation state
     */
    private ChatbotResponse processByState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotConversation.ConversationState currentState = conversation.getCurrentState();
        
        switch (currentState) {
            case GREETING:
                return handleGreetingState(conversation, context, request);
            case UNDERSTANDING_INTENT:
                return handleUnderstandingIntentState(conversation, context, request);
            case GATHERING_DETAILS:
                return handleGatheringDetailsState(conversation, context, request);
            case SEARCHING:
                return handleSearchingState(conversation, context, request);
            case PRESENTING_RESULTS:
                return handlePresentingResultsState(conversation, context, request);
            case REFINING:
                return handleRefiningState(conversation, context, request);
            case ASSISTING_ACTION:
                return handleAssistingActionState(conversation, context, request);
            case CLOSING:
                return handleClosingState(conversation, context, request);
            case DORMANT:
                return handleDormantState(conversation, context, request);
            default:
                return handleGreetingState(conversation, context, request);
        }
    }
    
    /**
     * Get or create conversation
     */
    private ChatbotConversation getOrCreateConversation(ChatbotRequest request) {
        if (request.getSessionId() != null) {
            return conversationRepository.findBySessionId(request.getSessionId())
                .orElse(createNewConversation(request));
        } else {
            return createNewConversation(request);
        }
    }
    
    /**
     * Create new conversation
     */
    private ChatbotConversation createNewConversation(ChatbotRequest request) {
        String sessionId = UUID.randomUUID().toString();
        User user = null;
        
        if (request.getUserId() != null) {
            user = userRepository.findById(request.getUserId()).orElse(null);
        }
        
        ChatbotConversation conversation = new ChatbotConversation(user, sessionId);
        conversation = conversationRepository.save(conversation);
        
        // Initialize context
        ConversationContext context = ConversationContext.createEmpty();
        contextService.saveContext(sessionId, context);
        
        return conversation;
    }
    
    /**
     * Save message to database
     */
    private void saveMessage(ChatbotConversation conversation, ChatbotMessage.MessageRole role, 
                           String content, Map<String, Object> metadata) {
        ChatbotMessage message = new ChatbotMessage(conversation, role, content, metadata);
        messageRepository.save(message);
    }
    
    /**
     * Parse Gemini response and execute search if needed
     */
    private ChatbotResponse parseAndExecuteResponse(GeminiService.GeminiResponse geminiResponse, 
                                                  ConversationContext context, String sessionId) {
        if (geminiResponse.getType() == GeminiService.ResponseType.FUNCTION_CALL) {
            if ("search_listings".equals(geminiResponse.getFunctionName())) {
                return executeSearch(geminiResponse.getFunctionArguments(), context, sessionId);
            }
        }
        
        // Return text response
        return ChatbotResponse.builder()
            .message(geminiResponse.getContent())
            .sessionId(sessionId)
            .timestamp(LocalDateTime.now())
            .build();
    }
    
    /**
     * Execute search based on function arguments
     */
    private ChatbotResponse executeSearch(JsonNode functionArguments, ConversationContext context, String sessionId) {
        try {
            // Parse function arguments to ExtractedSearchParams
            ExtractedSearchParams searchParams = parseFunctionArguments(functionArguments);
            
            // Normalize course code and expand keywords
            if (searchParams.getCourseCode() != null) {
                searchParams = searchParams.toBuilder()
                    .courseCode(queryExtractionService.normalizeCourseCode(searchParams.getCourseCode()))
                    .build();
            }
            
            if (searchParams.getKeywords() != null) {
                searchParams = searchParams.toBuilder()
                    .keywords(queryExtractionService.expandKeywords(searchParams.getKeywords()))
                    .build();
            }
            
            // Search listings
            List<Listing> listings = listingSearchService.searchListings(searchParams);
            
            // Limit results
            if (listings.size() > maxResultsPerSearch) {
                listings = listings.subList(0, maxResultsPerSearch);
            }
            
            // Convert to DTOs
            List<ChatbotResponse.ListingSearchResult> results = listings.stream()
                .map(this::convertToSearchResult)
                .collect(Collectors.toList());
            
            // Build response message
            String message = buildSearchResultMessage(results.size(), searchParams);
            
            // Generate suggestions
            List<String> suggestions = generateResultSuggestions(results, searchParams, context);
            
            // Update context
            context.setLastSearchParams(searchParams);
            context.addToSearchHistory(searchParams);
            context.updateLastActivity();
            contextService.saveContext(sessionId, context);
            
            // Build search metadata
            ChatbotResponse.SearchMetadata searchMetadata = buildSearchMetadata(searchParams, results.size());
            
            return ChatbotResponse.builder()
                .message(message)
                .sessionId(sessionId)
                .results(results)
                .suggestions(suggestions)
                .searchMetadata(searchMetadata)
                .timestamp(LocalDateTime.now())
                .build();
            
        } catch (Exception e) {
            return ChatbotResponse.builder()
                .message("I'm sorry, I encountered an error while searching. Please try again.")
                .sessionId(sessionId)
                .timestamp(LocalDateTime.now())
                .build();
        }
    }
    
    /**
     * Parse function arguments to ExtractedSearchParams
     */
    private ExtractedSearchParams parseFunctionArguments(JsonNode functionArguments) {
        ExtractedSearchParams.Builder builder = ExtractedSearchParams.builder();
        
        if (functionArguments.has("keywords")) {
            List<String> keywords = new ArrayList<>();
            functionArguments.get("keywords").forEach(node -> keywords.add(node.asText()));
            builder.keywords(keywords);
        }
        
        if (functionArguments.has("category")) {
            builder.category(functionArguments.get("category").asText());
        }
        
        if (functionArguments.has("minPrice")) {
            builder.minPrice(new BigDecimal(functionArguments.get("minPrice").asText()));
        }
        
        if (functionArguments.has("maxPrice")) {
            builder.maxPrice(new BigDecimal(functionArguments.get("maxPrice").asText()));
        }
        
        if (functionArguments.has("courseCode")) {
            builder.courseCode(functionArguments.get("courseCode").asText());
        }
        
        if (functionArguments.has("condition")) {
            builder.condition(functionArguments.get("condition").asText());
        }
        
        return builder.build();
    }
    
    // ==================== STATE HANDLERS ====================
    
    /**
     * Handle GREETING state - Initial welcome and introduction
     */
    private ChatbotResponse handleGreetingState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        // Check if this is a new conversation or returning user
        if (context.getSearchHistory().isEmpty()) {
            response.setMessage("Hello! 👋 Welcome to Campus Marketplace! I'm here to help you find textbooks, electronics, and other items. What are you looking for today?");
            response.setSuggestions(Arrays.asList(
                "Find textbooks for my classes",
                "Look for electronics under $200",
                "Browse furniture and essentials",
                "Search by course code (e.g., CMPE 202)"
            ));
        } else {
            response.setMessage("Welcome back! How can I help you find what you need today?");
            response.setSuggestions(Arrays.asList(
                "Continue searching",
                "Refine my previous search",
                "Browse new listings"
            ));
        }
        
        // Transition to understanding intent
        conversation.setCurrentState(ChatbotConversation.ConversationState.UNDERSTANDING_INTENT);
        contextService.saveContext(request.getSessionId(), context);
        
        return response;
    }
    
    /**
     * Handle UNDERSTANDING INTENT state - Analyze user's request
     */
    private ChatbotResponse handleUnderstandingIntentState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        // Extract search parameters
        ExtractedSearchParams searchParams = queryExtractionService.extractSearchParams(request.getMessage());
        
        // Check if intent is ambiguous
        boolean isAmbiguous = isIntentAmbiguous(searchParams, request.getMessage());
        
        if (isAmbiguous) {
            response.setMessage("I'd like to help you find what you're looking for! Could you tell me more about what you need? For example:");
            response.setSuggestions(Arrays.asList(
                "What type of item? (textbooks, electronics, etc.)",
                "What's your budget range?",
                "Any specific course or subject?",
                "What condition are you looking for?"
            ));
            
            // Store partial search params and transition to gathering details
            context.setPartialSearchParams(searchParams);
            conversation.setCurrentState(ChatbotConversation.ConversationState.GATHERING_DETAILS);
        } else {
            // Intent is clear, proceed to searching
            context.setLastSearchParams(searchParams);
            conversation.setCurrentState(ChatbotConversation.ConversationState.SEARCHING);
            
            // Process the search immediately
            return handleSearchingState(conversation, context, request);
        }
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle GATHERING DETAILS state - Collect additional information
     */
    private ChatbotResponse handleGatheringDetailsState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        // Extract additional parameters
        ExtractedSearchParams newParams = queryExtractionService.extractSearchParams(request.getMessage());
        ExtractedSearchParams partialParams = context.getPartialSearchParams();
        
        // Merge parameters
        ExtractedSearchParams mergedParams = mergeSearchParams(partialParams, newParams);
        
        // Check if we have enough information
        if (mergedParams.isComplete()) {
            context.setLastSearchParams(mergedParams);
            conversation.setCurrentState(ChatbotConversation.ConversationState.SEARCHING);
            
            // Process the search
            return handleSearchingState(conversation, context, request);
        } else {
            // Still need more information
            response.setMessage("Thanks for that information! I still need a bit more to help you find the right items:");
            
            List<String> suggestions = new ArrayList<>();
            if (mergedParams.getKeywords().isEmpty()) {
                suggestions.add("What type of item are you looking for?");
            }
            if (mergedParams.getCategory() == null) {
                suggestions.add("What category? (textbooks, electronics, furniture, etc.)");
            }
            if (!mergedParams.hasPriceRange()) {
                suggestions.add("What's your budget range?");
            }
            
            response.setSuggestions(suggestions);
            context.setPartialSearchParams(mergedParams);
        }
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle SEARCHING state - Perform the actual search
     */
    private ChatbotResponse handleSearchingState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        ExtractedSearchParams searchParams = context.getLastSearchParams();
        List<Listing> listings = listingSearchService.searchListings(searchParams);
        
        if (listings.isEmpty()) {
            response.setMessage("I couldn't find any listings matching your search. Let me help you refine your search:");
            response.setSuggestions(Arrays.asList(
                "Try broader search terms",
                "Adjust your price range",
                "Search in different categories",
                "Browse all available listings"
            ));
            
            conversation.setCurrentState(ChatbotConversation.ConversationState.REFINING);
        } else {
            // Convert listings to search results
            List<ChatbotResponse.ListingSearchResult> searchResults = listings.stream()
                .limit(maxResultsPerSearch)
                .map(this::convertToSearchResult)
                .collect(Collectors.toList());
            
            response.setResults(searchResults);
            response.setMessage("I found " + listings.size() + " listings that match your search:");
            
            // Add search metadata
            ChatbotResponse.SearchMetadata metadata = new ChatbotResponse.SearchMetadata();
            metadata.setTotalResults(listings.size());
            metadata.setSearchTime(System.currentTimeMillis());
            metadata.setQuery(request.getMessage());
            response.setSearchMetadata(metadata);
            
            // Store results in context
            context.setLastSearchResults(searchResults);
            conversation.setCurrentState(ChatbotConversation.ConversationState.PRESENTING_RESULTS);
        }
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle PRESENTING RESULTS state - Display search results
     */
    private ChatbotResponse handlePresentingResultsState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        // Check if user wants to refine the search
        String message = request.getMessage().toLowerCase();
        boolean needsRefinement = message.contains("refine") || message.contains("different") || 
                                 message.contains("more") || message.contains("other") ||
                                 message.contains("change") || message.contains("adjust");
        
        if (needsRefinement) {
            response.setMessage("I'd be happy to help you refine your search! What would you like to change?");
            response.setSuggestions(Arrays.asList(
                "Adjust price range",
                "Change category",
                "Add more keywords",
                "Search for something else"
            ));
            
            conversation.setCurrentState(ChatbotConversation.ConversationState.REFINING);
        } else if (message.contains("help") || message.contains("assist") || message.contains("action")) {
            response.setMessage("I can help you with that! What would you like to do?");
            response.setSuggestions(Arrays.asList(
                "View more details about a listing",
                "Contact the seller",
                "Save this search",
                "Start a new search"
            ));
            
            conversation.setCurrentState(ChatbotConversation.ConversationState.ASSISTING_ACTION);
        } else {
            // User seems satisfied with results
            response.setMessage("Great! I've shown you the available listings. Is there anything else I can help you with?");
            response.setSuggestions(Arrays.asList(
                "View more details",
                "Start a new search",
                "Refine this search",
                "Browse other categories"
            ));
            
            conversation.setCurrentState(ChatbotConversation.ConversationState.ASSISTING_ACTION);
        }
        
        // Include the previous results
        response.setResults(context.getLastSearchResults());
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle REFINING state - Allow user to modify search criteria
     */
    private ChatbotResponse handleRefiningState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        // Extract new search parameters
        ExtractedSearchParams newParams = queryExtractionService.extractSearchParams(request.getMessage());
        ExtractedSearchParams lastParams = context.getLastSearchParams();
        
        // Merge with previous parameters
        ExtractedSearchParams refinedParams = mergeSearchParams(lastParams, newParams);
        context.setLastSearchParams(refinedParams);
        
        // Perform new search
        List<Listing> listings = listingSearchService.searchListings(refinedParams);
        
        if (listings.isEmpty()) {
            response.setMessage("I still couldn't find any listings with those criteria. Let's try a different approach:");
            response.setSuggestions(Arrays.asList(
                "Try broader search terms",
                "Remove price restrictions",
                "Search in all categories",
                "Browse featured listings"
            ));
        } else {
            // Convert listings to search results
            List<ChatbotResponse.ListingSearchResult> searchResults = listings.stream()
                .limit(maxResultsPerSearch)
                .map(this::convertToSearchResult)
                .collect(Collectors.toList());
            
            response.setResults(searchResults);
            response.setMessage("Here are the refined results (" + listings.size() + " listings):");
            
            // Add search metadata
            ChatbotResponse.SearchMetadata metadata = new ChatbotResponse.SearchMetadata();
            metadata.setTotalResults(listings.size());
            metadata.setSearchTime(System.currentTimeMillis());
            metadata.setQuery(request.getMessage());
            response.setSearchMetadata(metadata);
            
            // Store results and transition back to presenting
            context.setLastSearchResults(searchResults);
            conversation.setCurrentState(ChatbotConversation.ConversationState.PRESENTING_RESULTS);
        }
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle ASSISTING ACTION state - Help with specific actions
     */
    private ChatbotResponse handleAssistingActionState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        String message = request.getMessage().toLowerCase();
        
        if (message.contains("new") || message.contains("start over") || message.contains("search")) {
            response.setMessage("Perfect! Let's start fresh. What would you like to search for?");
            response.setSuggestions(Arrays.asList(
                "Find textbooks for my classes",
                "Look for electronics",
                "Browse furniture and essentials",
                "Search by course code"
            ));
            
            // Reset context and go back to greeting
            context = ConversationContext.createEmpty();
            conversation.setCurrentState(ChatbotConversation.ConversationState.GREETING);
        } else if (message.contains("details") || message.contains("view") || message.contains("more")) {
            response.setMessage("I can help you get more details about any listing. Just let me know which one interests you, or you can click on any listing to view its full details!");
            response.setResults(context.getLastSearchResults());
        } else if (message.contains("contact") || message.contains("seller")) {
            response.setMessage("To contact a seller, click on the listing you're interested in. You'll find the seller's contact information and can message them directly!");
            response.setResults(context.getLastSearchResults());
        } else {
            response.setMessage("I'm here to help! What would you like to do next?");
            response.setSuggestions(Arrays.asList(
                "Start a new search",
                "View listing details",
                "Contact a seller",
                "Browse different categories"
            ));
        }
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle CLOSING state - End the conversation
     */
    private ChatbotResponse handleClosingState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());
        
        response.setMessage("Thank you for using Campus Marketplace! I hope I was able to help you find what you were looking for. Feel free to come back anytime you need assistance! 👋");
        
        // Mark conversation as dormant
        conversation.setCurrentState(ChatbotConversation.ConversationState.DORMANT);
        
        contextService.saveContext(request.getSessionId(), context);
        return response;
    }
    
    /**
     * Handle DORMANT state - Re-engage inactive conversation
     */
    private ChatbotResponse handleDormantState(ChatbotConversation conversation, ConversationContext context, ChatbotRequest request) {
        // Re-engage the conversation
        conversation.setCurrentState(ChatbotConversation.ConversationState.GREETING);
        return handleGreetingState(conversation, context, request);
    }
    
    // ==================== HELPER METHODS ====================
    
    /**
     * Check if user intent is ambiguous
     */
    private boolean isIntentAmbiguous(ExtractedSearchParams params, String message) {
        // Intent is ambiguous if we have very few parameters and the message is short/vague
        boolean hasFewParams = (params.getKeywords().isEmpty() || params.getKeywords().size() < 2) && 
                              params.getCategory() == null && 
                              !params.hasPriceRange();
        
        boolean isVagueMessage = message.length() < 10 || 
                                message.matches(".*\\b(help|search|find|look|want|need)\\b.*") ||
                                message.matches(".*\\b(something|anything|stuff)\\b.*");
        
        return hasFewParams || isVagueMessage;
    }
    
    /**
     * Merge two search parameter objects
     */
    private ExtractedSearchParams mergeSearchParams(ExtractedSearchParams base, ExtractedSearchParams additional) {
        ExtractedSearchParams.Builder builder = ExtractedSearchParams.builder();
        
        // Merge keywords
        Set<String> allKeywords = new HashSet<>();
        if (base.getKeywords() != null) allKeywords.addAll(base.getKeywords());
        if (additional.getKeywords() != null) allKeywords.addAll(additional.getKeywords());
        builder.keywords(new ArrayList<>(allKeywords));
        
        // Use additional values if available, otherwise keep base values
        builder.category(additional.getCategory() != null ? additional.getCategory() : base.getCategory());
        builder.minPrice(additional.getMinPrice() != null ? additional.getMinPrice() : base.getMinPrice());
        builder.maxPrice(additional.getMaxPrice() != null ? additional.getMaxPrice() : base.getMaxPrice());
        builder.courseCode(additional.getCourseCode() != null ? additional.getCourseCode() : base.getCourseCode());
        builder.condition(additional.getCondition() != null ? additional.getCondition() : base.getCondition());
        
        return builder.build();
    }
    
    /**
     * Convert Listing entity to ListingSearchResult DTO
     */
    private ChatbotResponse.ListingSearchResult convertToSearchResult(Listing listing) {
        // Get first image URL
        String imageUrl = null;
        if (listing.getImages() != null && !listing.getImages().isEmpty()) {
            imageUrl = listing.getImages().get(0).getImageUrl();
        }
        
        // Build seller info
        ChatbotResponse.SellerInfo sellerInfo = ChatbotResponse.SellerInfo.builder()
            .id(listing.getSeller().getId())
            .username(listing.getSeller().getUsername())
            .fullName(listing.getSeller().getFullName())
            .isVerified(listing.getSeller().isVerified())
            .build();
        
        // Truncate description
        String description = listing.getDescription();
        if (description != null && description.length() > 150) {
            description = description.substring(0, 147) + "...";
        }
        
        return ChatbotResponse.ListingSearchResult.builder()
            .id(listing.getId())
            .title(listing.getTitle())
            .description(description)
            .price(listing.getPrice())
            .category(listing.getCategory().toString())
            .condition(listing.getCondition().toString())
            .imageUrl(imageUrl)
            .seller(sellerInfo)
            .relevanceScore(0.0) // Could be calculated based on search relevance
            .build();
    }
    
    /**
     * Build search result message
     */
    private String buildSearchResultMessage(int resultsCount, ExtractedSearchParams params) {
        if (resultsCount == 0) {
            return "I couldn't find any items matching your search. Try adjusting your criteria or browse different categories.";
        } else if (resultsCount == 1) {
            return "I found 1 item that matches your search:";
        } else if (resultsCount <= 5) {
            return String.format("I found %d items that match your search:", resultsCount);
        } else {
            return String.format("I found %d items that match your search (showing top %d):", resultsCount, maxResultsPerSearch);
        }
    }
    
    /**
     * Generate result suggestions
     */
    private List<String> generateResultSuggestions(List<ChatbotResponse.ListingSearchResult> results, 
                                                 ExtractedSearchParams params, ConversationContext context) {
        List<String> suggestions = new ArrayList<>();
        
        if (results.isEmpty()) {
            suggestions.add("Try different keywords");
            suggestions.add("Browse all categories");
            suggestions.add("Adjust price range");
        } else {
            String category = params.getCategory();
            if ("TEXTBOOKS".equals(category)) {
                suggestions.add("Show Cheaper Options");
                suggestions.add("Browse All CS Books");
            } else if ("GADGETS".equals(category)) {
                suggestions.add("Show More Laptops");
                suggestions.add("Show Electronics");
            } else if ("ESSENTIALS".equals(category)) {
                suggestions.add("Show School Supplies");
                suggestions.add("Show Backpacks");
            } else {
                suggestions.add("Show Similar Items");
                suggestions.add("Browse Category");
            }
            
            suggestions.add("Start New Search");
        }
        
        return suggestions;
    }
    
    /**
     * Save analytics data
     */
    private void saveAnalytics(ChatbotRequest request, ChatbotResponse response, String sessionId, ConversationContext context) {
        try {
            User user = null;
            if (request.getUserId() != null) {
                user = userRepository.findById(request.getUserId()).orElse(null);
            }
            
            ChatbotQueryAnalytics analytics = new ChatbotQueryAnalytics(user, request.getMessage(), sessionId);
            
            if (context.getLastSearchParams() != null) {
                ExtractedSearchParams searchParams = context.getLastSearchParams();
                analytics.setExtractedCategory(searchParams.getCategory());
                analytics.setExtractedPriceMin(searchParams.getMinPrice());
                analytics.setExtractedPriceMax(searchParams.getMaxPrice());
                analytics.setExtractedKeywords(searchParams.getKeywords() != null ? 
                    searchParams.getKeywords().toArray(new String[0]) : null);
            }
            
            analytics.setResultsCount(response.getResults() != null ? response.getResults().size() : 0);
            
            analyticsRepository.save(analytics);
            
        } catch (Exception e) {
            // Don't fail the main request if analytics fails
            // Log error but continue
        }
    }
    
    /**
     * Build search metadata
     */
    private ChatbotResponse.SearchMetadata buildSearchMetadata(ExtractedSearchParams params, int totalResults) {
        return ChatbotResponse.SearchMetadata.builder()
            .category(params.getCategory())
            .minPrice(params.getMinPrice())
            .maxPrice(params.getMaxPrice())
            .keywords(params.getKeywords())
            .totalResults(totalResults)
            .build();
    }
}
