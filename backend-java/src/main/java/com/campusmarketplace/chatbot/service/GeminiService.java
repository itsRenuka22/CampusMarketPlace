package com.campusmarketplace.chatbot.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
public class GeminiService {
    
    @Value("${gemini.api-key}")
    private String apiKey;
    
    @Value("${gemini.model}")
    private String model;
    
    @Value("${gemini.max-tokens}")
    private int maxTokens;
    
    @Value("${gemini.temperature}")
    private double temperature;
    
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    
    private static final String GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent";
    
    public GeminiService() {
        this.restTemplate = new RestTemplate();
        this.objectMapper = new ObjectMapper();
    }
    
    /**
     * Call Gemini API with function calling capabilities
     */
    public String callGeminiWithFunctions(String message, List<Map<String, String>> history) {
        try {
            // Check if API key is available
            if (apiKey == null || apiKey.trim().isEmpty()) {
                // Fallback to simple keyword extraction without Gemini
                return fallbackToKeywordExtraction(message);
            }
            
            String url = GEMINI_API_URL.replace("{model}", model);
            
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("x-goog-api-key", apiKey);
            
            Map<String, Object> requestBody = buildGeminiRequest(message, history);
            
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
            
            ResponseEntity<Map> response = restTemplate.postForEntity(url, request, Map.class);
            
            if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
                return parseGeminiResponse(response.getBody());
            } else {
                throw new RuntimeException("Gemini API returned error: " + response.getStatusCode());
            }
            
        } catch (Exception e) {
            // Fallback to keyword extraction if Gemini API fails
            return fallbackToKeywordExtraction(message);
        }
    }
    
    /**
     * Fallback method when Gemini API is not available
     */
    private String fallbackToKeywordExtraction(String message) {
        try {
            // Simple keyword extraction and search function call
            Map<String, Object> result = new HashMap<>();
            result.put("type", "FUNCTION_CALL");
            result.put("functionName", "search_listings");
            
            // Extract basic keywords from the message
            String[] words = message.toLowerCase().split("\\s+");
            List<String> keywords = new ArrayList<>();
            
            // Filter out common words and add relevant ones
            for (String word : words) {
                if (word.length() > 2 && !isStopWord(word)) {
                    keywords.add(word);
                }
            }
            
            // Create function arguments
            Map<String, Object> functionArgs = new HashMap<>();
            functionArgs.put("keywords", keywords);
            
            // Try to infer category from keywords
            String category = inferCategoryFromKeywords(keywords);
            if (category != null) {
                functionArgs.put("category", category);
            }
            
            result.put("functionArguments", functionArgs);
            
            return objectMapper.writeValueAsString(result);
        } catch (Exception e) {
            // If even fallback fails, return a simple text response
            Map<String, Object> result = new HashMap<>();
            result.put("type", "TEXT");
            result.put("content", "I'm sorry, I'm having trouble processing your request right now. Please try again later.");
            try {
                return objectMapper.writeValueAsString(result);
            } catch (Exception ex) {
                return "{\"type\":\"TEXT\",\"content\":\"I'm sorry, I'm having trouble processing your request right now. Please try again later.\"}";
            }
        }
    }
    
    private boolean isStopWord(String word) {
        Set<String> stopWords = Set.of("a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by", "is", "are", "was", "were", "be", "been", "have", "has", "had", "do", "does", "did", "will", "would", "could", "should", "may", "might", "can", "the", "this", "that", "these", "those", "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us", "them");
        return stopWords.contains(word);
    }
    
    private String inferCategoryFromKeywords(List<String> keywords) {
        for (String keyword : keywords) {
            if (keyword.contains("textbook") || keyword.contains("book") || keyword.contains("study")) {
                return "TEXTBOOKS";
            } else if (keyword.contains("laptop") || keyword.contains("computer") || keyword.contains("phone") || keyword.contains("electronic")) {
                return "GADGETS";
            } else if (keyword.contains("backpack") || keyword.contains("pen") || keyword.contains("notebook") || keyword.contains("supply")) {
                return "ESSENTIALS";
            } else if (keyword.contains("desk") || keyword.contains("chair") || keyword.contains("furniture")) {
                return "NON_ESSENTIALS";
            }
        }
        return null;
    }
    
    /**
     * Build Gemini API request with function definitions
     */
    private Map<String, Object> buildGeminiRequest(String message, List<Map<String, String>> history) {
        Map<String, Object> request = new HashMap<>();
        
        // System prompt
        String systemPrompt = buildSystemPrompt();
        
        // Build contents array
        List<Map<String, Object>> contents = new ArrayList<>();
        
        // Add system message
        Map<String, Object> systemContent = new HashMap<>();
        systemContent.put("role", "system");
        systemContent.put("parts", List.of(Map.of("text", systemPrompt)));
        contents.add(systemContent);
        
        // Add conversation history (last 5 exchanges)
        if (history != null && !history.isEmpty()) {
            int startIndex = Math.max(0, history.size() - 10); // Last 5 exchanges (10 messages)
            for (int i = startIndex; i < history.size(); i++) {
                Map<String, String> msg = history.get(i);
                Map<String, Object> content = new HashMap<>();
                content.put("role", msg.get("role"));
                content.put("parts", List.of(Map.of("text", msg.get("content"))));
                contents.add(content);
            }
        }
        
        // Add current message
        Map<String, Object> currentContent = new HashMap<>();
        currentContent.put("role", "user");
        currentContent.put("parts", List.of(Map.of("text", message)));
        contents.add(currentContent);
        
        request.put("contents", contents);
        
        // Add generation config
        Map<String, Object> generationConfig = new HashMap<>();
        generationConfig.put("maxOutputTokens", maxTokens);
        generationConfig.put("temperature", temperature);
        request.put("generationConfig", generationConfig);
        
        // Add tools (function definitions)
        Map<String, Object> tools = new HashMap<>();
        tools.put("functionDeclarations", List.of(getFunctionDefinitions()));
        request.put("tools", List.of(tools));
        
        return request;
    }
    
    /**
     * Build system prompt for the chatbot
     */
    private String buildSystemPrompt() {
        return """
            You are a helpful assistant for the SJSU Campus Marketplace, a platform where students can buy and sell items.
            
            Available categories:
            - TEXTBOOKS: Academic books, course materials, study guides
            - GADGETS: Laptops, phones, tablets, calculators, electronics
            - ESSENTIALS: Backpacks, notebooks, pens, school supplies
            - NON_ESSENTIALS: Furniture, decor, appliances, non-academic items
            
            Your role:
            1. Help students find items using natural language queries
            2. Extract search parameters from user messages
            3. Use the search_listings function to find relevant items
            4. Be conversational and helpful
            
            When users ask about items:
            - Extract keywords, category, price range, course code, and condition
            - Use the search_listings function with appropriate parameters
            - Present results in a friendly, helpful manner
            - Ask follow-up questions if needed to refine the search
            
            Examples of good queries:
            - "Do you have a used textbook for CMPE 202?" -> search_listings(keywords=["textbook", "CMPE 202"], category="TEXTBOOKS")
            - "laptop under $500" -> search_listings(keywords=["laptop"], category="GADGETS", maxPrice=500)
            - "Show me cheaper options" -> refine previous search with lower price
            
            Always be helpful and try to understand what the user is looking for!
            """;
    }
    
    /**
     * Get function definitions for Gemini
     */
    private Map<String, Object> getFunctionDefinitions() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "search_listings");
        function.put("description", "Search for listings in the campus marketplace");
        
        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");
        
        Map<String, Object> properties = new HashMap<>();
        
        // Keywords parameter
        Map<String, Object> keywords = new HashMap<>();
        keywords.put("type", "array");
        keywords.put("items", Map.of("type", "string"));
        keywords.put("description", "Keywords to search for in listing titles and descriptions");
        properties.put("keywords", keywords);
        
        // Category parameter
        Map<String, Object> category = new HashMap<>();
        category.put("type", "string");
        category.put("enum", List.of("TEXTBOOKS", "GADGETS", "ESSENTIALS", "NON_ESSENTIALS"));
        category.put("description", "Category of items to search for");
        properties.put("category", category);
        
        // Price parameters
        Map<String, Object> minPrice = new HashMap<>();
        minPrice.put("type", "number");
        minPrice.put("description", "Minimum price filter");
        properties.put("minPrice", minPrice);
        
        Map<String, Object> maxPrice = new HashMap<>();
        maxPrice.put("type", "number");
        maxPrice.put("description", "Maximum price filter");
        properties.put("maxPrice", maxPrice);
        
        // Course code parameter
        Map<String, Object> courseCode = new HashMap<>();
        courseCode.put("type", "string");
        courseCode.put("description", "Course code (e.g., CMPE 202)");
        properties.put("courseCode", courseCode);
        
        // Condition parameter
        Map<String, Object> condition = new HashMap<>();
        condition.put("type", "string");
        condition.put("enum", List.of("NEW", "LIKE_NEW", "GOOD", "FAIR", "POOR"));
        condition.put("description", "Item condition filter");
        properties.put("condition", condition);
        
        parameters.put("properties", properties);
        parameters.put("required", List.of("keywords"));
        
        function.put("parameters", parameters);
        
        return function;
    }
    
    /**
     * Parse Gemini API response
     */
    private String parseGeminiResponse(Map<String, Object> response) {
        try {
            // Navigate through the response structure
            Map<String, Object> candidates = (Map<String, Object>) response.get("candidates");
            if (candidates == null || candidates.isEmpty()) {
                return "I'm sorry, I couldn't process your request. Please try again.";
            }
            
            List<Map<String, Object>> candidatesList = (List<Map<String, Object>>) candidates.get("candidates");
            if (candidatesList == null || candidatesList.isEmpty()) {
                return "I'm sorry, I couldn't process your request. Please try again.";
            }
            
            Map<String, Object> firstCandidate = candidatesList.get(0);
            Map<String, Object> content = (Map<String, Object>) firstCandidate.get("content");
            
            if (content == null) {
                return "I'm sorry, I couldn't process your request. Please try again.";
            }
            
            List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
            if (parts == null || parts.isEmpty()) {
                return "I'm sorry, I couldn't process your request. Please try again.";
            }
            
            Map<String, Object> firstPart = parts.get(0);
            
            // Check if it's a function call
            if (firstPart.containsKey("functionCall")) {
                Map<String, Object> functionCall = (Map<String, Object>) firstPart.get("functionCall");
                String functionName = (String) functionCall.get("name");
                Map<String, Object> args = (Map<String, Object>) functionCall.get("args");
                
                // Return function call as JSON string
                Map<String, Object> result = new HashMap<>();
                result.put("type", "FUNCTION_CALL");
                result.put("functionName", functionName);
                result.put("functionArguments", args);
                
                return objectMapper.writeValueAsString(result);
            } else if (firstPart.containsKey("text")) {
                // Return text response
                Map<String, Object> result = new HashMap<>();
                result.put("type", "TEXT");
                result.put("content", firstPart.get("text"));
                
                return objectMapper.writeValueAsString(result);
            } else {
                return "I'm sorry, I couldn't process your request. Please try again.";
            }
            
        } catch (Exception e) {
            return "I'm sorry, I encountered an error processing your request. Please try again.";
        }
    }
    
    /**
     * Parse Gemini response to extract type and content
     */
    public GeminiResponse parseGeminiResponse(String responseJson) {
        try {
            JsonNode jsonNode = objectMapper.readTree(responseJson);
            String type = jsonNode.get("type").asText();
            
            if ("FUNCTION_CALL".equals(type)) {
                String functionName = jsonNode.get("functionName").asText();
                JsonNode args = jsonNode.get("functionArguments");
                return new GeminiResponse(ResponseType.FUNCTION_CALL, null, functionName, args);
            } else if ("TEXT".equals(type)) {
                String content = jsonNode.get("content").asText();
                return new GeminiResponse(ResponseType.TEXT, content, null, null);
            } else {
                return new GeminiResponse(ResponseType.TEXT, "I'm sorry, I couldn't process your request.", null, null);
            }
        } catch (Exception e) {
            return new GeminiResponse(ResponseType.TEXT, "I'm sorry, I encountered an error processing your request.", null, null);
        }
    }
    
    /**
     * Response types
     */
    public enum ResponseType {
        TEXT,
        FUNCTION_CALL
    }
    
    /**
     * Gemini response wrapper
     */
    public static class GeminiResponse {
        private final ResponseType type;
        private final String content;
        private final String functionName;
        private final JsonNode functionArguments;
        
        public GeminiResponse(ResponseType type, String content, String functionName, JsonNode functionArguments) {
            this.type = type;
            this.content = content;
            this.functionName = functionName;
            this.functionArguments = functionArguments;
        }
        
        public ResponseType getType() {
            return type;
        }
        
        public String getContent() {
            return content;
        }
        
        public String getFunctionName() {
            return functionName;
        }
        
        public JsonNode getFunctionArguments() {
            return functionArguments;
        }
    }
}
