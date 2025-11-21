# Campus Marketplace AI Chatbot

An intelligent conversational AI assistant powered by Google Gemini that helps SJSU students find items in the Campus Marketplace.

## Architecture Overview

The chatbot implements a **state machine pattern** with 8 distinct conversation states, enabling natural and contextual conversations.

## Conversation States

```
┌─────────────────────────────────────────────────┐
│ 1. GREETING        - Initial welcome state      │
│ 2. UNDERSTANDING   - Query processing           │
│ 3. GATHERING       - Clarification needed       │
│ 4. SEARCHING       - Executing search           │
│ 5. PRESENTING      - Showing results            │
│ 6. REFINING        - Filtering/sorting          │
│ 7. ASSISTING       - Help with next steps       │
│ 8. CLOSING         - Ending conversation        │
└─────────────────────────────────────────────────┘
```

### State Transitions

| From State | User Action | To State |
|------------|-------------|----------|
| GREETING | "Find laptops" | SEARCHING → PRESENTING |
| PRESENTING | "Show cheaper" | REFINING |
| PRESENTING | "How to contact seller?" | ASSISTING |
| Any | "Thanks, bye" | CLOSING |
| Any | Unclear query | GATHERING |

## Components

### Core Services

| File | Description |
|------|-------------|
| `service/GeminiService.java` | Google Gemini API integration with function calling |
| `service/ChatbotServiceAI.java` | Main chatbot logic and state machine |
| `service/ListingSearchService.java` | Database search operations |
| `service/ChatbotContextService.java` | Conversation context management |

### Controllers

| File | Description |
|------|-------------|
| `controller/ChatbotController.java` | REST API endpoints for chatbot |

### Entities

| File | Description |
|------|-------------|
| `entity/ChatbotConversation.java` | Conversation state and context |
| `entity/ChatbotMessage.java` | Individual messages with metadata |
| `entity/ChatbotQueryAnalytics.java` | Usage analytics tracking |

### DTOs

| File | Description |
|------|-------------|
| `dto/ChatbotRequest.java` | Incoming query structure |
| `dto/ChatbotResponse.java` | Response with results and suggestions |
| `dto/ExtractedSearchParams.java` | Parsed search parameters |

## AI Function Calling

The chatbot uses Gemini's function calling capability with these functions:

### 1. `search_listings`
Searches marketplace based on extracted criteria.
```json
{
  "keywords": ["laptop"],
  "category": "GADGETS",
  "maxPrice": 500,
  "condition": "GOOD"
}
```

### 2. `greeting_response`
Handles greetings with appropriate welcome messages.

### 3. `clarification_needed`
Asks clarifying questions for vague queries.

### 4. `refine_search`
Filters or sorts previous search results.
```json
{
  "refinement_type": "filter_price",
  "new_max_price": 300
}
```

### 5. `assist_action`
Helps with next steps like contacting sellers.
```json
{
  "action_type": "contact_seller"
}
```

### 6. `end_conversation`
Gracefully closes the conversation.

## API Endpoints

### Send Query
```bash
POST /api/chatbot/query
Content-Type: application/json

{
  "message": "Find me a laptop under $500",
  "sessionId": "session-123",
  "userId": "user-001"
}
```

### Response
```json
{
  "message": "I found 3 items matching your search:",
  "sessionId": "session-123",
  "conversationState": "PRESENTING_RESULTS",
  "results": [...],
  "suggestions": ["Show cheaper", "Filter by condition"],
  "searchMetadata": {
    "category": "GADGETS",
    "maxPrice": 500,
    "totalResults": 3
  }
}
```

### Other Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chatbot/conversations/new` | Create new conversation |
| GET | `/api/chatbot/conversations/{sessionId}` | Get conversation history |
| DELETE | `/api/chatbot/conversations/{sessionId}` | Clear conversation |
| GET | `/api/chatbot/health` | Health check |
| GET | `/api/chatbot/ai-status` | Check AI availability |
| GET | `/api/chatbot/suggestions` | Get default suggestions |
| POST | `/api/chatbot/analytics/click` | Track listing clicks |

