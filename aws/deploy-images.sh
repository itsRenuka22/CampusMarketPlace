#!/bin/bash
set -e

# Get the script directory and project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Change to project root
cd "$PROJECT_ROOT"

AWS_REGION="us-east-1"
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

# ECR Repository names
BACKEND_REPO="campus-marketplace-backend"
FRONTEND_REPO="campus-marketplace-frontend"

echo "AWS Account ID: $AWS_ACCOUNT_ID"
echo "AWS Region: $AWS_REGION"

# Create ECR repositories if they don't exist
echo "Creating ECR repositories..."
aws ecr describe-repositories --repository-names $BACKEND_REPO --region $AWS_REGION 2>/dev/null || \
  aws ecr create-repository --repository-name $BACKEND_REPO --region $AWS_REGION

aws ecr describe-repositories --repository-names $FRONTEND_REPO --region $AWS_REGION 2>/dev/null || \
  aws ecr create-repository --repository-name $FRONTEND_REPO --region $AWS_REGION

# Login to ECR
echo "Logging into ECR..."
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

# Set up buildx builder for cross-platform builds
echo "Setting up buildx..."
docker buildx create --use --name multiplatform-builder 2>/dev/null || docker buildx use multiplatform-builder || true

# ECR repository URIs
BACKEND_ECR_URI="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$BACKEND_REPO:latest"
FRONTEND_ECR_URI="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$FRONTEND_REPO:latest"

# Build and push backend for linux/amd64 platform
echo "Building backend for linux/amd64..."
cd backend-java
docker buildx build --platform linux/amd64 \
  --tag $BACKEND_ECR_URI \
  --push \
  .
cd ..

# Build and push frontend for linux/amd64 platform
# Use relative path for API since ALB will route /api/* to backend
echo "Building frontend for linux/amd64..."
docker buildx build --platform linux/amd64 \
  --file Dockerfile.frontend \
  --build-arg VITE_API_BASE_URL=/api \
  --tag $FRONTEND_ECR_URI \
  --push \
  .

echo ""
echo "=========================================="
echo "Images pushed successfully!"
echo "=========================================="
echo "Backend: $BACKEND_ECR_URI"
echo "Frontend: $FRONTEND_ECR_URI"
echo ""
echo "Update your terraform.tfvars with these URLs:"
echo "ecr_repository_backend = \"$BACKEND_ECR_URI\""
echo "ecr_repository_frontend = \"$FRONTEND_ECR_URI\""
echo "=========================================="

