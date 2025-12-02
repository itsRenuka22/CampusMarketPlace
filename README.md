
# Campus Marketplace

A modern, responsive campus marketplace application built for SJSU students to buy and sell items safely within the university community.

---

## 📋 Project Submission Information

### Team Name
**ByteBusters**

### Team Members
- **Ekant**
- **Bharath**
- **Renuka**
- **Venkata Sai**

### Areas of Contribution

#### Ekant
- **Primary Focus:** Backend development, messaging system, infrastructure
- **Key Contributions:**
  - Backend authentication and user management (US-001)
  - Listing creation and management backend (US-002)
  - Marketplace browsing and search backend (US-003)
  - AI Chatbot backend logic and query extraction (US-004)
  - Complete messaging system with REST API and WebSocket (US-005)
  - AWS infrastructure setup and deployment
  - Application Load Balancer (ALB) configuration
  - Database migrations and schema design
- **Total Story Points:** ~60 points

#### Bharath
- **Primary Focus:** Frontend development, admin UI, marketplace features
- **Key Contributions:**
  - Frontend authentication and login UI (US-001)
  - Listing creation form and UI (US-002)
  - Marketplace browsing interface with filters (US-003)
  - Messaging system frontend UI (US-005)
  - Admin dashboard frontend components (US-006)
  - Listing detail page with view tracking (US-010)
  - View tracking and share functionality (US-003)
- **Total Story Points:** ~55 points

#### Renuka
- **Primary Focus:** Frontend development, chatbot, authentication, user features
- **Key Contributions:**
  - Frontend authentication and protected routes (US-001)
  - Complete AI Chatbot UI with 8-state conversation flow (US-004)
  - Report form and reporting system frontend (US-007)
  - User Profile page (US-008)
  - Docker and docker-compose setup
  - Chatbot UI enhancements and state management
- **Total Story Points:** ~50 points

#### Venkata Sai
- **Primary Focus:** Backend development, admin features, moderation, CI/CD
- **Key Contributions:**
  - Admin dashboard backend endpoints (US-006)
  - Reporting and moderation system backend (US-007)
  - Content moderation actions and audit trails
  - CI/CD workflows setup
  - Admin user management features
- **Total Story Points:** ~40 points

