[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/kvgvOCnV)

MinutesofMeeting:

Meeting1
https://docs.google.com/document/d/1-xvOMQZEfBSRtnNtXUOIeOI5n8uILfW5P-PvSec_x_I/edit?tab=t.0#heading=h.xkd83hrtdq99

Meeting2
Discussed on Sprint Planning and requirement gathering.


# Campus Marketplace

A modern, responsive campus marketplace application built for SJSU students to buy and sell items safely within the university community.

## 🚀 Features

- **Smart Search & Filtering**: Real-time search with category filtering and price ranges
- **AI Shopping Assistant**: Intelligent chatbot powered by Google Gemini for natural language search
- **Secure Trading**: SJSU email verification and admin moderation
- **Real-time Messaging**: Direct communication between buyers and sellers
- **Responsive Design**: Works seamlessly on mobile, tablet, and desktop
- **Image Management**: Multiple photos per listing with drag-and-drop upload
- **User Dashboard**: Manage listings, messages, and account settings

## 🤖 AI Chatbot

The Campus Marketplace includes an intelligent AI chatbot that helps students find items through natural conversation.

### Features
- **Natural Language Search**: Ask questions like "Find me a laptop under $500" or "Do you have CMPE 202 textbooks?"
- **8-State Conversation Flow**: Greeting → Understanding → Gathering → Searching → Presenting → Refining → Assisting → Closing
- **Context-Aware**: Remembers conversation history and previous searches
- **Smart Suggestions**: Provides relevant follow-up actions and refinement options
- **Seller Assistance**: Helps with next steps like contacting sellers

### Usage Examples
```
User: "Hello"
Bot: "Welcome to Campus Marketplace! What are you looking for today?"

User: "Find laptops under $500"
Bot: "I found 3 items matching your search..." [Shows results]

User: "Show me only new condition"
Bot: "Here are items in new condition..." [Filtered results]

User: "How do I contact the seller?"
Bot: "To contact a seller: 1. Click on the item..." [Step-by-step help]
```

### Configuration
Set the `GEMINI_API_KEY` environment variable to enable AI features:
```bash
export GEMINI_API_KEY=your-api-key-here
```

For detailed chatbot documentation, see [Chatbot README](backend-java/src/main/java/com/campusmarketplace/chatbot/README.md).

## 🛠️ Tech Stack

### Frontend
- **React 18** with TypeScript
- **Vite** for fast development and building
- **Tailwind CSS** for styling
- **Wouter** for routing
- **Lucide React** for icons
- **React Query** for state management

### Backend
- **Java Spring Boot 3.2.0**
- **PostgreSQL 16** database
- **JPA/Hibernate** for ORM
- **Spring Security** for authentication
- **Google Gemini API** for AI chatbot
- **WebSocket** for real-time messaging

## 📦 Installation & Setup

### Prerequisites
- Node.js 18+ and npm
- Java 17+
- PostgreSQL 15+
- Git

### 1. Clone the Repository
```bash
git clone <repository-url>
cd <project-folder>
```

### 2. Docker
```bash
# First time (or after changing Dockerfiles/compose):
docker compose up -d --build

# Later runs (no image/compose changes):
docker compose up -d

# Open the app:
open http://localhost:3000

# The application will automatically create tables and insert sample data
```

The backend will start on `http://localhost:8080`
The frontend will start on `http://localhost:3000`

**Note**: To enable AI chatbot features, set the `GEMINI_API_KEY` environment variable before running docker-compose.

## 🔧 Configuration

### Environment Variables

#### Frontend
- `VITE_API_BASE_URL`: API base URL (default: http://localhost:8080/api)

#### Backend
- `DATABASE_URL`: Database connection URL
- `DATABASE_USERNAME`: Database username (default: postgres)
- `DATABASE_PASSWORD`: Database password (default: password)
- `GEMINI_API_KEY`: Google Gemini API key for AI chatbot
- `SERVER_PORT`: Server port (default: 8080)
- `CORS_ALLOWED_ORIGINS`: Allowed CORS origins

### Database Configuration
The application includes comprehensive sample data:
- **8 users** with realistic profiles and verification status
- **15 listings** across multiple categories (Textbooks, Electronics, Furniture, etc.)
- **10 conversation threads** between users
- **15 listing images** with proper associations

## 🧪 Testing

### Automated Testing
```bash
# Run comprehensive test suite
node test-application.js
```

### Manual Testing Checklist
- [ ] Navigation and routing
- [ ] Search and filtering functionality
- [ ] AI Assistant chat interface
- [ ] User registration and authentication
- [ ] Listing creation and management
- [ ] Real-time messaging
- [ ] Responsive design across devices

### API Testing
```bash
# Test key endpoints
curl "http://localhost:8080/api/listings"
curl "http://localhost:8080/api/listings/search/text?query=calculus"
curl -X POST "http://localhost:8080/api/ai/chat" \
  -H "Content-Type: application/json" \
  -d '{"message":"help me find textbooks","context":"user browsing marketplace"}'
```

## 📱 Usage

### For Buyers
1. **Browse Listings**: Use search and filters to find items
2. **AI Assistant**: Ask for recommendations and help
3. **Contact Sellers**: Message sellers directly about items
4. **Safe Trading**: All users are SJSU verified

### For Sellers
1. **Create Listings**: Upload photos and detailed descriptions
2. **Manage Inventory**: Track your listings from the dashboard
3. **Respond to Messages**: Communicate with potential buyers
4. **Update Status**: Mark items as sold when transactions complete

## 🔒 Security Features

- **SJSU Email Verification**: Only @sjsu.edu and @email.sjsu.edu emails allowed
- **Password Hashing**: BCrypt encryption for all passwords
- **JWT Authentication**: Secure token-based authentication
- **CORS Protection**: Configured for specific origins
- **Input Validation**: Protection against SQL injection and XSS
- **Admin Moderation**: Content review and user management

## 🚀 Deployment

### Production Environment
1. **Database**: Configure PostgreSQL with proper indexing
2. **Backend**: Set up Spring Boot with production configuration
3. **Frontend**: Build and serve with a web server
4. **SSL**: Configure HTTPS certificates
5. **Monitoring**: Set up application monitoring and logging

### Environment Variables for Production
```bash
DATABASE_URL=jdbc:postgresql://your-db-host:5432/campus_marketplace
GEMINI_API_KEY=your-gemini-api-key
CORS_ALLOWED_ORIGINS=https://your-domain.com
```

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Built with ❤️ for the SJSU community**
