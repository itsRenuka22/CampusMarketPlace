package com.campusmarketplace.service;

import com.theokanning.openai.completion.chat.ChatCompletionRequest;
import com.theokanning.openai.completion.chat.ChatMessage;
import com.theokanning.openai.completion.chat.ChatMessageRole;
import com.theokanning.openai.service.OpenAiService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;

@Service
public class AIAssistantService {
    
    @Value("${openai.api-key}")
    private String apiKey;
    
    private OpenAiService openAiService;
    
    public String generateResponse(String userMessage, String context) {
        try {
            if (openAiService == null) {
                openAiService = new OpenAiService(apiKey, Duration.ofSeconds(30));
            }
            
            String systemPrompt = "You are an AI shopping assistant for a campus marketplace. " +
                    "Help users find items, provide shopping advice, and answer questions about listings. " +
                    "Be helpful, friendly, and concise. " +
                    "Context: " + context;
            
            ChatMessage systemMessage = new ChatMessage(ChatMessageRole.SYSTEM.value(), systemPrompt);
            ChatMessage userChatMessage = new ChatMessage(ChatMessageRole.USER.value(), userMessage);
            
            ChatCompletionRequest completionRequest = ChatCompletionRequest.builder()
                    .model("gpt-3.5-turbo")
                    .messages(List.of(systemMessage, userChatMessage))
                    .maxTokens(200)
                    .temperature(0.7)
                    .build();
            
            return openAiService.createChatCompletion(completionRequest)
                    .getChoices()
                    .get(0)
                    .getMessage()
                    .getContent();
                    
        } catch (Exception e) {
            return "I'm sorry, I'm having trouble processing your request right now. Please try again later.";
        }
    }
    
    public String generateSearchSuggestions(String query) {
        try {
            if (openAiService == null) {
                openAiService = new OpenAiService(apiKey, Duration.ofSeconds(30));
            }
            
            String systemPrompt = "You are a search assistant for a campus marketplace. " +
                    "Based on the user's query, suggest relevant search terms and categories. " +
                    "Return 3-5 suggestions in a simple list format.";
            
            ChatMessage systemMessage = new ChatMessage(ChatMessageRole.SYSTEM.value(), systemPrompt);
            ChatMessage userChatMessage = new ChatMessage(ChatMessageRole.USER.value(), 
                    "User is searching for: " + query);
            
            ChatCompletionRequest completionRequest = ChatCompletionRequest.builder()
                    .model("gpt-3.5-turbo")
                    .messages(List.of(systemMessage, userChatMessage))
                    .maxTokens(150)
                    .temperature(0.5)
                    .build();
            
            return openAiService.createChatCompletion(completionRequest)
                    .getChoices()
                    .get(0)
                    .getMessage()
                    .getContent();
                    
        } catch (Exception e) {
            return "Here are some popular categories: Textbooks, Electronics, Furniture, Clothing, Entertainment";
        }
    }
}