### Project Journal
**Link to Project Journal (GitHub):** [Project Journal Link](https://docs.google.com/document/d/1DajKzlYyIdCJCg-BXJI3I8ACsvOOLgp13rJmu4FYe_Q/edit?usp=sharing)

### Product Backlog and Sprint Backlogs
**Link to Google Sheet or Project Board:** [Sprint Backlog](https://docs.google.com/spreadsheets/d/11ptnGl1SLk_An_s2S_p5Y8G-ibvozkduha2FtUxhnSk/edit?usp=sharing)

*Note: The Project Board and Sprint Backlogs for all 6 sprints can be found in the [Task Board](docs/TASK_BOARD.md) and [Scrum Backlog](docs/SCRUM_BACKLOG.md) documentation files in the `docs/` directory.*

---

## 🚀 Features

### Core Features
- **Smart Search & Filtering**: Real-time search with category filtering, price ranges, and condition filters
- **AI Shopping Assistant**: Intelligent chatbot powered by Google Gemini for natural language search
- **Secure Trading**: SJSU email verification (@sjsu.edu and @email.sjsu.edu) and admin moderation
- **Real-time Messaging**: Direct communication between buyers and sellers via WebSocket
- **Responsive Design**: Works seamlessly on mobile, tablet, and desktop
- **Image Management**: Multiple photos per listing with drag-and-drop upload
- **User Dashboard**: Manage listings, messages, and account settings

### Admin & Moderation Features
- **Admin Dashboard**: Comprehensive admin panel for managing the marketplace
- **Content Moderation**: Review and moderate listings, users, and reports
- **Report System**: Users can report inappropriate listings with multiple reason categories
- **User Management**: Admin tools for managing user accounts and verification status
- **Listing Management**: Admin oversight of all marketplace listings
- **Moderation Actions**: Track and audit all moderation decisions (DISMISS, WARN, RESOLVE)

### Additional Features
- **Category-based Organization**: Browse by categories (Textbooks, Electronics, Furniture, etc.)
- **Status Tracking**: Track listing status (ACTIVE, SOLD, DRAFT, DELETED)
- **Price Filtering**: Filter listings by price range
- **Condition Filtering**: Filter by item condition (New, Like New, Good, Fair, Poor)
- **Seller Profiles**: View seller information and their other listings
- **Conversation Threads**: Organized message threads per listing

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
- **Java Spring Boot 3.2.0** with Java 17
- **PostgreSQL 16** database
- **JPA/Hibernate** for ORM
- **Spring Security** for authentication and authorization
- **Google Gemini API** for AI chatbot
- **WebSocket (STOMP)** for real-time messaging
- **Flyway** for database migrations
- **Maven** for dependency management

## 📦 Installation & Setup

### Prerequisites
- AWS Account with appropriate permissions
- AWS CLI installed and configured
- Terraform (>= 1.0)
- Docker installed and running
- Git

### AWS Deployment (Recommended)

For production deployment on AWS with load balancer and auto-scaling, follow the comprehensive guide:

**[📘 AWS Deployment Guide](aws/README.md)**

This includes:
- **RDS PostgreSQL** (Free Tier: db.t3.micro)
- **Application Load Balancer (ALB)**
- **Auto Scaling Group** with EC2 instances
- **ECR** for Docker image storage
- **Terraform** infrastructure as code

#### Quick Start AWS Deployment

```bash
# 1. Clone the repository
git clone <repository-url>
cd <project-folder>

# 2. Build and push Docker images to ECR
chmod +x aws/deploy-images.sh
./aws/deploy-images.sh

# 3. Configure Terraform variables
cd aws
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your values:
# - db_password
# - ecr_repository_backend (from step 2 output)
# - ecr_repository_frontend (from step 2 output)
# - gemini_api_key

# 4. Initialize and deploy
terraform init
terraform plan
terraform apply

# 5. Get your application URL
terraform output alb_dns_name
```

**Note**: Save the ECR repository URLs from step 2 - you'll need them for step 3.

**Estimated Monthly Cost**: ~$16-25/month (with 1 EC2 instance, includes ALB)

For detailed deployment instructions, troubleshooting, and infrastructure overview, see [AWS Deployment Guide](aws/README.md).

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
- **Sample reports** for testing moderation features

### Database Migrations
The application uses Flyway for database migrations. Migration scripts are located in:
- `backend-java/src/main/resources/db/migration/`

The database schema is automatically created and updated on application startup.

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
curl -X POST "http://localhost:8080/api/chatbot/chat" \
  -H "Content-Type: application/json" \
  -d '{"message":"help me find textbooks","sessionId":"test-session"}'

# Test reporting
curl -X POST "http://localhost:8080/api/reports/{listingId}" \
  -H "Content-Type: application/json" \
  -d '{"reason":"SPAM","description":"Inappropriate content"}'

# Test moderation (admin only)
curl "http://localhost:8080/api/admin/moderation/reports"
```

## 📱 Usage

### For Buyers
1. **Browse Listings**: Use search and filters to find items
2. **AI Assistant**: Ask for recommendations and help using natural language
3. **Contact Sellers**: Message sellers directly about items via real-time chat
4. **Report Issues**: Report inappropriate listings or suspicious activity
5. **Safe Trading**: All users are SJSU verified

### For Sellers
1. **Create Listings**: Upload multiple photos and detailed descriptions
2. **Manage Inventory**: Track your listings from the dashboard
3. **Respond to Messages**: Communicate with potential buyers in real-time
4. **Update Status**: Mark items as sold when transactions complete
5. **View Reports**: See if any of your listings have been reported

### For Administrators
1. **Moderation Dashboard**: Review and manage all reports
2. **User Management**: View and manage user accounts
3. **Listing Management**: Oversee all marketplace listings
4. **Take Actions**: Dismiss, warn, or resolve reports
5. **Audit Trail**: View all moderation actions and decisions

## 🔒 Security Features

- **SJSU Email Verification**: Only @sjsu.edu and @email.sjsu.edu emails allowed
- **Password Hashing**: BCrypt encryption for all passwords
- **JWT Authentication**: Secure token-based authentication
- **CORS Protection**: Configured for specific origins
- **Input Validation**: Protection against SQL injection and XSS
- **Admin Moderation**: Content review and user management
- **Role-based Access Control**: Admin-only endpoints for moderation
- **Report System**: Community-driven content moderation
- **Secure File Uploads**: Validated image uploads with proper storage

## 🚀 Deployment

### AWS Deployment

AWS deployment is the recommended approach for production. See the [Installation & Setup](#-installation--setup) section above for quick start instructions, or refer to the detailed [AWS Deployment Guide](aws/README.md) for comprehensive deployment instructions, infrastructure overview, monitoring, and troubleshooting.

### Production Environment (Manual)

For manual deployment without AWS:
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

## 📡 API Endpoints

### Public Endpoints
- `GET /api/listings` - Get all listings (paginated)
- `GET /api/listings/{id}` - Get listing by ID
- `GET /api/listings/search` - Search listings with filters
- `GET /api/listings/category/{category}` - Get listings by category
- `POST /api/users/register` - Register new user
- `POST /api/users/login` - User login

### Chatbot Endpoints
- `POST /api/chatbot/chat` - Chat with AI assistant
- `GET /api/chatbot/health` - Health check

### User Endpoints (Authenticated)
- `GET /api/users/{id}` - Get user profile
- `PUT /api/users/{id}` - Update user profile
- `GET /api/users/me` - Get current user

### Listing Endpoints (Authenticated)
- `POST /api/listings` - Create new listing
- `PUT /api/listings/{id}` - Update listing
- `DELETE /api/listings/{id}` - Delete listing
- `PUT /api/listings/{id}/sold` - Mark listing as sold

### Messaging Endpoints (Authenticated)
- `GET /api/messages` - Get user's messages
- `POST /api/messages` - Send message
- WebSocket: `/ws` - Real-time messaging

### Reporting Endpoints (Authenticated)
- `POST /api/reports/{listingId}` - Submit a report

### Admin Endpoints (Admin Only)
- `GET /api/admin/moderation/reports` - Get all reports
- `GET /api/admin/moderation/actions` - Get moderation action history
- `POST /api/admin/moderation/action` - Perform moderation action
- `GET /api/admin/users` - Get all users
- `GET /api/admin/listings` - Get all listings

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 Project Structure

```
├── backend-java/          # Spring Boot backend
│   ├── src/main/java/    # Java source code
│   ├── src/main/resources/ # Configuration and migrations
│   └── pom.xml           # Maven dependencies
├── client/               # React frontend
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API services
│   │   └── contexts/     # React contexts
│   └── package.json      # npm dependencies
├── db/                   # Database initialization scripts
└── docker-compose.yml    # Docker orchestration
```

## 💻 Local Development

For local development and testing, you can run the application using Docker Compose.

### Prerequisites for Local Development
- Node.js 18+ and npm
- Java 17+
- PostgreSQL 15+ (or use Docker)
- Docker and Docker Compose
- Git

### Local Setup with Docker

```bash
# 1. Clone the repository
git clone <repository-url>
cd <project-folder>

# 2. First time (or after changing Dockerfiles/compose):
docker compose up -d --build

# 3. Later runs (no image/compose changes):
docker compose up -d

# 4. Open the app:
open http://localhost:3000
```

The backend will start on `http://localhost:8080`  
The frontend will start on `http://localhost:3000`

**Note**: To enable AI chatbot features, set the `GEMINI_API_KEY` environment variable before running docker-compose:
```bash
export GEMINI_API_KEY=your-api-key-here
docker compose up -d
```

The application will automatically create tables and insert sample data on first run.

### Local Development Without Docker

If you prefer to run services locally without Docker:

#### Backend Setup
```bash
cd backend-java
# Ensure PostgreSQL is running locally
# Update application.yml with your database credentials
mvn spring-boot:run
```

#### Frontend Setup
```bash
cd client
npm install
npm run dev
```

## 🆘 Troubleshooting

### Backend won't start
- Check PostgreSQL is running: `docker ps` or `pg_isready`
- Verify database credentials in `application.yml`
- Check port 8080 is not in use

### Frontend won't connect to backend
- Verify `VITE_API_BASE_URL` is set correctly
- Check CORS configuration in backend
- Ensure backend is running on port 8080

### AI Chatbot not working
- Verify `GEMINI_API_KEY` environment variable is set
- Check API key is valid and has proper permissions
- Review backend logs for API errors

### Database connection issues
- Ensure PostgreSQL container is healthy: `docker compose ps`
- Check database credentials match docker-compose.yml
- Verify network connectivity between containers

---

**Built with ❤️ for the SJSU community**
