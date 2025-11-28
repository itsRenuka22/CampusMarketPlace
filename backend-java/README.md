# Campus Marketplace Java Backend

A comprehensive Spring Boot backend for the Campus Marketplace application with full CRUD operations, AI integration, and real-time messaging.

## 🚀 Features

### Core Functionality
- **User Management**: Registration, authentication, profile management
- **Listing Management**: Create, read, update, delete listings with images
- **Search & Filtering**: Advanced search with text, category, and price filters
- **Messaging System**: Real-time communication between users via WebSocket
- **AI Assistant**: Google Gemini-powered shopping assistant with state machine
- **File Upload**: Image upload for listings with validation
- **Reporting System**: User reporting of inappropriate listings
- **Moderation System**: Admin tools for content moderation and user management

### Technical Features
- **Spring Boot 3.2.0** with Java 17
- **JPA/Hibernate** for database operations
- **PostgreSQL 16** database
- **Spring Security** for authentication and authorization
- **Google Gemini API** integration for AI assistant
- **WebSocket (STOMP)** for real-time messaging
- **Flyway** for database migrations
- **CORS Support** for frontend integration
- **RESTful API** design

## 🛠️ Setup Instructions

### Prerequisites
- Java 17 or higher
- Maven 3.6+
- PostgreSQL 15+ (or use Docker)
- Google Gemini API key (optional, for AI features)

### Database Setup
1. Install PostgreSQL
2. Create database:
   ```sql
   CREATE DATABASE campus_marketplace;
   ```
3. Update `application.yml` with your database credentials

### Environment Variables
```bash
export GEMINI_API_KEY="your-gemini-api-key-here"
export DATABASE_URL="jdbc:postgresql://localhost:5432/campus_marketplace"
export DATABASE_USERNAME="postgres"
export DATABASE_PASSWORD="password"
export CORS_ALLOWED_ORIGINS="http://localhost:3000,http://localhost:5173"
```

### Running the Application

#### Option 1: Using the startup script
```bash
./start-backend.sh
```

#### Option 2: Using Maven directly
```bash
mvn spring-boot:run
```

#### Option 3: Building and running JAR
```bash
mvn clean package
java -jar target/campus-marketplace-backend-1.0.0.jar
```

## 📡 API Endpoints

### User Management
- `POST /api/users/register` - Register new user
- `GET /api/users/{id}` - Get user by ID
- `GET /api/users/username/{username}` - Get user by username
- `PUT /api/users/{id}` - Update user profile
- `DELETE /api/users/{id}` - Delete user
- `GET /api/users/check-username` - Check username availability
- `GET /api/users/check-email` - Check email availability

### Listing Management
- `POST /api/listings` - Create new listing
- `GET /api/listings` - Get all listings (paginated)
- `GET /api/listings/{id}` - Get listing by ID
- `GET /api/listings/seller/{sellerId}` - Get listings by seller
- `GET /api/listings/category/{category}` - Get listings by category
- `GET /api/listings/search` - Search listings with filters
- `GET /api/listings/search/text` - Text-based search
- `GET /api/listings/featured` - Get featured listings
- `PUT /api/listings/{id}` - Update listing
- `DELETE /api/listings/{id}` - Delete listing
- `PUT /api/listings/{id}/sold` - Mark listing as sold

### AI Chatbot
- `POST /api/chatbot/chat` - Chat with AI assistant
- `GET /api/chatbot/health` - Health check endpoint

### Reporting
- `POST /api/reports/{listingId}` - Submit a report for a listing

### Admin & Moderation
- `GET /api/admin/moderation/reports` - Get all reports (admin only)
- `GET /api/admin/moderation/actions` - Get moderation action history (admin only)
- `POST /api/admin/moderation/action` - Perform moderation action (admin only)

## 🗄️ Database Schema

### Users Table
- `id` (UUID, Primary Key)
- `username` (Unique)
- `email` (Unique)
- `password` (Encrypted)
- `full_name`
- `student_id`
- `bio`
- `profile_image_url`
- `is_verified`
- `created_at`
- `updated_at`

### Listings Table
- `id` (UUID, Primary Key)
- `title`
- `description`
- `price` (Decimal)
- `category`
- `condition`
- `location`
- `status` (ACTIVE, SOLD, DRAFT, DELETED)
- `seller_id` (Foreign Key)
- `created_at`
- `updated_at`

### Listing Images Table
- `id` (UUID, Primary Key)
- `image_url`
- `is_primary`
- `display_order`
- `listing_id` (Foreign Key)

