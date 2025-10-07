#!/bin/bash

# Campus Marketplace Java Backend Startup Script

echo "🚀 Starting Campus Marketplace Java Backend..."

# Check if Java 17+ is installed
if ! command -v java &> /dev/null; then
    echo "❌ Java is not installed. Please install Java 17 or higher."
    exit 1
fi

# Check Java version
JAVA_VERSION=$(java -version 2>&1 | awk -F '"' '/version/ {print $2}' | awk -F '.' '{print $1}')
if [ "$JAVA_VERSION" -lt 17 ]; then
    echo "❌ Java 17 or higher is required. Current version: $JAVA_VERSION"
    exit 1
fi

# Check if Maven is installed
if ! command -v mvn &> /dev/null; then
    echo "❌ Maven is not installed. Please install Maven."
    exit 1
fi

# Navigate to backend directory
cd "$(dirname "$0")"

echo "📦 Building the application..."
mvn clean compile

if [ $? -ne 0 ]; then
    echo "❌ Build failed. Please check the errors above."
    exit 1
fi

echo "🔧 Setting up environment variables..."
export OPENAI_API_KEY=${OPENAI_API_KEY:-"your-openai-api-key-here"}

echo "🗄️  Database configuration:"
echo "   - Make sure PostgreSQL is running on localhost:5432"
echo "   - Database: campus_marketplace"
echo "   - Username: postgres"
echo "   - Password: password"

echo "🌐 Starting the server on port 8080..."
echo "   - API Base URL: http://localhost:8080/api"
echo "   - Health Check: http://localhost:8080/actuator/health"

# Start the application
mvn spring-boot:run
