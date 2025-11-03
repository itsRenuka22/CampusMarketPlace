package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ChatbotRequest;
import com.campusmarketplace.chatbot.dto.ChatbotResponse;
import com.campusmarketplace.chatbot.dto.ExtractedSearchParams;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.repository.ListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ChatbotServiceWorking {
    
    @Autowired
    private ListingRepository listingRepository;
    
    @Autowired
    private QueryExtractionService queryExtractionService;
    
    @Autowired
    private ListingSearchService listingSearchService;
    
    @Value("${chatbot.max-results-per-search:5}")
    private int maxResultsPerSearch;
    
    public ChatbotResponse processQuery(ChatbotRequest request) {
        try {
            ChatbotResponse response = new ChatbotResponse();
            response.setSessionId(request.getSessionId());
            response.setTimestamp(LocalDateTime.now());
            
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
            } else if (message.contains("show") && message.contains("all")) {
                // Show all listings
                List<Listing> listings = listingRepository.findByStatus(Listing.ListingStatus.ACTIVE);
                
                if (listings.isEmpty()) {
                    response.setMessage("I couldn't find any listings in the marketplace right now.");
                    response.setSuggestions(Arrays.asList(
                        "Try again later",
                        "Check back soon for new listings"
                    ));
                } else {
                    List<ChatbotResponse.ListingSearchResult> searchResults = listings.stream()
                        .limit(maxResultsPerSearch)
                        .map(this::convertToSearchResult)
                        .collect(Collectors.toList());

                    response.setResults(searchResults);
                    response.setMessage("Here are " + Math.min(listings.size(), maxResultsPerSearch) + " listings from the marketplace:");

                    // Add search metadata
                    ChatbotResponse.SearchMetadata metadata = new ChatbotResponse.SearchMetadata();
                    metadata.setTotalResults(listings.size());
                    metadata.setSearchTime(System.currentTimeMillis());
                    metadata.setQuery(request.getMessage());
                    response.setSearchMetadata(metadata);
                }
            } else {
                // Try to search with extracted parameters
                ExtractedSearchParams searchParams = queryExtractionService.extractSearchParams(request.getMessage());
                List<Listing> listings = listingSearchService.searchListings(searchParams);
                
                // If no results from extracted params, try a simple keyword search
                if (listings.isEmpty()) {
                    listings = performSimpleKeywordSearch(request.getMessage());
                }
                
                if (listings.isEmpty()) {
                    response.setMessage("I couldn't find any listings matching your search. Let me help you refine your search:");
                    response.setSuggestions(Arrays.asList(
                        "Try broader search terms like 'textbook' or 'electronics'",
                        "Adjust your price range",
                        "Search in different categories",
                        "Say 'show me all listings' to browse everything"
                    ));
                } else {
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
            }

            return response;

        } catch (Exception e) {
            e.printStackTrace();
            // Return a simple fallback response
            ChatbotResponse response = new ChatbotResponse();
            response.setSessionId(request.getSessionId());
            response.setTimestamp(LocalDateTime.now());
            response.setMessage("Hello! I'm here to help you find items in the campus marketplace. What are you looking for?");
            response.setSuggestions(Arrays.asList(
                "Textbooks",
                "Electronics", 
                "Laptop under $500",
                "Show me all listings"
            ));
            return response;
        }
    }
    
    private List<Listing> performSimpleKeywordSearch(String query) {
        String lowerQuery = query.toLowerCase();
        List<Listing> allListings = listingRepository.findByStatus(Listing.ListingStatus.ACTIVE);
        
        return allListings.stream()
            .filter(listing -> {
                // Search in title, description, and category
                String title = listing.getTitle().toLowerCase();
                String description = listing.getDescription() != null ? listing.getDescription().toLowerCase() : "";
                String category = listing.getCategory().toString().toLowerCase();
                
                return title.contains(lowerQuery) || 
                       description.contains(lowerQuery) || 
                       category.contains(lowerQuery);
            })
            .collect(Collectors.toList());
    }
    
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
}
