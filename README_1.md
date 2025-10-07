# Campus Marketplace

A modern, responsive campus marketplace application built for SJSU students to buy and sell items safely within the university community.

## 🚀 Features

- **Smart Search & Filtering**: Real-time search with category filtering and price ranges
- **AI Shopping Assistant**: Intelligent chat bot for personalized recommendations
- **Secure Trading**: SJSU email verification and admin moderation
- **Real-time Messaging**: Direct communication between buyers and sellers
- **Responsive Design**: Works seamlessly on mobile, tablet, and desktop
- **Image Management**: Multiple photos per listing with drag-and-drop upload
- **User Dashboard**: Manage listings, messages, and account settings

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
- **PostgreSQL 15** database
- **JPA/Hibernate** for ORM
- **Spring Security** for authentication
- **OpenAI API** for AI features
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
cd campusMarketPlace/CampusMarketPlace
```

### 2. Database Setup
```bash
# Start PostgreSQL service
sudo service postgresql start

# Create database
createdb campus_marketplace

# The application will automatically create tables and insert sample data
```

### 3. Backend Setup
```bash
cd backend-java

# Install dependencies
mvn clean install

# Start the backend server
./start-backend.sh
# OR manually: mvn spring-boot:run
```

The backend will start on `http://localhost:8080`

### 4. Frontend Setup
```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

The frontend will start on `http://localhost:3000`

## 🔧 Configuration

### Environment Variables

#### Frontend
- `VITE_API_BASE_URL`: API base URL (default: http://localhost:8080/api)

#### Backend
- `DATABASE_URL`: Database connection URL
- `DATABASE_USERNAME`: Database username (default: postgres)
- `DATABASE_PASSWORD`: Database password (default: password)
- `OPENAI_API_KEY`: OpenAI API key for AI features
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

## 🎨 Design System

### Color Palette
- **Primary Green**: #2E6F40 (brand color)
- **Text Primary**: #1A1A1A (near black)
- **Text Secondary**: #666666 (gray)
- **Background**: #FFFFFF (white)
- **Border**: #E0E0E0 (light gray)

### Typography
- **Font Family**: 'Inter', system-ui, sans-serif
- **Headings**: 48px/36px/24px with appropriate weights
- **Body**: 16px regular for main content

### Components
- **Cards**: White background with subtle shadows
- **Buttons**: Primary green with hover states
- **Forms**: Clean inputs with validation feedback
- **Navigation**: Fixed header with responsive mobile menu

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
OPENAI_API_KEY=your-openai-api-key
CORS_ALLOWED_ORIGINS=https://your-domain.com
```

## 📊 Performance

- **Page Load Time**: < 2 seconds
- **Search Response**: < 500ms
- **API Response**: < 1 second
- **AI Response**: < 3 seconds
- **Database Queries**: Optimized with proper indexing

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

For issues or questions:
1. Check the console logs for errors
2. Verify all services are running
3. Test API endpoints individually
4. Review the testing guide for troubleshooting

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Built with ❤️ for the SJSU community**
