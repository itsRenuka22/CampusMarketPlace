package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ChatbotRequest;
import com.campusmarketplace.chatbot.dto.ChatbotResponse;
import com.campusmarketplace.chatbot.dto.ExtractedSearchParams;
import com.campusmarketplace.chatbot.entity.ChatbotConversation;
import com.campusmarketplace.chatbot.entity.ChatbotMessage;
import com.campusmarketplace.chatbot.repository.ChatbotConversationRepository;
import com.campusmarketplace.chatbot.repository.ChatbotMessageRepository;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.repository.ListingRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ChatbotServiceAI {

    private static final Logger logger = LoggerFactory.getLogger(ChatbotServiceAI.class);

    @Autowired
    private GeminiService geminiService;

    @Autowired
    private ListingRepository listingRepository;

    @Autowired
    private ListingSearchService listingSearchService;

    @Autowired
    private QueryExtractionService queryExtractionService;

    @Autowired
    private ChatbotConversationRepository conversationRepository;

    @Autowired
    private ChatbotMessageRepository messageRepository;

    @Value("${chatbot.max-results-per-search:5}")
    private int maxResultsPerSearch;

    @Value("${chatbot.max-history-messages:10}")
    private int maxHistoryMessages;

    /**
     * Process a chatbot query with AI integration
     */
    @Transactional
    public ChatbotResponse processQuery(ChatbotRequest request) {
        try {
            logger.info("Processing chatbot query: {}", request.getMessage());

            // Get or create conversation
            ChatbotConversation conversation = getOrCreateConversation(request.getSessionId(), request.getUserId());

            // Save user message
            saveMessage(conversation, ChatbotMessage.MessageRole.USER, request.getMessage(), null);

            // Get conversation history for context
            List<Map<String, String>> history = getConversationHistory(conversation);

            // Process with Gemini AI
            GeminiService.GeminiResponse geminiResponse = geminiService.callGeminiWithFunctions(
                request.getMessage(), history);

            // Handle the response based on type
            ChatbotResponse response = handleGeminiResponse(geminiResponse, request, conversation);

            // Save assistant response
            Map<String, Object> metadata = new HashMap<>();
            if (response.getResults() != null) {
                metadata.put("resultsCount", response.getResults().size());
            }
            if (response.getSearchMetadata() != null) {
                // Convert SearchMetadata to a simple map for JSON serialization
                ChatbotResponse.SearchMetadata sm = response.getSearchMetadata();
                Map<String, Object> searchMetaMap = new HashMap<>();
                if (sm.getCategory() != null) searchMetaMap.put("category", sm.getCategory());
                if (sm.getMinPrice() != null) searchMetaMap.put("minPrice", sm.getMinPrice().doubleValue());
                if (sm.getMaxPrice() != null) searchMetaMap.put("maxPrice", sm.getMaxPrice().doubleValue());
                if (sm.getKeywords() != null) searchMetaMap.put("keywords", sm.getKeywords());
                if (sm.getTotalResults() != null) searchMetaMap.put("totalResults", sm.getTotalResults());
                if (sm.getSearchTime() != null) searchMetaMap.put("searchTime", sm.getSearchTime());
                if (sm.getQuery() != null) searchMetaMap.put("query", sm.getQuery());
                metadata.put("searchMetadata", searchMetaMap);
            }
            saveMessage(conversation, ChatbotMessage.MessageRole.ASSISTANT, response.getMessage(), metadata);

            // Update conversation state
            updateConversationState(conversation, response);

            return response;

        } catch (Exception e) {
            logger.error("Error processing chatbot query: {}", e.getMessage(), e);
            return createErrorResponse(request.getSessionId());
        }
    }

    /**
     * Handle Gemini response based on function call or text
     */
    private ChatbotResponse handleGeminiResponse(GeminiService.GeminiResponse geminiResponse,
                                                  ChatbotRequest request,
                                                  ChatbotConversation conversation) {

        if (geminiResponse.getType() == GeminiService.ResponseType.FUNCTION_CALL) {
            return handleFunctionCall(geminiResponse.getFunctionName(),
                                     geminiResponse.getFunctionArguments(),
                                     request, conversation);
        } else {
            // Text response
            ChatbotResponse response = new ChatbotResponse();
            response.setSessionId(request.getSessionId());
            response.setTimestamp(LocalDateTime.now());
            response.setMessage(geminiResponse.getContent());
            response.setSuggestions(getDefaultSuggestions());
            return response;
        }
    }

    /**
     * Handle different function calls from Gemini
     */
    private ChatbotResponse handleFunctionCall(String functionName, JsonNode arguments,
                                               ChatbotRequest request,
                                               ChatbotConversation conversation) {

        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(request.getSessionId());
        response.setTimestamp(LocalDateTime.now());

        switch (functionName) {
            case "greeting_response":
                conversation.setCurrentState(ChatbotConversation.ConversationState.GREETING);
                return handleGreeting(response, arguments);

            case "search_listings":
                conversation.setCurrentState(ChatbotConversation.ConversationState.SEARCHING);
                return handleSearch(response, arguments, request);

            case "clarification_needed":
                conversation.setCurrentState(ChatbotConversation.ConversationState.GATHERING_DETAILS);
                return handleClarification(response, arguments);

            case "refine_search":
                conversation.setCurrentState(ChatbotConversation.ConversationState.REFINING);
                return handleRefineSearch(response, arguments, conversation);

            case "assist_action":
                conversation.setCurrentState(ChatbotConversation.ConversationState.ASSISTING_ACTION);
                return handleAssistAction(response, arguments, conversation);

            case "end_conversation":
                conversation.setCurrentState(ChatbotConversation.ConversationState.CLOSING);
                return handleEndConversation(response, arguments);

            default:
                logger.warn("Unknown function call: {}", functionName);
                response.setMessage("I'm not sure how to help with that. Could you try rephrasing your question?");
                response.setSuggestions(getDefaultSuggestions());
                return response;
        }
    }

    /**
     * Handle greeting function
     */
    private ChatbotResponse handleGreeting(ChatbotResponse response, JsonNode arguments) {
        String greetingType = arguments.has("greeting_type") ?
            arguments.get("greeting_type").asText() : "general";

        String greeting;
        switch (greetingType) {
            case "morning":
                greeting = "Good morning! Welcome to Campus Marketplace. I'm here to help you find textbooks, electronics, furniture, and more. What are you looking for today?";
                break;
            case "afternoon":
                greeting = "Good afternoon! Welcome to Campus Marketplace. I can help you search for items or answer questions about listings. What would you like to find?";
                break;
            case "evening":
                greeting = "Good evening! Welcome to Campus Marketplace. I'm ready to help you find great deals on campus items. What are you searching for?";
                break;
            default:
                greeting = "Hello! Welcome to Campus Marketplace. I'm your AI assistant and I can help you find textbooks, gadgets, furniture, and other items. What are you looking for today?";
        }

        response.setMessage(greeting);
        response.setSuggestions(Arrays.asList(
            "Find textbooks for my classes",
            "Show me laptops under $500",
            "Browse furniture deals",
            "Search by course code"
        ));

        return response;
    }

    /**
     * Handle search function
     */
    private ChatbotResponse handleSearch(ChatbotResponse response, JsonNode arguments, ChatbotRequest request) {
        // Check if user is authenticated before showing product listings
        if (request.getUserId() == null || request.getUserId().trim().isEmpty()) {
            response.setMessage("To view product listings and search items, please log in to your account. " +
                "Once logged in, I can help you find textbooks, electronics, furniture, and more!");
            response.setSuggestions(Arrays.asList(
                "Go to login page",
                "Create an account",
                "Tell me more about Campus Marketplace"
            ));
            return response;
        }

        // Extract search parameters from function arguments
        ExtractedSearchParams searchParams = extractSearchParamsFromArgs(arguments);

        // Perform search
        List<Listing> listings = listingSearchService.searchListings(searchParams);

        // If no results, try broader search with semantic fallback
        if (listings.isEmpty() && searchParams.getKeywords() != null && !searchParams.getKeywords().isEmpty()) {
            // Try without category filter first
            ExtractedSearchParams broaderParams = ExtractedSearchParams.builder()
                .keywords(searchParams.getKeywords())
                .minPrice(searchParams.getMinPrice())
                .maxPrice(searchParams.getMaxPrice())
                .condition(searchParams.getCondition())
                .build();
            listings = listingSearchService.searchListings(broaderParams);
            
            // If still no results, try without price filter too
            if (listings.isEmpty() && searchParams.hasPriceRange()) {
                ExtractedSearchParams evenBroaderParams = ExtractedSearchParams.builder()
                    .keywords(searchParams.getKeywords())
                    .condition(searchParams.getCondition())
                    .build();
                listings = listingSearchService.searchListings(evenBroaderParams);
            }
        }

        if (listings.isEmpty()) {
            response.setMessage("I couldn't find any items matching your search. Let me suggest some alternatives:");
            response.setSuggestions(Arrays.asList(
                "Try broader terms like 'textbook' or 'laptop'",
                "Remove price filters",
                "Browse all categories",
                "Show me all available items"
            ));
        } else {
            // Convert to search results
            List<ChatbotResponse.ListingSearchResult> searchResults = listings.stream()
                .limit(maxResultsPerSearch)
                .map(this::convertToSearchResult)
                .collect(Collectors.toList());

            response.setResults(searchResults);

            // Build response message
            int totalResults = listings.size();
            String message;
            if (totalResults == 1) {
                message = "I found 1 item that matches your search:";
            } else if (totalResults <= maxResultsPerSearch) {
                message = String.format("I found %d items that match your search:", totalResults);
            } else {
                message = String.format("I found %d items! Here are the top %d results:", totalResults, maxResultsPerSearch);
            }
            response.setMessage(message);

            // Add search metadata
            ChatbotResponse.SearchMetadata metadata = new ChatbotResponse.SearchMetadata();
            metadata.setTotalResults(totalResults);
            metadata.setSearchTime(System.currentTimeMillis());
            metadata.setQuery(request.getMessage());
            if (searchParams.getCategory() != null) {
                metadata.setCategory(searchParams.getCategory());
            }
            if (searchParams.getKeywords() != null) {
                metadata.setKeywords(searchParams.getKeywords());
            }
            if (searchParams.getMinPrice() != null) {
                metadata.setMinPrice(searchParams.getMinPrice());
            }
            if (searchParams.getMaxPrice() != null) {
                metadata.setMaxPrice(searchParams.getMaxPrice());
            }
            response.setSearchMetadata(metadata);

            // Add contextual suggestions
            response.setSuggestions(generateSearchSuggestions(searchParams, listings.size()));
        }

        return response;
    }

    /**
     * Handle clarification function
     */
    private ChatbotResponse handleClarification(ChatbotResponse response, JsonNode arguments) {
        String question = arguments.has("question") ?
            arguments.get("question").asText() :
            "Could you tell me more about what you're looking for?";

        response.setMessage(question);

        // Extract suggestions if provided
        if (arguments.has("suggestions") && arguments.get("suggestions").isArray()) {
            List<String> suggestions = new ArrayList<>();
            arguments.get("suggestions").forEach(node -> suggestions.add(node.asText()));
            response.setSuggestions(suggestions);
        } else {
            response.setSuggestions(getDefaultSuggestions());
        }

        return response;
    }

    /**
     * Handle refine search function - for filtering/adjusting previous results
     */
    private ChatbotResponse handleRefineSearch(ChatbotResponse response, JsonNode arguments, ChatbotConversation conversation) {
        String refinementType = arguments.has("refinement_type") ?
            arguments.get("refinement_type").asText() : "filter_price";

        // Get previous search context from conversation history
        ExtractedSearchParams.Builder builder = ExtractedSearchParams.builder();
        
        // Try to extract previous search params from conversation history
        List<ChatbotMessage> recentMessages = messageRepository.findRecentMessagesBySessionId(
            conversation.getSessionId(), 10);
        
        // Look for previous search parameters in message metadata
        for (ChatbotMessage msg : recentMessages) {
            if (msg.getRole() == ChatbotMessage.MessageRole.ASSISTANT && msg.getMetadata() != null) {
                Map<String, Object> metadata = msg.getMetadata();
                if (metadata.containsKey("searchMetadata")) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> searchMeta = (Map<String, Object>) metadata.get("searchMetadata");
                    
                    // Preserve previous keywords
                    if (searchMeta.containsKey("keywords")) {
                        @SuppressWarnings("unchecked")
                        List<String> keywords = (List<String>) searchMeta.get("keywords");
                        builder.keywords(keywords);
                    }
                    
                    // Preserve previous category
                    if (searchMeta.containsKey("category")) {
                        builder.category((String) searchMeta.get("category"));
                    }
                    
                    // Preserve previous price range if not being overridden
                    if (!arguments.has("new_max_price") && searchMeta.containsKey("maxPrice")) {
                        Object maxPriceObj = searchMeta.get("maxPrice");
                        if (maxPriceObj instanceof Number) {
                            builder.maxPrice(BigDecimal.valueOf(((Number) maxPriceObj).doubleValue()));
                        }
                    }
                    if (!arguments.has("new_min_price") && searchMeta.containsKey("minPrice")) {
                        Object minPriceObj = searchMeta.get("minPrice");
                        if (minPriceObj instanceof Number) {
                            builder.minPrice(BigDecimal.valueOf(((Number) minPriceObj).doubleValue()));
                        }
                    }
                    
                    break; // Use the most recent search
                }
            }
        }

        // Apply refinement
        String message;
        switch (refinementType) {
            case "filter_price":
                if (arguments.has("new_max_price")) {
                    builder.maxPrice(BigDecimal.valueOf(arguments.get("new_max_price").asDouble()));
                }
                if (arguments.has("new_min_price")) {
                    builder.minPrice(BigDecimal.valueOf(arguments.get("new_min_price").asDouble()));
                }
                String priceFilter = "";
                if (builder.build().getMinPrice() != null && builder.build().getMaxPrice() != null) {
                    priceFilter = String.format(" between $%.0f and $%.0f", 
                        builder.build().getMinPrice().doubleValue(), 
                        builder.build().getMaxPrice().doubleValue());
                } else if (builder.build().getMaxPrice() != null) {
                    priceFilter = String.format(" under $%.0f", builder.build().getMaxPrice().doubleValue());
                } else if (builder.build().getMinPrice() != null) {
                    priceFilter = String.format(" over $%.0f", builder.build().getMinPrice().doubleValue());
                }
                message = "Here are the results" + priceFilter + ":";
                break;
            case "filter_condition":
                if (arguments.has("new_condition")) {
                    builder.condition(arguments.get("new_condition").asText());
                }
                message = "Here are items in the condition you specified:";
                break;
            case "filter_category":
                if (arguments.has("new_category")) {
                    builder.category(arguments.get("new_category").asText());
                }
                message = "Here are items in the selected category:";
                break;
            case "sort_results":
                // Sorting is handled separately, but we can still refine
                message = "Here are the sorted results:";
                break;
            case "narrow_keywords":
                if (arguments.has("additional_keywords") && arguments.get("additional_keywords").isArray()) {
                    List<String> additionalKeywords = new ArrayList<>();
                    arguments.get("additional_keywords").forEach(node -> additionalKeywords.add(node.asText()));
                    // Merge with existing keywords if any
                    List<String> existingKeywords = builder.build().getKeywords();
                    if (existingKeywords != null && !existingKeywords.isEmpty()) {
                        additionalKeywords.addAll(existingKeywords);
                    }
                    builder.keywords(additionalKeywords);
                }
                message = "Here are more specific results:";
                break;
            default:
                message = "Here are your refined results:";
        }

        // Perform refined search
        ExtractedSearchParams params = builder.build();
        List<Listing> listings = listingSearchService.searchListings(params);

        if (listings.isEmpty()) {
            response.setMessage("No items match your refined criteria. Would you like to adjust the filters?");
            response.setSuggestions(Arrays.asList(
                "Remove filters",
                "Try different criteria",
                "Start a new search"
            ));
        } else {
            List<ChatbotResponse.ListingSearchResult> results = listings.stream()
                .limit(maxResultsPerSearch)
                .map(this::convertToSearchResult)
                .collect(Collectors.toList());
            response.setResults(results);
            response.setMessage(message);
            response.setSuggestions(Arrays.asList(
                "Refine further",
                "Contact a seller",
                "Start new search"
            ));
        }

        return response;
    }

    /**
     * Handle assist action function - for helping with next steps
     */
    private ChatbotResponse handleAssistAction(ChatbotResponse response, JsonNode arguments, ChatbotConversation conversation) {
        String actionType = arguments.has("action_type") ?
            arguments.get("action_type").asText() : "view_details";

        switch (actionType) {
            case "contact_seller":
                response.setMessage("To contact a seller:\n1. Click on the item you're interested in\n2. You'll see the seller's profile and contact options\n3. Use the message button to start a conversation\n\nWould you like me to help you find something else?");
                response.setSuggestions(Arrays.asList(
                    "Show me more items",
                    "Start a new search",
                    "That's all, thanks"
                ));
                break;

            case "view_details":
                response.setMessage("Click on any item card to see full details including:\n- Complete description\n- All photos\n- Seller information\n- Condition details\n\nIs there a specific item you'd like to know more about?");
                response.setSuggestions(Arrays.asList(
                    "Show similar items",
                    "Filter by condition",
                    "Contact seller"
                ));
                break;

            case "compare_items":
                response.setMessage("To compare items, I'd recommend:\n1. Open multiple items in separate tabs\n2. Compare prices, conditions, and seller ratings\n3. Check the listing dates for freshness\n\nWould you like me to search for more options to compare?");
                response.setSuggestions(Arrays.asList(
                    "Find more options",
                    "Show cheaper alternatives",
                    "Show newer listings"
                ));
                break;

            case "save_item":
                response.setMessage("To save an item for later:\n1. Click on the item\n2. Use the save/bookmark button\n3. Access your saved items from your profile\n\nNote: You'll need to be logged in to save items.");
                response.setSuggestions(Arrays.asList(
                    "Show me more items",
                    "Start new search",
                    "That's all for now"
                ));
                break;

            case "ask_question":
                String question = arguments.has("question") ? arguments.get("question").asText() : "";
                response.setMessage("I'd be happy to help! " + (question.isEmpty() ? "What would you like to know?" : "Regarding your question: " + question + "\n\nFor specific item questions, it's best to message the seller directly."));
                response.setSuggestions(Arrays.asList(
                    "How do I pay?",
                    "How does pickup work?",
                    "Is this item still available?"
                ));
                break;

            default:
                response.setMessage("I can help you with:\n- Viewing item details\n- Contacting sellers\n- Comparing items\n- Saving favorites\n\nWhat would you like to do?");
                response.setSuggestions(Arrays.asList(
                    "Contact seller",
                    "Compare items",
                    "Save for later"
                ));
        }

        return response;
    }

    /**
     * Handle end conversation function
     */
    private ChatbotResponse handleEndConversation(ChatbotResponse response, JsonNode arguments) {
        String closingType = arguments.has("closing_type") ?
            arguments.get("closing_type").asText() : "general";

        String closingMessage;
        switch (closingType) {
            case "found_item":
                closingMessage = "Great! I'm glad I could help you find what you were looking for. Good luck with your purchase! Feel free to come back anytime you need to find more items.";
                break;
            case "will_return":
                closingMessage = "No problem! I'll be here whenever you're ready to search. Your conversation history will be saved so you can pick up where you left off.";
                break;
            case "just_browsing":
                closingMessage = "Thanks for browsing! Remember, you can always come back to search for specific items or explore new listings. Have a great day!";
                break;
            case "need_help_later":
                closingMessage = "Sure thing! Take your time. I'm available 24/7 to help you find textbooks, electronics, furniture, and more. See you later!";
                break;
            default:
                closingMessage = "Thanks for using Campus Marketplace! Feel free to start a new conversation anytime you need help finding items. Take care!";
        }

        response.setMessage(closingMessage);
        response.setSuggestions(Arrays.asList(
            "Start new search",
            "Browse categories",
            "View trending items"
        ));

        return response;
    }

    /**
     * Extract search parameters from Gemini function arguments
     */
    private ExtractedSearchParams extractSearchParamsFromArgs(JsonNode arguments) {
        ExtractedSearchParams.Builder builder = ExtractedSearchParams.builder();

        // Extract keywords
        if (arguments.has("keywords") && arguments.get("keywords").isArray()) {
            List<String> keywords = new ArrayList<>();
            arguments.get("keywords").forEach(node -> keywords.add(node.asText()));
            builder.keywords(keywords);
        }

        // Extract category
        if (arguments.has("category")) {
            builder.category(arguments.get("category").asText());
        }

        // Extract price range
        if (arguments.has("minPrice")) {
            builder.minPrice(BigDecimal.valueOf(arguments.get("minPrice").asDouble()));
        }
        if (arguments.has("maxPrice")) {
            builder.maxPrice(BigDecimal.valueOf(arguments.get("maxPrice").asDouble()));
        }

        // Extract course code
        if (arguments.has("courseCode")) {
            builder.courseCode(arguments.get("courseCode").asText());
        }

        // Extract condition
        if (arguments.has("condition")) {
            builder.condition(arguments.get("condition").asText());
        }

        return builder.build();
    }

    /**
     * Generate contextual suggestions based on search
     */
    private List<String> generateSearchSuggestions(ExtractedSearchParams params, int resultCount) {
        List<String> suggestions = new ArrayList<>();

        if (resultCount > maxResultsPerSearch) {
            suggestions.add("Show me more results");
        }

        // Price-related suggestions
        if (params.getMaxPrice() != null) {
            double newMax = params.getMaxPrice().doubleValue() * 1.5;
            suggestions.add(String.format("Show items up to $%.0f", newMax));
        } else if (resultCount == 0) {
            suggestions.add("Remove price filters");
        }

        if (params.getMinPrice() != null && resultCount == 0) {
            suggestions.add("Lower the minimum price");
        }

        // Category-related suggestions
        if (params.getCategory() != null) {
            suggestions.add("Search in other categories");
            
            // Category-specific suggestions
            switch (params.getCategory().toLowerCase()) {
                case "textbooks":
                    suggestions.add("Show me newer editions");
                    suggestions.add("Browse electronics");
                    break;
                case "electronics":
                    suggestions.add("Show accessories");
                    suggestions.add("Browse textbooks");
                    break;
                case "furniture":
                    suggestions.add("Show cheaper options");
                    suggestions.add("Browse clothing");
                    break;
                case "clothing":
                    suggestions.add("Show different sizes");
                    suggestions.add("Browse entertainment");
                    break;
                case "entertainment":
                    suggestions.add("Show games");
                    suggestions.add("Browse sports");
                    break;
                case "sports":
                    suggestions.add("Show outdoor gear");
                    suggestions.add("Browse furniture");
                    break;
            }
        } else if (resultCount == 0) {
            suggestions.add("Try a specific category");
        }

        // Condition-related suggestions
        if (params.getCondition() != null && resultCount == 0) {
            suggestions.add("Try different conditions");
        }

        // General suggestions
        if (resultCount == 0) {
            suggestions.add("Show all available items");
        }

        suggestions.add("Start a new search");

        return suggestions.subList(0, Math.min(4, suggestions.size()));
    }

    /**
     * Get default suggestions
     */
    private List<String> getDefaultSuggestions() {
        return Arrays.asList(
            "Textbooks for CMPE courses",
            "Laptops under $500",
            "Furniture deals",
            "Show all listings"
        );
    }

    /**
     * Get or create conversation
     */
    private ChatbotConversation getOrCreateConversation(String sessionId, String userId) {
        return conversationRepository.findBySessionId(sessionId)
            .orElseGet(() -> {
                ChatbotConversation newConversation = new ChatbotConversation();
                newConversation.setSessionId(sessionId);
                newConversation.setCurrentState(ChatbotConversation.ConversationState.GREETING);
                return conversationRepository.save(newConversation);
            });
    }

    /**
     * Save message to database
     */
    private void saveMessage(ChatbotConversation conversation, ChatbotMessage.MessageRole role,
                            String content, Map<String, Object> metadata) {
        ChatbotMessage message = new ChatbotMessage(conversation, role, content);
        if (metadata != null) {
            message.setMetadata(metadata);
        }
        messageRepository.save(message);
    }

    /**
     * Get conversation history for AI context
     */
    private List<Map<String, String>> getConversationHistory(ChatbotConversation conversation) {
        List<ChatbotMessage> messages = messageRepository.findRecentMessagesBySessionId(
            conversation.getSessionId(), maxHistoryMessages);

        // Reverse to get chronological order
        Collections.reverse(messages);

        return messages.stream()
            .map(msg -> {
                Map<String, String> entry = new HashMap<>();
                entry.put("role", msg.getRole() == ChatbotMessage.MessageRole.USER ? "user" : "assistant");
                entry.put("content", msg.getContent());
                return entry;
            })
            .collect(Collectors.toList());
    }

    /**
     * Update conversation state based on response
     */
    private void updateConversationState(ChatbotConversation conversation, ChatbotResponse response) {
        // Update state to PRESENTING_RESULTS if we have results
        if (response.getResults() != null && !response.getResults().isEmpty()) {
            conversation.setCurrentState(ChatbotConversation.ConversationState.PRESENTING_RESULTS);
        }

        // Set the current state in the response for frontend display
        response.setConversationState(conversation.getCurrentState().name());

        conversationRepository.save(conversation);
    }

    /**
     * Convert Listing to search result DTO
     */
    private ChatbotResponse.ListingSearchResult convertToSearchResult(Listing listing) {
        String imageUrl = null;
        if (listing.getImages() != null && !listing.getImages().isEmpty()) {
            imageUrl = listing.getImages().get(0).getImageUrl();
        }

        ChatbotResponse.SellerInfo sellerInfo = ChatbotResponse.SellerInfo.builder()
            .id(listing.getSeller().getId())
            .username(listing.getSeller().getUsername())
            .fullName(listing.getSeller().getFullName())
            .isVerified(listing.getSeller().isVerified())
            .build();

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
            .relevanceScore(0.0)
            .build();
    }

    /**
     * Create error response
     */
    private ChatbotResponse createErrorResponse(String sessionId) {
        ChatbotResponse response = new ChatbotResponse();
        response.setSessionId(sessionId);
        response.setTimestamp(LocalDateTime.now());
        response.setMessage("I'm sorry, I encountered an error processing your request. Please try again.");
        response.setSuggestions(Arrays.asList(
            "Try a simpler search",
            "Browse all listings",
            "Start over"
        ));
        return response;
    }

    /**
     * Get conversation history for frontend
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getConversationHistoryForSession(String sessionId) {
        List<ChatbotMessage> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);

        return messages.stream()
            .map(msg -> {
                Map<String, Object> entry = new HashMap<>();
                entry.put("id", msg.getId().toString());
                entry.put("role", msg.getRole().toString().toLowerCase());
                entry.put("content", msg.getContent());
                entry.put("timestamp", msg.getCreatedAt().toString());
                if (msg.getMetadata() != null) {
                    entry.put("metadata", msg.getMetadata());
                }
                return entry;
            })
            .collect(Collectors.toList());
    }

    /**
     * Create a new conversation and return session ID
     */
    @Transactional
    public String createNewConversation(String userId) {
        String sessionId = UUID.randomUUID().toString();

        ChatbotConversation conversation = new ChatbotConversation();
        conversation.setSessionId(sessionId);
        conversation.setCurrentState(ChatbotConversation.ConversationState.GREETING);

        conversationRepository.save(conversation);

        logger.info("Created new conversation with session ID: {}", sessionId);
        return sessionId;
    }

    /**
     * Delete conversation
     */
    @Transactional
    public void deleteConversation(String sessionId) {
        conversationRepository.deleteBySessionId(sessionId);
        logger.info("Deleted conversation with session ID: {}", sessionId);
    }
}
