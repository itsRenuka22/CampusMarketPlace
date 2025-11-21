package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ExtractedSearchParams;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.repository.ListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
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
        
        // Filter by category if specified
        if (params.getCategory() != null && !params.getCategory().trim().isEmpty()) {
            String searchCategory = params.getCategory().toLowerCase();
            allListings = allListings.stream()
                    .filter(listing -> {
                        String listingCategory = listing.getCategory().toString().toLowerCase();
                        return listingCategory.contains(searchCategory) || searchCategory.contains(listingCategory);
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
        if (params.hasCourseCode()) {
            String normalizedCourseCode = queryExtractionService.normalizeCourseCode(params.getCourseCode());
            allListings = allListings.stream()
                    .filter(listing -> {
                        if (listing.getCourseCode() == null) return false;
                        String listingCourseCode = queryExtractionService.normalizeCourseCode(listing.getCourseCode());
                        return normalizedCourseCode.equals(listingCourseCode);
                    })
                    .collect(Collectors.toList());
        }
        
        // Filter by keywords if specified
        if (params.getKeywords() != null && !params.getKeywords().isEmpty()) {
            allListings = allListings.stream()
                    .filter(listing -> {
                        String searchText = (listing.getTitle() + " " + 
                                           (listing.getDescription() != null ? listing.getDescription() : ""))
                                           .toLowerCase();
                        
                        return params.getKeywords().stream()
                                .anyMatch(keyword -> searchText.contains(keyword.toLowerCase()));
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
     * Calculate relevance score for a listing
     */
    public double calculateRelevance(Listing listing, List<String> keywords) {
        if (keywords == null || keywords.isEmpty()) {
            return 0.0;
        }
        
        double score = 0.0;
        String title = listing.getTitle().toLowerCase();
        String description = listing.getDescription() != null ? listing.getDescription().toLowerCase() : "";
        
        // Title matches get higher weight
        for (String keyword : keywords) {
            if (title.contains(keyword.toLowerCase())) {
                score += 2.0;
            }
        }
        
        // Description matches get lower weight
        for (String keyword : keywords) {
            if (description.contains(keyword.toLowerCase())) {
                score += 1.0;
            }
        }
        
        // Course code exact match gets highest weight
        if (listing.getCourseCode() != null) {
            String listingCourseCode = queryExtractionService.normalizeCourseCode(listing.getCourseCode());
            for (String keyword : keywords) {
                if (listingCourseCode.toLowerCase().contains(keyword.toLowerCase())) {
                    score += 3.0;
                }
            }
        }
        
        // Condition bonus
        if ("NEW".equals(listing.getCondition()) || "LIKE_NEW".equals(listing.getCondition())) {
            score += 0.3;
        }
        
        return score;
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