## Configuration

### application.yml
```yaml
gemini:
  api-key: ${GEMINI_API_KEY:}
  model: ${GEMINI_MODEL:gemini-2.0-flash}
  max-tokens: ${GEMINI_MAX_TOKENS:1024}
  temperature: ${GEMINI_TEMPERATURE:0.7}

chatbot:
  max-history-messages: 10
  session-timeout-minutes: 60
  max-results-per-search: 5
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Google Gemini API key | Required |
| `GEMINI_MODEL` | Model to use | gemini-2.0-flash |
| `CHATBOT_LOG_LEVEL` | Logging level | DEBUG |

## Database Schema

### chatbot_conversations
- `id` (UUID) - Primary key
- `session_id` (VARCHAR) - Unique session identifier
- `user_id` (UUID) - Optional user reference
- `current_state` (VARCHAR) - Current conversation state
- `context_data` (JSONB) - Search context and preferences
- `created_at`, `updated_at` (TIMESTAMP)

### chatbot_messages
- `id` (UUID) - Primary key
- `conversation_id` (UUID) - FK to conversations
- `role` (VARCHAR) - USER, ASSISTANT, SYSTEM
- `content` (TEXT) - Message content
- `metadata` (JSONB) - Search results, suggestions
- `created_at` (TIMESTAMP)

### chatbot_query_analytics
- `id` (UUID) - Primary key
- `session_id` (VARCHAR) - Session reference
- `query` (TEXT) - User query
- `category`, `keywords` (JSONB) - Extracted parameters
- `results_count` (INTEGER) - Number of results
- `clicked_listing` (UUID) - FK if user clicked result

## Features

### Conversation Persistence
- Messages saved to database
- Context preserved across requests
- History available for context window

### Fallback Handling
- Keyword extraction when AI unavailable
- Default suggestions for errors
- Graceful degradation

### Analytics
- Query tracking
- Click-through rates
- Search success metrics

### Search Capabilities
- Full-text search on title/description
- Category filtering
- Price range filtering
- Condition filtering
- Course code matching (for textbooks)

## Example Conversations

### Basic Search
```
User: "Find me a calculus textbook"
Bot: "I found 2 textbooks matching your search..."
     [Shows listing cards]
     Suggestions: ["Show newer editions", "Filter by price"]
```

### Refinement
```
User: "Show me only items under $50"
Bot: "Here are the results with your price filter applied:"
     [Shows filtered results]
```

### Assistance
```
User: "How do I contact the seller?"
Bot: "To contact a seller:
      1. Click on the item
      2. You'll see the seller's profile
      3. Use the message button..."
```

### Closing
```
User: "Thanks, that's all I need"
Bot: "Great! I'm glad I could help. Good luck with your purchase!"
```

## Development

### Adding New Functions
1. Define function schema in `GeminiService.getXxxFunction()`
2. Add to function list in `buildFunctionCallingRequest()`
3. Handle in `ChatbotServiceAI.handleFunctionCall()`
4. Set appropriate conversation state

### Testing
```bash
# Health check
curl http://localhost:8080/api/chatbot/health

# AI status
curl http://localhost:8080/api/chatbot/ai-status

# Test query
curl -X POST http://localhost:8080/api/chatbot/query \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello", "sessionId": "test-123"}'
```

## Dependencies

- Spring Boot 3.2.0
- Spring Data JPA
- PostgreSQL with JSONB support
- Hypersistence Utils (for JSONB mapping)
- Jackson for JSON processing
- Spring WebSocket (for future real-time features)

## Future Enhancements

- [ ] Real-time streaming responses
- [ ] Voice input support
- [ ] Multi-language support
- [ ] Personalized recommendations based on history
- [ ] Integration with user favorites/watchlist
- [ ] Price alert notifications
