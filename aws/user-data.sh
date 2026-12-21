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

# Install AWS CLI and EFS utilities
dnf install -y aws-cli amazon-efs-utils --allowerasing

# Setup EFS mount point
echo "Setting up EFS mount..."
EFS_MOUNT_DIR="/mnt/efs/uploads"
mkdir -p $EFS_MOUNT_DIR

# Wait for EFS mount targets to be available
echo "Waiting for EFS to be ready..."
sleep 15

# Retry mounting EFS (up to 3 times)
MOUNT_SUCCESS=false
for i in {1..3}; do
  echo "Attempting EFS mount (attempt $i/3)..."
  if mount -t efs -o tls,iam ${efs_file_system_id}:/ $EFS_MOUNT_DIR 2>&1; then
    sleep 2
    if mountpoint -q $EFS_MOUNT_DIR; then
      MOUNT_SUCCESS=true
      echo "EFS mounted successfully at $EFS_MOUNT_DIR"
      break
    fi
  fi
  if [ $i -lt 3 ]; then
    echo "Mount attempt $i failed, retrying in 10 seconds..."
    sleep 10
  fi
done

# Verify mount and setup directory
if [ "$MOUNT_SUCCESS" = true ]; then
  # Create uploads directory with proper permissions
  mkdir -p $EFS_MOUNT_DIR/uploads
  chmod 777 $EFS_MOUNT_DIR/uploads
  echo "EFS uploads directory created and configured"
  
  # Add to fstab for persistence across reboots
  if ! grep -q "${efs_file_system_id}" /etc/fstab; then
    echo "${efs_file_system_id}:/ $EFS_MOUNT_DIR efs _netdev,tls,iam 0 0" >> /etc/fstab
    echo "Added EFS to /etc/fstab for automatic mounting"
  fi
else
  echo "WARNING: EFS mount failed after 3 attempts, will use local storage"
  mkdir -p /mnt/local-uploads/uploads
  chmod 777 /mnt/local-uploads/uploads
  EFS_MOUNT_DIR="/mnt/local-uploads"
fi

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
      AUTH_SECRET: ${auth_secret}
      FILE_UPLOAD_DIR: /data/uploads
    volumes:
      - $EFS_MOUNT_DIR/uploads:/data/uploads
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
