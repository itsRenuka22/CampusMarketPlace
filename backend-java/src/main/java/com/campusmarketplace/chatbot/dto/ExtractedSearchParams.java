package com.campusmarketplace.chatbot.dto;

import java.math.BigDecimal;
import java.util.List;

public class ExtractedSearchParams {
    
    private List<String> keywords;
    private String category;
    private BigDecimal minPrice;
    private BigDecimal maxPrice;
    private String courseCode;
    private String condition;
    
    // Constructors
    public ExtractedSearchParams() {}
    
    public ExtractedSearchParams(List<String> keywords, String category, BigDecimal minPrice, 
                               BigDecimal maxPrice, String courseCode, String condition) {
        this.keywords = keywords;
        this.category = category;
        this.minPrice = minPrice;
        this.maxPrice = maxPrice;
        this.courseCode = courseCode;
        this.condition = condition;
    }
    
    // Getters and Setters
    public List<String> getKeywords() { return keywords; }
    public void setKeywords(List<String> keywords) { this.keywords = keywords; }
    
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    
    public BigDecimal getMinPrice() { return minPrice; }
    public void setMinPrice(BigDecimal minPrice) { this.minPrice = minPrice; }
    
    public BigDecimal getMaxPrice() { return maxPrice; }
    public void setMaxPrice(BigDecimal maxPrice) { this.maxPrice = maxPrice; }
    
    public String getCourseCode() { return courseCode; }
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }
    
    public String getCondition() { return condition; }
    public void setCondition(String condition) { this.condition = condition; }
    
    /**
     * Check if the search parameters are complete enough to perform a search
     * @return true if keywords or category is present
     */
    public boolean isComplete() {
        return (keywords != null && !keywords.isEmpty()) || 
               (category != null && !category.trim().isEmpty());
    }
    
    /**
     * Check if price range is specified
     * @return true if either minPrice or maxPrice is set
     */
    public boolean hasPriceRange() {
        return minPrice != null || maxPrice != null;
    }
    
    /**
     * Check if course code is specified
     * @return true if courseCode is not null or empty
     */
    public boolean hasCourseCode() {
        return courseCode != null && !courseCode.trim().isEmpty();
    }
    
    /**
     * Get a summary of the search parameters for logging
     * @return string representation of the search parameters
     */
    public String getSummary() {
        StringBuilder summary = new StringBuilder();
        
        if (keywords != null && !keywords.isEmpty()) {
            summary.append("Keywords: ").append(String.join(", ", keywords));
        }
        
        if (category != null && !category.trim().isEmpty()) {
            if (summary.length() > 0) summary.append("; ");
            summary.append("Category: ").append(category);
        }
        
        if (courseCode != null && !courseCode.trim().isEmpty()) {
            if (summary.length() > 0) summary.append("; ");
            summary.append("Course: ").append(courseCode);
        }
        
        if (hasPriceRange()) {
            if (summary.length() > 0) summary.append("; ");
            summary.append("Price: ");
            if (minPrice != null && maxPrice != null) {
                summary.append("$").append(minPrice).append(" - $").append(maxPrice);
            } else if (minPrice != null) {
                summary.append("$").append(minPrice).append("+");
            } else {
                summary.append("up to $").append(maxPrice);
            }
        }
        
        if (condition != null && !condition.trim().isEmpty()) {
            if (summary.length() > 0) summary.append("; ");
            summary.append("Condition: ").append(condition);
        }
        
        return summary.toString();
    }
    
    // Builder pattern
    public static Builder builder() {
        return new Builder();
    }
    
    public Builder toBuilder() {
        return new Builder()
            .keywords(this.keywords)
            .category(this.category)
            .minPrice(this.minPrice)
            .maxPrice(this.maxPrice)
            .courseCode(this.courseCode)
            .condition(this.condition);
    }
    
    public static class Builder {
        private List<String> keywords;
        private String category;
        private BigDecimal minPrice;
        private BigDecimal maxPrice;
        private String courseCode;
        private String condition;
        
        public Builder keywords(List<String> keywords) {
            this.keywords = keywords;
            return this;
        }
        
        public Builder category(String category) {
            this.category = category;
            return this;
        }
        
        public Builder minPrice(BigDecimal minPrice) {
            this.minPrice = minPrice;
            return this;
        }
        
        public Builder maxPrice(BigDecimal maxPrice) {
            this.maxPrice = maxPrice;
            return this;
        }
        
        public Builder courseCode(String courseCode) {
            this.courseCode = courseCode;
            return this;
        }
        
        public Builder condition(String condition) {
            this.condition = condition;
            return this;
        }
        
        public ExtractedSearchParams build() {
            return new ExtractedSearchParams(keywords, category, minPrice, maxPrice, courseCode, condition);
        }
    }
}