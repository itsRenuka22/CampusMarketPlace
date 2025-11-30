#!/bin/bash
set -euxo pipefail

exec > >(tee /var/log/user-data.log) 2>&1

echo "User-data starting..."

# Update packages
dnf update -y --allowerasing || true

# Install Docker
dnf install -y docker --allowerasing
systemctl enable --now docker
usermod -aG docker ec2-user

# Wait for Docker to be ready
echo "Waiting for Docker to be ready..."
sleep 5
docker info > /dev/null 2>&1 || sleep 5

# Install Docker Compose V2 plugin
echo "Installing Docker Compose V2..."
mkdir -p /usr/local/lib/docker/cli-plugins

# Try package manager first
if dnf install -y docker-compose-plugin --allowerasing 2>/dev/null; then
  echo "Docker Compose V2 installed via package manager"
else
  # Fallback: Install Docker Compose V2 manually
  echo "Installing Docker Compose V2 manually..."
  COMPOSE_VER=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep tag_name | cut -d'"' -f4)
  curl -SL "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64" \
    -o /usr/local/lib/docker/cli-plugins/docker-compose
  chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
fi

# Verify installation
if docker compose version > /dev/null 2>&1; then
  echo "Docker Compose V2 installed successfully"
  docker compose version
else
  echo "ERROR: Docker Compose V2 installation failed"
  exit 1
fi

# Install AWS CLI
dnf install -y aws-cli --allowerasing

# Login to ECR
echo "Logging into ECR..."
ECR_REGISTRY=$(echo ${ecr_repository_backend} | cut -d'/' -f1)
aws ecr get-login-password --region ${aws_region} \
  | docker login --username AWS --password-stdin $ECR_REGISTRY

# Create docker compose file
cat >/home/ec2-user/docker-compose.yml <<EOF
services:
  backend:
    image: ${ecr_repository_backend}
    ports:
      - "8080:8080"
    environment:
      DATABASE_URL: jdbc:postgresql://${db_endpoint}/${db_name}
      DATABASE_USERNAME: ${db_username}
      DATABASE_PASSWORD: ${db_password}
      GEMINI_API_KEY: ${gemini_api_key}
    restart: unless-stopped

  frontend:
    image: ${ecr_repository_frontend}
    ports:
      - "80:80"
    restart: unless-stopped
EOF

chown ec2-user:ec2-user /home/ec2-user/docker-compose.yml
cd /home/ec2-user

# Pull and start using Docker Compose V2
echo "Pulling images..."
docker compose pull

echo "Starting containers..."
docker compose up -d

echo "User-data script COMPLETED."
