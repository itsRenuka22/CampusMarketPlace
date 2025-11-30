# EFS Setup for Image Storage

## Overview

This document describes the EFS (Elastic File System) setup for storing listing images in a shared, persistent location accessible by all EC2 instances in the Auto Scaling Group.

## Problem

Previously, images were stored on the local filesystem of each EC2 instance. This caused issues:
- Images uploaded to one instance were not accessible from other instances
- Images were lost when instances were replaced
- No shared storage across the Auto Scaling Group

## Solution

We've implemented AWS EFS to provide:
- **Shared storage**: All EC2 instances can access the same files
- **Persistence**: Images survive instance replacements
- **Scalability**: Automatically scales with usage

## Infrastructure Changes

### 1. EFS Filesystem
- Created in `infrastructure.tf`
- Encrypted for security
- Lifecycle policy: transitions to Infrequent Access after 30 days

### 2. EFS Mount Targets
- Created in both private subnets (us-east-1a and us-east-1b)
- Allows EC2 instances in public subnets to access EFS

### 3. Security Groups
- New security group `campus-marketplace-efs-sg`
- Allows NFS traffic (port 2049) from EC2 instances

### 4. IAM Permissions
- Added EFS permissions to EC2 IAM role
- Allows instances to mount and access EFS

### 5. User Data Script
- Installs `amazon-efs-utils` package
- Mounts EFS at `/mnt/efs/uploads`
- Configures Docker to use EFS volume for backend uploads
- Includes retry logic for robust mounting

## Frontend Changes

### Image URL Handling
- Created shared utility function `convertImageUrls()` in `lib/utils.ts`
- All image URLs now use the API base URL from environment variable
- Removed hardcoded `localhost:8080` references
- Updated files:
  - `pages/Marketplace.tsx`
  - `pages/ListingDetail.tsx`
  - `pages/Dashboard.tsx`
  - `pages/Profile.tsx`
  - `components/StatusIndicator.tsx`
  - `services/websocket.ts`
  - `services/moderationApi.ts`

## Deployment Steps

### 1. Apply Terraform Changes
```bash
cd aws
terraform init
terraform plan
terraform apply
```

### 2. Set Frontend Environment Variable
When building the frontend Docker image, set the API base URL:
```bash
# For production, use the ALB DNS name
export VITE_API_BASE_URL=http://your-alb-dns-name/api

# Build the frontend
cd client
npm run build
```

Or set it in your CI/CD pipeline when building the Docker image.

### 3. Verify EFS Mount
After deployment, SSH into an EC2 instance and verify:
```bash
# Check if EFS is mounted
df -h | grep efs

# Check if uploads directory exists
ls -la /mnt/efs/uploads/

# Test write permissions
touch /mnt/efs/uploads/test.txt
rm /mnt/efs/uploads/test.txt
```

### 4. Test Image Upload
1. Upload an image through the UI
2. Verify it's stored in EFS: `ls -la /mnt/efs/uploads/`
3. Access the image from another instance (if multiple instances exist)
4. Verify images persist after instance replacement

## Environment Variables

### Backend
- `FILE_UPLOAD_DIR=/data/uploads` (mapped to EFS mount)

### Frontend
- `VITE_API_BASE_URL` - Set to your ALB DNS name (e.g., `http://your-alb-123456789.us-east-1.elb.amazonaws.com/api`)

## Troubleshooting

### EFS Mount Fails
1. Check security groups allow port 2049 from EC2 to EFS
2. Verify IAM role has EFS permissions
3. Check EFS mount targets are in "available" state
4. Review `/var/log/user-data.log` for mount errors

### Images Not Accessible
1. Verify frontend `VITE_API_BASE_URL` is set correctly
2. Check backend can read from `/data/uploads`
3. Verify ALB routing rules include `/api/listings/images/*`
4. Check browser console for 404 errors

### Permission Issues
1. Ensure EFS mount directory has correct permissions: `chmod 777 /mnt/efs/uploads`
2. Check Docker container can write to mounted volume
3. Verify file ownership in EFS

## Cost Considerations

- EFS Standard storage: ~$0.30/GB-month
- EFS Infrequent Access (after 30 days): ~$0.025/GB-month
- Data transfer: Standard AWS data transfer pricing
- Consider lifecycle policies to reduce costs for old images

## Future Improvements

1. **S3 Migration**: Consider migrating to S3 for better cost efficiency at scale
2. **CDN**: Add CloudFront for image delivery
3. **Image Optimization**: Compress/resize images before storage
4. **Cleanup**: Implement automatic cleanup of orphaned images

