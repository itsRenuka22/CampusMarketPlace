package com.campusmarketplace.chatbot.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
public class GeminiService {

    private static final Logger logger = LoggerFactory.getLogger(GeminiService.class);

    @Value("${gemini.api-key:}")
    private String apiKey;

    @Value("${gemini.model:gemini-1.5-flash}")
    private String model;

    @Value("${gemini.max-tokens:1024}")
    private int maxTokens;

    @Value("${gemini.temperature:0.7}")
    private double temperature;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    // Use v1beta API for function calling support
    private static final String GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s";

    public GeminiService() {
        this.restTemplate = new RestTemplate();
        this.objectMapper = new ObjectMapper();
    }

    /**
     * Check if Gemini API is available
     */
    public boolean isAvailable() {
        return apiKey != null && !apiKey.trim().isEmpty();
    }

    /**
     * Generate a conversational response using Gemini
     */
    public String generateResponse(String userMessage, List<Map<String, String>> conversationHistory) {
        if (!isAvailable()) {
            logger.warn("Gemini API key not configured, using fallback");
            return null;
        }

        try {
            String url = String.format(GEMINI_API_URL, model, apiKey);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            Map<String, Object> requestBody = buildConversationalRequest(userMessage, conversationHistory);

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);

            logger.debug("Sending request to Gemini API");
            ResponseEntity<String> response = restTemplate.postForEntity(url, request, String.class);

            if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
                return parseTextResponse(response.getBody());
            } else {
                logger.error("Gemini API returned error status: {}", response.getStatusCode());
                return null;
            }

        } catch (Exception e) {
            logger.error("Error calling Gemini API: {}", e.getMessage());
            return null;
        }
    }

    /**
     * Call Gemini API with function calling capabilities for search extraction
     */
    public GeminiResponse callGeminiWithFunctions(String message, List<Map<String, String>> history) {
        if (!isAvailable()) {
            logger.warn("Gemini API key not configured, using fallback extraction");
            return fallbackToKeywordExtraction(message);
        }

        try {
            String url = String.format(GEMINI_API_URL, model, apiKey);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            Map<String, Object> requestBody = buildFunctionCallingRequest(message, history);

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);

            logger.debug("Sending function calling request to Gemini API");
            ResponseEntity<String> response = restTemplate.postForEntity(url, request, String.class);

            if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
                return parseFunctionResponse(response.getBody());
            } else {
                logger.error("Gemini API returned error status: {}", response.getStatusCode());
                return fallbackToKeywordExtraction(message);
            }

        } catch (Exception e) {
            logger.error("Error calling Gemini API with functions: {}", e.getMessage());
            return fallbackToKeywordExtraction(message);
        }
    }

    /**
     * Build request for conversational response
     */
    private Map<String, Object> buildConversationalRequest(String message, List<Map<String, String>> history) {
        Map<String, Object> request = new HashMap<>();

        List<Map<String, Object>> contents = new ArrayList<>();

        // Add conversation history
        if (history != null && !history.isEmpty()) {
            int startIndex = Math.max(0, history.size() - 10);
            for (int i = startIndex; i < history.size(); i++) {
                Map<String, String> msg = history.get(i);
                Map<String, Object> content = new HashMap<>();
                content.put("role", "user".equals(msg.get("role")) ? "user" : "model");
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

        // Add system instruction
        Map<String, Object> systemInstruction = new HashMap<>();
        systemInstruction.put("parts", List.of(Map.of("text", buildConversationalSystemPrompt())));
        request.put("systemInstruction", systemInstruction);

        // Add generation config
        Map<String, Object> generationConfig = new HashMap<>();
        generationConfig.put("maxOutputTokens", maxTokens);
        generationConfig.put("temperature", temperature);
        request.put("generationConfig", generationConfig);

        return request;
    }

    /**
     * Build request with function calling
     */
    private Map<String, Object> buildFunctionCallingRequest(String message, List<Map<String, String>> history) {
        Map<String, Object> request = new HashMap<>();

        List<Map<String, Object>> contents = new ArrayList<>();

        // Add conversation history
        if (history != null && !history.isEmpty()) {
            int startIndex = Math.max(0, history.size() - 6);
            for (int i = startIndex; i < history.size(); i++) {
                Map<String, String> msg = history.get(i);
                Map<String, Object> content = new HashMap<>();
                content.put("role", "user".equals(msg.get("role")) ? "user" : "model");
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

        // Add system instruction
        Map<String, Object> systemInstruction = new HashMap<>();
        systemInstruction.put("parts", List.of(Map.of("text", buildFunctionCallingSystemPrompt())));
        request.put("systemInstruction", systemInstruction);

        // Add generation config
        Map<String, Object> generationConfig = new HashMap<>();
        generationConfig.put("maxOutputTokens", maxTokens);
        generationConfig.put("temperature", 0.3); // Lower temperature for function calling
        request.put("generationConfig", generationConfig);

        // Add tools (function definitions)
        Map<String, Object> tools = new HashMap<>();
        tools.put("functionDeclarations", List.of(
            getSearchFunction(),
            getGreetingFunction(),
            getClarificationFunction(),
            getRefineSearchFunction(),
            getAssistActionFunction(),
            getEndConversationFunction()
        ));
        request.put("tools", List.of(tools));

        // Configure tool usage
        Map<String, Object> toolConfig = new HashMap<>();
        toolConfig.put("functionCallingConfig", Map.of("mode", "AUTO"));
        request.put("toolConfig", toolConfig);

        return request;
    }

    /**
     * System prompt for conversational responses
     */
    private String buildConversationalSystemPrompt() {
        return """
            You are a friendly and helpful assistant for the SJSU Campus Marketplace, a platform where students buy and sell items.

            Your personality:
            - Friendly, helpful, and conversational
            - Knowledgeable about campus life and student needs
            - Concise but informative in responses

            Guidelines:
            - Keep responses brief (2-3 sentences max for general conversation)
            - Be helpful in guiding users to find what they need
            - If asked about non-marketplace topics, politely redirect to marketplace functionality
            - Use natural, conversational language
            - Don't use markdown formatting - just plain text
            """;
    }

    /**
     * System prompt for function calling
     */
    private String buildFunctionCallingSystemPrompt() {
        return """
            You are an AI assistant for the SJSU Campus Marketplace that helps students find items to buy.

            Your task is to analyze user messages and determine the appropriate action:

            1. For GREETINGS (hi, hello, hey, good morning, etc.):
               - Use the greeting_response function

            2. For SEARCH QUERIES (looking for items, asking about products):
               - Use the search_listings function
               - Extract: keywords, category, price range, condition, course code

            3. For UNCLEAR or AMBIGUOUS requests:
               - Use the clarification_needed function
               - Ask specific questions to understand what they want

            4. For REFINING RESULTS (after showing search results):
               - Use refine_search when user wants to filter, sort, or narrow down results
               - Examples: "show cheaper ones", "only new items", "sort by price"

            5. For NEXT STEPS (after viewing results):
               - Use assist_action when user wants to take action on items
               - Examples: "how do I contact the seller?", "tell me more about this item", "compare these"

            6. For ENDING CONVERSATION:
               - Use end_conversation when user indicates they're done
               - Examples: "thanks, bye", "that's all", "I found what I need"

            Available categories: textbooks, electronics, furniture, clothing, entertainment, sports
            Conditions: NEW, LIKE_NEW, GOOD, FAIR, POOR

            Category mapping:
            - textbooks: books, textbooks, manuals, course materials, academic texts
            - electronics: laptops, computers, phones, tablets, gadgets, tech devices
            - furniture: desks, chairs, tables, beds, sofas, home furnishings
            - clothing: clothes, apparel, shirts, pants, shoes, accessories
            - entertainment: games, gaming consoles, board games, music instruments, entertainment items
            - sports: sports equipment, outdoor gear, bikes, exercise equipment, athletic items

            Price extraction:
            - Extract exact prices: "$500", "500 dollars"
            - Extract ranges: "$100 to $500", "between $50 and $200"
            - Extract limits: "under $500", "below $300", "less than $100", "up to $200"
            - Extract minimums: "over $50", "above $100", "more than $200", "at least $50"
            - Extract approximate: "around $100", "about $200" (use ±20% range)
            - Extract free items: "free", "free items", "zero dollars", "$0" → set maxPrice=0, minPrice=0

            Examples:
            - "Do you have a used textbook for CMPE 202?" → search_listings with keywords=["textbook"], courseCode="CMPE202", condition="GOOD"
            - "laptop under $500" → search_listings with keywords=["laptop"], category="electronics", maxPrice=500
            - "show me furniture between $50 and $200" → search_listings with keywords=["furniture"], category="furniture", minPrice=50, maxPrice=200
            - "entertainment items around $100" → search_listings with category="entertainment", minPrice=80, maxPrice=120
            - "show me free items" → search_listings with maxPrice=0, minPrice=0
            - "free textbooks" → search_listings with keywords=["textbook"], maxPrice=0, minPrice=0
            - "hello" → greeting_response
            - "stuff" → clarification_needed (too vague)
            - "show me only items under $100" → refine_search with refinement_type="filter_price", new_max_price=100
            - "how do I message the seller?" → assist_action with action_type="contact_seller"
            - "thanks, that's all I need" → end_conversation with closing_type="found_item"

            Context awareness:
            - Remember previous search parameters from conversation history
            - If user says "cheaper ones" or "lower price", refine the previous search with lower maxPrice
            - If user says "different category", suggest alternative categories
            - If user asks to "filter by price", use refine_search with price filters
            - Maintain conversation context to provide better suggestions

            Always use the most appropriate function based on user intent and conversation context.
            """;
    }

    /**
     * Search function definition
     */
    private Map<String, Object> getSearchFunction() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "search_listings");
        function.put("description", "Search for items in the campus marketplace based on user criteria");

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");

        Map<String, Object> properties = new HashMap<>();

        // Keywords
        Map<String, Object> keywords = new HashMap<>();
        keywords.put("type", "array");
        keywords.put("items", Map.of("type", "string"));
        keywords.put("description", "Search keywords extracted from the user query");
        properties.put("keywords", keywords);

        // Category
        Map<String, Object> category = new HashMap<>();
        category.put("type", "string");
        category.put("enum", List.of("textbooks", "electronics", "furniture", "clothing", "entertainment", "sports"));
        category.put("description", "Item category: textbooks, electronics, furniture, clothing, entertainment, or sports");
        properties.put("category", category);

        // Price range
        properties.put("minPrice", Map.of("type", "number", "description", "Minimum price filter"));
        properties.put("maxPrice", Map.of("type", "number", "description", "Maximum price filter"));

        // Course code
        properties.put("courseCode", Map.of("type", "string", "description", "Course code for textbooks (e.g., CMPE202)"));

        // Condition
        Map<String, Object> condition = new HashMap<>();
        condition.put("type", "string");
        condition.put("enum", List.of("NEW", "LIKE_NEW", "GOOD", "FAIR", "POOR"));
        condition.put("description", "Item condition preference");
        properties.put("condition", condition);

        parameters.put("properties", properties);
        parameters.put("required", List.of("keywords"));

        function.put("parameters", parameters);
        return function;
    }

    /**
     * Greeting function definition
     */
    private Map<String, Object> getGreetingFunction() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "greeting_response");
        function.put("description", "Respond to user greetings with a friendly welcome message");

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");
        parameters.put("properties", Map.of(
            "greeting_type", Map.of(
                "type", "string",
                "enum", List.of("hello", "morning", "afternoon", "evening", "general"),
                "description", "Type of greeting to respond with"
            )
        ));
        parameters.put("required", List.of("greeting_type"));

        function.put("parameters", parameters);
        return function;
    }

    /**
     * Clarification function definition
     */
    private Map<String, Object> getClarificationFunction() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "clarification_needed");
        function.put("description", "Request more information when the user query is unclear or too vague");

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");
        parameters.put("properties", Map.of(
            "question", Map.of(
                "type", "string",
                "description", "A specific question to ask the user for clarification"
            ),
            "suggestions", Map.of(
                "type", "array",
                "items", Map.of("type", "string"),
                "description", "Example suggestions to help the user"
            )
        ));
        parameters.put("required", List.of("question"));

        function.put("parameters", parameters);
        return function;
    }

    /**
     * Refine search function definition - for adjusting previous search results
     */
    private Map<String, Object> getRefineSearchFunction() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "refine_search");
        function.put("description", "Refine or filter previous search results based on new criteria");

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");

        Map<String, Object> properties = new HashMap<>();

        properties.put("refinement_type", Map.of(
            "type", "string",
            "enum", List.of("filter_price", "filter_condition", "filter_category", "sort_results", "narrow_keywords"),
            "description", "Type of refinement to apply"
        ));
        properties.put("new_max_price", Map.of("type", "number", "description", "New maximum price limit"));
        properties.put("new_min_price", Map.of("type", "number", "description", "New minimum price limit"));
        properties.put("new_condition", Map.of(
            "type", "string",
            "enum", List.of("NEW", "LIKE_NEW", "GOOD", "FAIR", "POOR"),
            "description", "Filter by condition"
        ));
        properties.put("sort_by", Map.of(
            "type", "string",
            "enum", List.of("price_low", "price_high", "newest", "relevance"),
            "description", "Sort results by"
        ));
        properties.put("additional_keywords", Map.of(
            "type", "array",
            "items", Map.of("type", "string"),
            "description", "Additional keywords to narrow search"
        ));

        parameters.put("properties", properties);
        parameters.put("required", List.of("refinement_type"));

        function.put("parameters", parameters);
        return function;
    }

    /**
     * Assist action function definition - for helping with next steps
     */
    private Map<String, Object> getAssistActionFunction() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "assist_action");
        function.put("description", "Help user with next steps like contacting seller, viewing details, or comparing items");

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");

        Map<String, Object> properties = new HashMap<>();

        properties.put("action_type", Map.of(
            "type", "string",
            "enum", List.of("view_details", "contact_seller", "compare_items", "save_item", "share_item", "ask_question"),
            "description", "Type of action to assist with"
        ));
        properties.put("listing_id", Map.of("type", "string", "description", "ID of the listing to act on"));
        properties.put("question", Map.of("type", "string", "description", "Question about the item or process"));

        parameters.put("properties", properties);
        parameters.put("required", List.of("action_type"));

        function.put("parameters", parameters);
        return function;
    }

    /**
     * End conversation function definition
     */
    private Map<String, Object> getEndConversationFunction() {
        Map<String, Object> function = new HashMap<>();
        function.put("name", "end_conversation");
        function.put("description", "End or close the conversation when user indicates they are done");

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("type", "object");

        Map<String, Object> properties = new HashMap<>();

        properties.put("closing_type", Map.of(
            "type", "string",
            "enum", List.of("found_item", "will_return", "just_browsing", "need_help_later"),
            "description", "Type of conversation closing"
        ));
        properties.put("feedback", Map.of("type", "string", "description", "Optional user feedback"));

        parameters.put("properties", properties);
        parameters.put("required", List.of("closing_type"));

        function.put("parameters", parameters);
        return function;
    }

    /**
     * Parse text response from Gemini
     */
    private String parseTextResponse(String responseJson) {
        try {
            JsonNode root = objectMapper.readTree(responseJson);
            JsonNode candidates = root.get("candidates");

            if (candidates != null && candidates.isArray() && candidates.size() > 0) {
                JsonNode content = candidates.get(0).get("content");
                if (content != null) {
                    JsonNode parts = content.get("parts");
                    if (parts != null && parts.isArray() && parts.size() > 0) {
                        JsonNode text = parts.get(0).get("text");
                        if (text != null) {
                            return text.asText();
                        }
                    }
                }
            }

            logger.warn("Could not parse text from Gemini response");
            return null;
        } catch (Exception e) {
            logger.error("Error parsing Gemini text response: {}", e.getMessage());
            return null;
        }
    }

    /**
     * Parse function calling response from Gemini
     */
    private GeminiResponse parseFunctionResponse(String responseJson) {
        try {
            JsonNode root = objectMapper.readTree(responseJson);
            JsonNode candidates = root.get("candidates");

            if (candidates == null || !candidates.isArray() || candidates.size() == 0) {
                logger.warn("No candidates in Gemini response");
                return new GeminiResponse(ResponseType.TEXT, "I couldn't understand that. Could you rephrase?", null, null);
            }

            JsonNode content = candidates.get(0).get("content");
            if (content == null) {
                return new GeminiResponse(ResponseType.TEXT, "I couldn't process that request.", null, null);
            }

            JsonNode parts = content.get("parts");
            if (parts == null || !parts.isArray() || parts.size() == 0) {
                return new GeminiResponse(ResponseType.TEXT, "I couldn't process that request.", null, null);
            }

            JsonNode firstPart = parts.get(0);

            // Check for function call
            if (firstPart.has("functionCall")) {
                JsonNode functionCall = firstPart.get("functionCall");
                String functionName = functionCall.get("name").asText();
                JsonNode args = functionCall.get("args");

                logger.debug("Gemini returned function call: {}", functionName);
                return new GeminiResponse(ResponseType.FUNCTION_CALL, null, functionName, args);
            }

            // Check for text response
            if (firstPart.has("text")) {
                String text = firstPart.get("text").asText();
                return new GeminiResponse(ResponseType.TEXT, text, null, null);
            }

            return new GeminiResponse(ResponseType.TEXT, "I'm not sure how to help with that.", null, null);

        } catch (Exception e) {
            logger.error("Error parsing Gemini function response: {}", e.getMessage());
            return new GeminiResponse(ResponseType.TEXT, "I encountered an error. Please try again.", null, null);
        }
    }

    /**
     * Fallback method when Gemini API is not available
     */
    private GeminiResponse fallbackToKeywordExtraction(String message) {
        String lowerMessage = message.toLowerCase().trim();

        // Check for greetings
        if (isGreeting(lowerMessage)) {
            return new GeminiResponse(ResponseType.FUNCTION_CALL, null, "greeting_response",
                objectMapper.valueToTree(Map.of("greeting_type", "general")));
        }

        // Extract keywords
        String[] words = lowerMessage.split("\\s+");
        List<String> keywords = new ArrayList<>();

        for (String word : words) {
            if (word.length() > 2 && !isStopWord(word)) {
                keywords.add(word);
            }
        }

        if (keywords.isEmpty()) {
            return new GeminiResponse(ResponseType.FUNCTION_CALL, null, "clarification_needed",
                objectMapper.valueToTree(Map.of(
                    "question", "What kind of item are you looking for?",
                    "suggestions", List.of("Textbooks", "Electronics", "Furniture", "School supplies")
                )));
        }

        // Build function arguments
        Map<String, Object> functionArgs = new HashMap<>();
        functionArgs.put("keywords", keywords);

        // Infer category
        String category = inferCategoryFromKeywords(keywords);
        if (category != null) {
            functionArgs.put("category", category);
        }

        // Extract price
        Double maxPrice = extractPrice(lowerMessage);
        if (maxPrice != null) {
            functionArgs.put("maxPrice", maxPrice);
        }

        return new GeminiResponse(ResponseType.FUNCTION_CALL, null, "search_listings",
            objectMapper.valueToTree(functionArgs));
    }

    private boolean isGreeting(String message) {
        Set<String> greetings = Set.of("hi", "hello", "hey", "greetings", "good morning",
            "good afternoon", "good evening", "howdy", "hola", "sup", "what's up");
        return greetings.stream().anyMatch(message::contains);
    }

    private boolean isStopWord(String word) {
        Set<String> stopWords = Set.of("a", "an", "and", "or", "but", "in", "on", "at", "to",
            "for", "of", "with", "by", "is", "are", "was", "were", "be", "been", "have",
            "has", "had", "do", "does", "did", "will", "would", "could", "should", "may",
            "might", "can", "the", "this", "that", "these", "those", "i", "you", "he",
            "she", "it", "we", "they", "me", "him", "her", "us", "them", "my", "your",
            "looking", "want", "need", "find", "get", "buy", "search", "show", "any");
        return stopWords.contains(word);
    }

    private String inferCategoryFromKeywords(List<String> keywords) {
        for (String keyword : keywords) {
            String lowerKeyword = keyword.toLowerCase();
            if (lowerKeyword.contains("textbook") || lowerKeyword.contains("book") || lowerKeyword.contains("study") || 
                lowerKeyword.contains("course") || lowerKeyword.contains("manual") || lowerKeyword.contains("guide")) {
                return "textbooks";
            } else if (lowerKeyword.contains("laptop") || lowerKeyword.contains("computer") || lowerKeyword.contains("phone") ||
                       lowerKeyword.contains("tablet") || lowerKeyword.contains("electronic") || lowerKeyword.contains("gadget") ||
                       lowerKeyword.contains("tech") || lowerKeyword.contains("device")) {
                return "electronics";
            } else if (lowerKeyword.contains("desk") || lowerKeyword.contains("chair") || lowerKeyword.contains("furniture") ||
                       lowerKeyword.contains("lamp") || lowerKeyword.contains("decor") || lowerKeyword.contains("sofa") ||
                       lowerKeyword.contains("couch") || lowerKeyword.contains("table") || lowerKeyword.contains("bed")) {
                return "furniture";
            } else if (lowerKeyword.contains("clothing") || lowerKeyword.contains("clothes") || lowerKeyword.contains("shirt") ||
                       lowerKeyword.contains("pants") || lowerKeyword.contains("jeans") || lowerKeyword.contains("shoes") ||
                       lowerKeyword.contains("apparel") || lowerKeyword.contains("jacket")) {
                return "clothing";
            } else if (lowerKeyword.contains("game") || lowerKeyword.contains("gaming") || lowerKeyword.contains("console") ||
                       lowerKeyword.contains("entertainment") || lowerKeyword.contains("music") || lowerKeyword.contains("instrument")) {
                return "entertainment";
            } else if (lowerKeyword.contains("sport") || lowerKeyword.contains("outdoor") || lowerKeyword.contains("bike") ||
                       lowerKeyword.contains("bicycle") || lowerKeyword.contains("exercise") || lowerKeyword.contains("gym")) {
                return "sports";
            }
        }
        return null;
    }

    private Double extractPrice(String message) {
        // Match patterns like "$500", "under 500", "below $500", "less than 500"
        java.util.regex.Pattern pattern = java.util.regex.Pattern.compile(
            "(?:under|below|less than|max|maximum|up to|\\$)\\s*\\$?(\\d+(?:\\.\\d{2})?)",
            java.util.regex.Pattern.CASE_INSENSITIVE);
        java.util.regex.Matcher matcher = pattern.matcher(message);

        if (matcher.find()) {
            try {
                return Double.parseDouble(matcher.group(1));
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return null;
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