### Messages Table
- `id` (UUID, Primary Key)
- `content`
- `is_read`
- `sender_id` (Foreign Key)
- `receiver_id` (Foreign Key)
- `listing_id` (Foreign Key)
- `created_at`

### Reports Table
- `id` (UUID, Primary Key)
- `listing_id` (Foreign Key)
- `user_id` (Foreign Key)
- `reason` (Enum: SPAM, FRAUD, INAPPROPRIATE_CONTENT, OTHER)
- `description`
- `status` (Enum: PENDING, RESOLVED, DISMISSED)
- `created_at`

### Moderation Actions Table
- `id` (UUID, Primary Key)
- `report_id` (Foreign Key)
- `admin_id` (Foreign Key)
- `action_type` (Enum: DISMISS, WARN, RESOLVE)
- `notes`
- `created_at`

## 🔧 Configuration

### Application Properties
```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/campus_marketplace
    username: postgres
    password: password
  
  jpa:
    hibernate:
      ddl-auto: update
    show-sql: true

server:
  port: 8080

gemini:
  api-key: ${GEMINI_API_KEY}
```

### CORS Configuration
The backend is configured to accept requests from:
- `http://localhost:3000` (React development server)
- `http://localhost:5173` (Vite development server)

## 🤖 AI Chatbot Integration

The AI chatbot uses Google Gemini API with a sophisticated state machine pattern to provide:
- Natural language shopping assistance and recommendations
- Context-aware search suggestions
- 8-state conversation flow (Greeting → Understanding → Gathering → Searching → Presenting → Refining → Assisting → Closing)
- General marketplace help and guidance

### Usage
```javascript
// Frontend integration
const response = await fetch('/api/chatbot/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: "Help me find textbooks",
    sessionId: "user-session-id"
  })
});
```

For detailed chatbot documentation, see [Chatbot README](src/main/java/com/campusmarketplace/chatbot/README.md).

## 🔒 Security

- **Password Encryption**: BCrypt password hashing
- **CORS Protection**: Configured for specific origins
- **Input Validation**: Bean validation on all DTOs
- **SQL Injection Protection**: JPA/Hibernate parameterized queries
- **Role-based Access Control**: Admin-only endpoints for moderation
- **JWT Authentication**: Secure token-based authentication
- **SJSU Email Verification**: Only @sjsu.edu and @email.sjsu.edu emails allowed

## 📊 Performance Features

- **Pagination**: All listing endpoints support pagination
- **Database Indexing**: Optimized queries for search and filtering
- **Lazy Loading**: JPA lazy loading for related entities
- **Connection Pooling**: HikariCP connection pooling

## 🧪 Testing

```bash
# Run tests
mvn test

# Run with coverage
mvn test jacoco:report
```

## 📝 API Documentation

The API follows RESTful conventions:
- **GET**: Retrieve resources
- **POST**: Create resources
- **PUT**: Update resources
- **DELETE**: Remove resources

### Response Format
```json
{
  "id": "uuid",
  "title": "Item Title",
  "price": 29.99,
  "category": "Electronics",
  "seller": {
    "id": "uuid",
    "username": "seller123",
    "fullName": "John Doe"
  }
}
```

### Error Handling
```json
{
  "message": "Error description",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

## 🚀 Deployment

### Production Configuration
1. Update database connection for production
2. Set secure JWT secrets
3. Configure proper CORS origins
4. Set up SSL/TLS certificates
5. Configure logging levels

### Docker Support
```dockerfile
FROM openjdk:17-jdk-slim
COPY target/campus-marketplace-backend-1.0.0.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app.jar"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 📊 Reporting & Moderation

The backend includes a comprehensive reporting and moderation system:

### Reporting System
- Users can report listings with reasons: SPAM, FRAUD, INAPPROPRIATE_CONTENT, OTHER
- Reports are stored with status tracking (PENDING, RESOLVED, DISMISSED)
- Integration with moderation workflow

### Moderation System
- Admin-only endpoints for reviewing reports
- Moderation actions: DISMISS, WARN, RESOLVE
- Complete audit trail of all moderation decisions
- Admin dashboard integration

## 🆘 Support

For issues and questions:
1. Check the API documentation
2. Review the logs for error details
3. Ensure all prerequisites are installed
4. Verify database connectivity
5. Check that GEMINI_API_KEY is set if using AI features
6. Verify Docker containers are running if using Docker setup
