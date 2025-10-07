package com.campusmarketplace.controller;

import com.campusmarketplace.service.AIAssistantService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AIAssistantController {
    
    @Autowired
    private AIAssistantService aiAssistantService;
    
    @PostMapping("/chat")
    public ResponseEntity<Map<String, String>> chat(@RequestBody Map<String, String> request) {
        String message = request.get("message");
        String context = request.getOrDefault("context", "");
        
        String response = aiAssistantService.generateResponse(message, context);
        
        return ResponseEntity.ok(Map.of("response", response));
    }
    
    @GetMapping("/search-suggestions")
    public ResponseEntity<Map<String, String>> getSearchSuggestions(@RequestParam String query) {
        String suggestions = aiAssistantService.generateSearchSuggestions(query);
        
        return ResponseEntity.ok(Map.of("suggestions", suggestions));
    }
}
