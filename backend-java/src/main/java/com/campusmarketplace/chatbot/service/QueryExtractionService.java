package com.campusmarketplace.chatbot.service;

import com.campusmarketplace.chatbot.dto.ExtractedSearchParams;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class QueryExtractionService {
    
    // Course code pattern: 2-4 letters followed by 3 digits
    private static final Pattern COURSE_CODE_PATTERN = Pattern.compile("([A-Z]{2,4})\\s*(\\d{3})", Pattern.CASE_INSENSITIVE);
    
    // Price patterns
    private static final Pattern PRICE_PATTERN = Pattern.compile("\\$?(\\d+(?:\\.\\d{2})?)");
    private static final Pattern PRICE_RANGE_PATTERN = Pattern.compile("\\$?(\\d+(?:\\.\\d{2})?)\\s*(?:to|-|through)\\s*\\$?(\\d+(?:\\.\\d{2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PRICE_UNDER_PATTERN = Pattern.compile("(?:under|below|less than)\\s*\\$?(\\d+(?:\\.\\d{2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PRICE_OVER_PATTERN = Pattern.compile("(?:over|above|more than)\\s*\\$?(\\d+(?:\\.\\d{2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PRICE_AROUND_PATTERN = Pattern.compile("(?:around|about)\\s*\\$?(\\d+(?:\\.\\d{2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PRICE_FREE_PATTERN = Pattern.compile("\\b(?:free|zero|\\$0|0\\s*\\$)\\b", Pattern.CASE_INSENSITIVE);
    
    // Synonyms mapping
    private static final Map<String, List<String>> SYNONYMS = Map.of(
        "textbook", Arrays.asList("book", "text", "manual", "guide"),
        "laptop", Arrays.asList("notebook", "computer", "macbook", "pc"),
        "desk", Arrays.asList("table", "workstation", "study table"),
        "bike", Arrays.asList("bicycle", "cycle", "mountain bike"),
        "phone", Arrays.asList("smartphone", "mobile", "cell phone", "iphone", "android"),
        "calculator", Arrays.asList("calc", "scientific calculator", "graphing calculator"),
        "backpack", Arrays.asList("bag", "rucksack", "school bag"),
        "chair", Arrays.asList("seat", "office chair", "desk chair"),
        "lamp", Arrays.asList("light", "desk lamp", "study light"),
        "printer", Arrays.asList("print", "inkjet", "laser printer")
    );
    
    // Category keywords mapping - supports all frontend categories
    private static final Map<String, String> CATEGORY_KEYWORDS = Map.of(
        "textbooks", "textbook,book,manual,guide,text,study,academic,course,class,textbook,reading,literature",
        "electronics", "laptop,computer,phone,smartphone,tablet,calculator,printer,headphones,earbuds,charger,cable,electronic,device,gadget,tech,technology,iphone,android,ipad,macbook,pc,monitor,keyboard,mouse",
        "furniture", "desk,chair,table,lamp,bed,sofa,couch,decor,art,poster,plant,kitchen,appliance,furniture,armchair,bookshelf,shelf,drawer,cabinet,wardrobe",
        "clothing", "clothing,clothes,shirt,pants,jeans,jacket,coat,sweater,hoodie,dress,shoes,sneakers,boots,accessories,bag,purse,backpack",
        "entertainment", "game,gaming,console,controller,board game,card game,music,instrument,guitar,piano,headphones,speaker,entertainment,fun,recreation",
        "sports", "sports,outdoor,bike,bicycle,exercise,equipment,gym,yoga,mat,tennis,racket,ball,football,basketball,soccer,outdoor,gear,equipment"
    );
    
    // Category aliases for mapping between frontend and backend
    private static final Map<String, String> CATEGORY_ALIASES = Map.of(
        "TEXTBOOKS", "textbooks",
        "GADGETS", "electronics",
        "ESSENTIALS", "textbooks", // Essentials can map to textbooks or general
        "NON_ESSENTIALS", "furniture" // Non-essentials often map to furniture
    );
    
    /**
     * Normalize course code to standard format (e.g., "CMPE202" -> "CMPE 202")
     */
    public String normalizeCourseCode(String courseCode) {
        if (courseCode == null || courseCode.trim().isEmpty()) {
            return null;
        }
        
        Matcher matcher = COURSE_CODE_PATTERN.matcher(courseCode.trim());
        if (matcher.matches()) {
            return matcher.group(1).toUpperCase() + " " + matcher.group(2);
        }
        
        return courseCode.trim().toUpperCase();
    }
    
    /**
     * Expand keywords with synonyms
     */
    public List<String> expandKeywords(List<String> keywords) {
        if (keywords == null || keywords.isEmpty()) {
            return new ArrayList<>();
        }
        
        Set<String> expandedKeywords = new HashSet<>(keywords);
        
        for (String keyword : keywords) {
            String lowerKeyword = keyword.toLowerCase();
            
            // Add synonyms
            for (Map.Entry<String, List<String>> entry : SYNONYMS.entrySet()) {
                if (lowerKeyword.contains(entry.getKey()) || entry.getKey().contains(lowerKeyword)) {
                    expandedKeywords.addAll(entry.getValue());
                }
            }
        }
        
        return new ArrayList<>(expandedKeywords);
    }
    
    /**
     * Extract price range from text
     */
    public PriceRange extractPriceRange(String text) {
        if (text == null || text.trim().isEmpty()) {
            return null;
        }
        
        String lowerText = text.toLowerCase();
        
        // Check for price range (e.g., "$30 to $60")
        Matcher rangeMatcher = PRICE_RANGE_PATTERN.matcher(text);
        if (rangeMatcher.find()) {
            BigDecimal minPrice = new BigDecimal(rangeMatcher.group(1));
            BigDecimal maxPrice = new BigDecimal(rangeMatcher.group(2));
            return new PriceRange(minPrice, maxPrice);
        }
        
        // Check for "under" pattern
        Matcher underMatcher = PRICE_UNDER_PATTERN.matcher(lowerText);
        if (underMatcher.find()) {
            BigDecimal maxPrice = new BigDecimal(underMatcher.group(1));
            return new PriceRange(null, maxPrice);
        }
        
        // Check for "over" pattern
        Matcher overMatcher = PRICE_OVER_PATTERN.matcher(lowerText);
        if (overMatcher.find()) {
            BigDecimal minPrice = new BigDecimal(overMatcher.group(1));
            return new PriceRange(minPrice, null);
        }
        
        // Check for "around" pattern
        Matcher aroundMatcher = PRICE_AROUND_PATTERN.matcher(lowerText);
        if (aroundMatcher.find()) {
            BigDecimal price = new BigDecimal(aroundMatcher.group(1));
            // Add 20% tolerance for "around"
            BigDecimal tolerance = price.multiply(new BigDecimal("0.2"));
            return new PriceRange(
                price.subtract(tolerance),
                price.add(tolerance)
            );
        }
        
        // Check for "free" pattern - items with price = 0
        Matcher freeMatcher = PRICE_FREE_PATTERN.matcher(lowerText);
        if (freeMatcher.find()) {
            // Free items have price = 0, so set both min and max to 0
            return new PriceRange(BigDecimal.ZERO, BigDecimal.ZERO);
        }
        
        // Check for single price
        Matcher singlePriceMatcher = PRICE_PATTERN.matcher(text);
        if (singlePriceMatcher.find()) {
            BigDecimal price = new BigDecimal(singlePriceMatcher.group(1));
            return new PriceRange(price, price);
        }
        
        return null;
    }
    
    /**
     * Extract course code from text
     */
    public String extractCourseCode(String text) {
        if (text == null || text.trim().isEmpty()) {
            return null;
        }
        
        Matcher matcher = COURSE_CODE_PATTERN.matcher(text);
        if (matcher.find()) {
            return normalizeCourseCode(matcher.group(0));
        }
        
        return null;
    }
    
    /**
     * Infer category from keywords with semantic matching
     */
    public String inferCategory(String text) {
        if (text == null || text.trim().isEmpty()) {
            return null;
        }
        
        String lowerText = text.toLowerCase();
        
        // Score each category based on keyword matches
        Map<String, Integer> categoryScores = new HashMap<>();
        
        for (Map.Entry<String, String> entry : CATEGORY_KEYWORDS.entrySet()) {
            String category = entry.getKey();
            String[] keywords = entry.getValue().split(",");
            int score = 0;
            
            for (String keyword : keywords) {
                String trimmedKeyword = keyword.trim();
                // Exact match gets higher score
                if (lowerText.contains(trimmedKeyword)) {
                    score += 2;
                }
                // Partial word match gets lower score
                else if (lowerText.matches(".*\\b" + trimmedKeyword + ".*")) {
                    score += 1;
                }
            }
            
            if (score > 0) {
                categoryScores.put(category, score);
            }
        }
        
        // Return category with highest score
        if (!categoryScores.isEmpty()) {
            return categoryScores.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(null);
        }
        
        return null;
    }
    
    /**
     * Normalize category name to match frontend categories
     */
    public String normalizeCategory(String category) {
        if (category == null || category.trim().isEmpty()) {
            return null;
        }
        
        String normalized = category.toLowerCase().trim();
        
        // Check if it's already a valid frontend category
        if (CATEGORY_KEYWORDS.containsKey(normalized)) {
            return normalized;
        }
        
        // Check aliases
        String upperCategory = category.toUpperCase();
        if (CATEGORY_ALIASES.containsKey(upperCategory)) {
            return CATEGORY_ALIASES.get(upperCategory);
        }
        
        // Try to infer from the category name itself
        return inferCategory(category);
    }
    
    /**
     * Extract all search parameters from text
     */
    public ExtractedSearchParams extractSearchParams(String text) {
        if (text == null || text.trim().isEmpty()) {
            return ExtractedSearchParams.builder().build();
        }
        
        // Extract keywords (split by common delimiters and filter out common words)
        List<String> keywords = extractKeywords(text);
        keywords = expandKeywords(keywords);
        
        // Extract course code
        String courseCode = extractCourseCode(text);
        
        // Extract price range
        PriceRange priceRange = extractPriceRange(text);
        
        // Infer category and normalize it
        String category = inferCategory(text);
        if (category != null) {
            category = normalizeCategory(category);
        }
        
        // Extract condition (simple keyword matching)
        String condition = extractCondition(text);
        
        return ExtractedSearchParams.builder()
                .keywords(keywords)
                .category(category)
                .minPrice(priceRange != null ? priceRange.getMinPrice() : null)
                .maxPrice(priceRange != null ? priceRange.getMaxPrice() : null)
                .courseCode(courseCode)
                .condition(condition)
                .build();
    }
    
    /**
     * Extract keywords from text with semantic awareness
     */
    private List<String> extractKeywords(String text) {
        // Common stop words to filter out
        Set<String> stopWords = Set.of("a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by", "is", "are", "was", "were", "be", "been", "have", "has", "had", "do", "does", "did", "will", "would", "could", "should", "may", "might", "can", "the", "this", "that", "these", "those", "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us", "them", "looking", "want", "need", "find", "get", "buy", "search", "show", "any", "some", "all");
        
        // Split by common delimiters and filter
        String[] words = text.toLowerCase()
                .replaceAll("[^a-zA-Z0-9\\s]", " ")
                .split("\\s+");
        
        List<String> keywords = Arrays.stream(words)
                .filter(word -> word.length() > 2)
                .filter(word -> !stopWords.contains(word))
                .distinct()
                .toList();
        
        // Expand with synonyms for better semantic matching
        return expandKeywords(keywords);
    }
    
    /**
     * Calculate semantic similarity between two strings using Levenshtein-like approach
     */
    public double calculateSemanticSimilarity(String text1, String text2) {
        if (text1 == null || text2 == null) return 0.0;
        
        String lower1 = text1.toLowerCase();
        String lower2 = text2.toLowerCase();
        
        // Exact match
        if (lower1.equals(lower2)) return 1.0;
        
        // Contains match
        if (lower1.contains(lower2) || lower2.contains(lower1)) return 0.8;
        
        // Word overlap
        String[] words1 = lower1.split("\\s+");
        String[] words2 = lower2.split("\\s+");
        int commonWords = 0;
        int totalWords = Math.max(words1.length, words2.length);
        
        for (String word1 : words1) {
            for (String word2 : words2) {
                if (word1.equals(word2)) {
                    commonWords++;
                    break;
                } else if (word1.contains(word2) || word2.contains(word1)) {
                    commonWords += 0.5;
                    break;
                }
            }
        }
        
        return totalWords > 0 ? (double) commonWords / totalWords : 0.0;
    }
    
    /**
     * Extract condition from text
     */
    private String extractCondition(String text) {
        String lowerText = text.toLowerCase();
        
        if (lowerText.contains("new") || lowerText.contains("brand new")) {
            return "NEW";
        } else if (lowerText.contains("like new") || lowerText.contains("excellent")) {
            return "LIKE_NEW";
        } else if (lowerText.contains("good") || lowerText.contains("fair")) {
            return "GOOD";
        } else if (lowerText.contains("fair") || lowerText.contains("acceptable")) {
            return "FAIR";
        } else if (lowerText.contains("poor") || lowerText.contains("damaged")) {
            return "POOR";
        }
        
        return null;
    }
    
    /**
     * Inner class for price range
     */
    public static class PriceRange {
        private final BigDecimal minPrice;
        private final BigDecimal maxPrice;
        
        public PriceRange(BigDecimal minPrice, BigDecimal maxPrice) {
            this.minPrice = minPrice;
            this.maxPrice = maxPrice;
        }
        
        public BigDecimal getMinPrice() {
            return minPrice;
        }
        
        public BigDecimal getMaxPrice() {
            return maxPrice;
        }
    }
}
