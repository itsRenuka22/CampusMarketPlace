package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ExtractedSearchParams;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.repository.ListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ListingSearchService {
    
    @Autowired
    private ListingRepository listingRepository;
    
    @Autowired
    private QueryExtractionService queryExtractionService;
    
    /**
     * Search listings based on extracted parameters
     */
    public List<Listing> searchListings(ExtractedSearchParams params) {
        // Allow search even with just keywords or category
        if ((params.getKeywords() == null || params.getKeywords().isEmpty()) && 
            (params.getCategory() == null || params.getCategory().trim().isEmpty())) {
            return List.of();
        }
        
        // Get all active listings
        List<Listing> allListings = listingRepository.findByStatus(Listing.ListingStatus.ACTIVE);
        
        // Filter by category if specified - with semantic matching
        if (params.getCategory() != null && !params.getCategory().trim().isEmpty()) {
            String searchCategory = params.getCategory().toLowerCase().trim();
            allListings = allListings.stream()
                    .filter(listing -> {
                        String listingCategory = listing.getCategory().toLowerCase().trim();
                        // Exact match
                        if (listingCategory.equals(searchCategory)) {
                            return true;
                        }
                        // Contains match
                        if (listingCategory.contains(searchCategory) || searchCategory.contains(listingCategory)) {
                            return true;
                        }
                        // Category aliases mapping
                        Map<String, List<String>> categoryAliases = new HashMap<>();
                        categoryAliases.put("textbooks", List.of("textbooks", "TEXTBOOKS", "book", "books"));
                        categoryAliases.put("electronics", List.of("electronics", "GADGETS", "electronic", "gadget", "tech"));
                        categoryAliases.put("furniture", List.of("furniture", "NON_ESSENTIALS", "furnishings"));
                        categoryAliases.put("clothing", List.of("clothing", "clothes", "apparel"));
                        categoryAliases.put("entertainment", List.of("entertainment", "games", "gaming"));
                        categoryAliases.put("sports", List.of("sports", "outdoor", "outdoors", "sport"));
                        
                        // Check if listing category matches any alias of search category
                        if (categoryAliases.containsKey(searchCategory)) {
                            return categoryAliases.get(searchCategory).stream()
                                .anyMatch(alias -> listingCategory.contains(alias.toLowerCase()) || 
                                                 alias.toLowerCase().contains(listingCategory));
                        }
                        
                        return false;
                    })
                    .collect(Collectors.toList());
        }
        
        // Filter by price range if specified
        if (params.hasPriceRange()) {
            allListings = allListings.stream()
                    .filter(listing -> {
                        BigDecimal price = listing.getPrice();
                        if (price == null) return false;
                        
                        if (params.getMinPrice() != null && price.compareTo(params.getMinPrice()) < 0) {
                            return false;
                        }
                        if (params.getMaxPrice() != null && price.compareTo(params.getMaxPrice()) > 0) {
                            return false;
                        }
                        return true;
                    })
                    .collect(Collectors.toList());
        }
        
        // Filter by course code if specified
        // Note: Course code matching is done via keywords in title/description since Listing doesn't have a courseCode field
        if (params.hasCourseCode()) {
            String normalizedCourseCode = queryExtractionService.normalizeCourseCode(params.getCourseCode());
            allListings = allListings.stream()
                    .filter(listing -> {
                        // Check if course code appears in title or description
                        String searchText = ((listing.getTitle() != null ? listing.getTitle() : "") + " " + 
                                           (listing.getDescription() != null ? listing.getDescription() : ""))
                                           .toUpperCase();
                        return searchText.contains(normalizedCourseCode.toUpperCase());
                    })
                    .collect(Collectors.toList());
        }
        
        // Filter by keywords if specified - with semantic search
        if (params.getKeywords() != null && !params.getKeywords().isEmpty()) {
            allListings = allListings.stream()
                    .filter(listing -> {
                        String searchText = (listing.getTitle() + " " + 
                                           (listing.getDescription() != null ? listing.getDescription() : "") + " " +
                                           (listing.getCategory() != null ? listing.getCategory() : ""))
                                           .toLowerCase();
                        
                        // Semantic matching: check if any keyword matches with similarity
                        return params.getKeywords().stream()
                                .anyMatch(keyword -> {
                                    String lowerKeyword = keyword.toLowerCase();
                                    // Exact match
                                    if (searchText.contains(lowerKeyword)) {
                                        return true;
                                    }
                                    // Word boundary match (whole word)
                                    if (searchText.matches(".*\\b" + lowerKeyword + "\\b.*")) {
                                        return true;
                                    }
                                    // Partial word match
                                    if (lowerKeyword.length() > 3 && searchText.contains(lowerKeyword.substring(0, Math.min(4, lowerKeyword.length())))) {
                                        return true;
                                    }
                                    // Check synonyms
                                    return checkSemanticMatch(keyword, searchText);
                                });
                    })
                    .collect(Collectors.toList());
        }
        
        // Filter by condition if specified
        if (params.getCondition() != null && !params.getCondition().trim().isEmpty()) {
            allListings = allListings.stream()
                    .filter(listing -> params.getCondition().equals(listing.getCondition().toString()))
                    .collect(Collectors.toList());
        }
        
        // Sort by relevance
        return sortByRelevance(allListings, params.getKeywords());
    }
    
    /**
     * Calculate relevance score for a listing with semantic search
     */
    public double calculateRelevance(Listing listing, List<String> keywords) {
        if (keywords == null || keywords.isEmpty()) {
            return 0.0;
        }
        
        double score = 0.0;
        String title = listing.getTitle().toLowerCase();
        String description = listing.getDescription() != null ? listing.getDescription().toLowerCase() : "";
        String category = listing.getCategory() != null ? listing.getCategory().toLowerCase() : "";
        
        for (String keyword : keywords) {
            String lowerKeyword = keyword.toLowerCase();
            
            // Title matches get highest weight (exact > partial)
            if (title.contains(lowerKeyword)) {
                score += title.equals(lowerKeyword) ? 5.0 : 3.0; // Exact title match gets highest score
            } else if (title.matches(".*\\b" + lowerKeyword + "\\b.*")) {
                score += 2.5; // Whole word match in title
            } else if (lowerKeyword.length() > 3 && title.contains(lowerKeyword.substring(0, Math.min(4, lowerKeyword.length())))) {
                score += 1.5; // Partial match in title
            }
            
            // Description matches get medium weight
            if (description.contains(lowerKeyword)) {
                score += 1.5;
            } else if (description.matches(".*\\b" + lowerKeyword + "\\b.*")) {
                score += 1.0;
            }
            
            // Category matches get weight
            if (category.contains(lowerKeyword) || lowerKeyword.contains(category)) {
                score += 1.0;
            }
        }
        
        // Course code matching via title/description (since Listing doesn't have courseCode field)
        String searchText = (title + " " + description).toUpperCase();
        for (String keyword : keywords) {
            // Check if keyword looks like a course code (e.g., "CMPE202", "CMPE 202")
            if (keyword.matches(".*[A-Z]{2,4}\\s*\\d{3}.*")) {
                String normalizedKeyword = queryExtractionService.normalizeCourseCode(keyword);
                if (searchText.contains(normalizedKeyword.toUpperCase())) {
                    score += 4.0; // Course code matches are very relevant
                }
            }
        }
        
        // Condition bonus (newer items slightly preferred)
        if ("NEW".equals(listing.getCondition()) || "LIKE_NEW".equals(listing.getCondition())) {
            score += 0.5;
        }
        
        // Recency bonus (newer listings get slight boost)
        if (listing.getCreatedAt() != null) {
            long daysSinceCreation = java.time.temporal.ChronoUnit.DAYS.between(
                listing.getCreatedAt(), 
                java.time.LocalDateTime.now()
            );
            if (daysSinceCreation < 7) {
                score += 0.3; // Items listed in last week get boost
            }
        }
        
        return score;
    }
    
    /**
     * Check semantic match using synonym expansion
     */
    private boolean checkSemanticMatch(String keyword, String searchText) {
        // This is a simplified semantic check - in production, you might use embeddings
        Map<String, List<String>> semanticGroups = new HashMap<>();
        semanticGroups.put("laptop", List.of("notebook", "computer", "pc", "macbook"));
        semanticGroups.put("phone", List.of("smartphone", "mobile", "iphone", "android"));
        semanticGroups.put("book", List.of("textbook", "manual", "guide", "text"));
        semanticGroups.put("desk", List.of("table", "workstation"));
        semanticGroups.put("chair", List.of("seat", "stool"));
        
        String lowerKeyword = keyword.toLowerCase();
        for (Map.Entry<String, List<String>> entry : semanticGroups.entrySet()) {
            if (entry.getKey().equals(lowerKeyword) || entry.getValue().contains(lowerKeyword)) {
                return entry.getValue().stream().anyMatch(synonym -> searchText.contains(synonym)) ||
                       searchText.contains(entry.getKey());
            }
        }
        
        return false;
    }
    
    /**
     * Sort listings by relevance score
     */
    public List<Listing> sortByRelevance(List<Listing> listings, List<String> keywords) {
        return listings.stream()
                .map(listing -> {
                    double relevance = calculateRelevance(listing, keywords);
                    // Store relevance score in a custom field or use a wrapper
                    return new ListingWithRelevance(listing, relevance);
                })
                .sorted((a, b) -> Double.compare(b.getRelevance(), a.getRelevance()))
                .map(ListingWithRelevance::getListing)
                .collect(Collectors.toList());
    }
    
    /**
     * Wrapper class to hold listing with relevance score
     */
    private static class ListingWithRelevance {
        private final Listing listing;
        private final double relevance;
        
        public ListingWithRelevance(Listing listing, double relevance) {
            this.listing = listing;
            this.relevance = relevance;
        }
        
        public Listing getListing() {
            return listing;
        }
        
        public double getRelevance() {
            return relevance;
        }
    }
}
