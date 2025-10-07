# Campus Marketplace Java Backend

A comprehensive Spring Boot backend for the Campus Marketplace application with full CRUD operations, AI integration, and real-time messaging.

## 🚀 Features

### Core Functionality
- **User Management**: Registration, authentication, profile management
- **Listing Management**: Create, read, update, delete listings with images
- **Search & Filtering**: Advanced search with text, category, and price filters
- **Messaging System**: Real-time communication between users
- **AI Assistant**: OpenAI-powered shopping assistant
- **File Upload**: Image upload for listings

### Technical Features
- **Spring Boot 3.2.0** with Java 17
- **JPA/Hibernate** for database operations
- **PostgreSQL** database
- **Spring Security** for authentication
- **OpenAI Integration** for AI assistant
- **CORS Support** for frontend integration
- **RESTful API** design

## 🛠️ Setup Instructions

### Prerequisites
- Java 17 or higher
- Maven 3.6+
- PostgreSQL 12+
- OpenAI API key (optional, for AI features)

### Database Setup
1. Install PostgreSQL
2. Create database:
   ```sql
   CREATE DATABASE campus_marketplace;
   ```
3. Update `application.yml` with your database credentials

### Environment Variables
```bash
export OPENAI_API_KEY="your-openai-api-key-here"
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

### AI Assistant
- `POST /api/ai/chat` - Chat with AI assistant
- `GET /api/ai/search-suggestions` - Get search suggestions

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

openai:
  api-key: ${OPENAI_API_KEY}
```

### CORS Configuration
The backend is configured to accept requests from:
- `http://localhost:3000` (React development server)
- `http://localhost:5173` (Vite development server)

## 🤖 AI Assistant Integration

The AI assistant uses OpenAI's GPT-3.5-turbo model to provide:
- Shopping assistance and recommendations
- Search suggestions
- General marketplace help

### Usage
```javascript
// Frontend integration
const response = await fetch('/api/ai/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: "Help me find textbooks",
    context: "User is browsing the marketplace"
  })
});
```

## 🔒 Security

- **Password Encryption**: BCrypt password hashing
- **CORS Protection**: Configured for specific origins
- **Input Validation**: Bean validation on all DTOs
- **SQL Injection Protection**: JPA/Hibernate parameterized queries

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

## 🆘 Support

For issues and questions:
1. Check the API documentation
2. Review the logs for error details
3. Ensure all prerequisites are installed
4. Verify database connectivity
