# AWS Deployment Guide

This directory contains Terraform configuration files to deploy the Campus Marketplace application on AWS with:
- **RDS PostgreSQL** (Free Tier: db.t3.micro)
- **Application Load Balancer (ALB)**
- **Auto Scaling Group** with EC2 instances (Free Tier: t2.micro)
- **ECR** for Docker image storage

## Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** installed and configured
   ```bash
   aws configure
   ```
3. **Terraform** installed (>= 1.0)
   ```bash
   # macOS
   brew install terraform
   
   # Or download from https://www.terraform.io/downloads
   ```
4. **Docker** installed and running
5. **Git** for cloning the repository

## Cost Considerations

### Free Tier (First 12 Months)
- **EC2 t2.micro**: 750 hours/month
- **RDS db.t3.micro**: 750 hours/month
- **ECR**: 500MB storage free, then $0.10/GB/month
- **Data Transfer**: First 1GB/month free

### Paid Services (Not in Free Tier)
- **Application Load Balancer**: ~$16/month + $0.008/GB data transfer
- **Additional EC2 instances** beyond free tier: ~$8.50/month per t2.micro
- **RDS storage**: $0.115/GB/month for gp3

**Estimated Monthly Cost**: ~$16-25/month (with 1 EC2 instance)

## Deployment Steps

### Step 1: Build and Push Docker Images to ECR

```bash
# Make the script executable
chmod +x aws/deploy-images.sh

# Run the deployment script
./aws/deploy-images.sh
```

This script will:
- Create ECR repositories if they don't exist
- Build Docker images for backend and frontend
- Push images to ECR
- Display the ECR repository URLs

**Note**: Save the ECR repository URLs displayed at the end - you'll need them for Step 2.

### Step 2: Configure Terraform Variables

```bash
cd aws
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` with your values:

```hcl
db_password            = "your-secure-database-password"
ecr_repository_backend = "YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/campus-marketplace-backend:latest"
ecr_repository_frontend = "YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/campus-marketplace-frontend:latest"
gemini_api_key         = "your-gemini-api-key"
```

**Important**: Never commit `terraform.tfvars` to version control!

### Step 3: Initialize Terraform

```bash
cd aws
terraform init
```

This downloads the required Terraform providers.

### Step 4: Review the Deployment Plan

```bash
terraform plan
```

This shows what resources will be created. Review carefully before proceeding.

### Step 5: Deploy Infrastructure

```bash
terraform apply
```

Type `yes` when prompted. This will create:
- VPC with public and private subnets
- RDS PostgreSQL database
- Application Load Balancer
- Auto Scaling Group
- Security Groups
- IAM roles and policies
- CloudWatch alarms for auto-scaling

**Deployment takes approximately 10-15 minutes** (mostly RDS initialization).

### Step 6: Get Your Application URL

After deployment completes, get the ALB DNS name:

```bash
terraform output alb_dns_name
```

Access your application at: `http://<alb-dns-name>`

## Infrastructure Overview

### Network Architecture
- **VPC**: 10.0.0.0/16
- **Public Subnets**: 10.0.1.0/24, 10.0.2.0/24 (for ALB and EC2)
- **Private Subnets**: 10.0.3.0/24, 10.0.4.0/24 (for RDS)

### Components

1. **RDS PostgreSQL**
   - Instance: db.t3.micro
   - Storage: 20GB (auto-scales to 100GB)
   - Backups: 7 days retention
   - Not publicly accessible

2. **Application Load Balancer**
   - Routes `/api/*` to backend (port 8080)
   - Routes all other traffic to frontend (port 80)
   - Health checks configured

3. **Auto Scaling Group**
   - Min: 1 instance
   - Max: 3 instances
   - Desired: 1 instance
   - Scales based on CPU utilization (70% up, 30% down)

4. **EC2 Instances**
   - Instance type: t2.micro
   - AMI: Amazon Linux 2023
   - Runs Docker containers for backend and frontend
   - Auto-deploys on launch via user-data script

## Auto-Scaling Configuration

The Auto Scaling Group monitors CPU utilization:
- **Scale Up**: When CPU > 70% for 2 consecutive periods (4 minutes)
- **Scale Down**: When CPU < 30% for 2 consecutive periods (4 minutes)
- **Cooldown**: 5 minutes between scaling actions

## Updating the Application

### Update Docker Images

1. Make your code changes
2. Rebuild and push images:
   ```bash
   ./aws/deploy-images.sh
   ```
3. Force new deployment in Auto Scaling Group:
   ```bash
   # Get instance IDs
   aws autoscaling describe-auto-scaling-groups \
     --auto-scaling-group-names campus-marketplace-asg \
     --query 'AutoScalingGroups[0].Instances[*].InstanceId' \
     --output text
   
   # Terminate instances (ASG will launch new ones with updated images)
   aws ec2 terminate-instances --instance-ids <instance-id-1> <instance-id-2>
   ```

Or update the launch template and refresh instances:
```bash
# After updating images, refresh the ASG
aws autoscaling start-instance-refresh \
  --auto-scaling-group-name campus-marketplace-asg
```

## Monitoring

### View Application Logs

SSH into an EC2 instance:
```bash
# Get instance IP
aws ec2 describe-instances \
  --filters "Name=tag:Name,Values=campus-marketplace-asg-instance" \
  --query 'Reservations[*].Instances[*].PublicIpAddress' \
  --output text

# SSH (you'll need the key pair)
ssh -i your-key.pem ec2-user@<instance-ip>

# View logs
cd /home/ec2-user
docker-compose logs -f
```

### CloudWatch Metrics

Monitor in AWS Console:
- EC2 CPU utilization
- ALB request count and latency
- RDS connection count and CPU

## Troubleshooting

### Application Not Accessible

1. Check ALB target health:
   ```bash
   aws elbv2 describe-target-health \
     --target-group-arn <target-group-arn>
   ```

2. Check security groups allow traffic from ALB to EC2

3. Verify containers are running on EC2:
   ```bash
   ssh into instance
   docker ps
   docker-compose logs
   ```

### Database Connection Issues

1. Verify RDS endpoint is correct
2. Check security group allows port 5432 from EC2
3. Verify database credentials in terraform.tfvars

### Auto Scaling Not Working

1. Check CloudWatch alarms:
   ```bash
   aws cloudwatch describe-alarms \
     --alarm-names campus-marketplace-cpu-high campus-marketplace-cpu-low
   ```

2. Verify IAM permissions for Auto Scaling

## Cleanup (Destroy Infrastructure)

**Warning**: This will delete all resources including the database!

```bash
cd aws
terraform destroy
```

Type `yes` when prompted. This will:
- Terminate all EC2 instances
- Delete the RDS database (data will be lost!)
- Delete the load balancer
- Delete all networking resources

## Security Best Practices

1. **Never commit secrets**: Keep `terraform.tfvars` out of version control
2. **Use AWS Secrets Manager**: For production, store secrets in AWS Secrets Manager
3. **Enable HTTPS**: Use ACM certificate and HTTPS listener for production
4. **Restrict Security Groups**: Only allow necessary ports
5. **Enable RDS Encryption**: Add encryption at rest for production
6. **Regular Backups**: RDS backups are configured, but verify retention policy

## Next Steps

1. **Set up HTTPS**: Use AWS Certificate Manager (ACM) and update ALB listener
2. **Custom Domain**: Configure Route 53 for your domain
3. **Monitoring**: Set up CloudWatch dashboards and alarms
4. **CI/CD**: Integrate with GitHub Actions or AWS CodePipeline
5. **Backup Strategy**: Configure automated RDS snapshots

## Support

For issues or questions:
1. Check Terraform plan output for errors
2. Review CloudWatch logs
3. Verify all prerequisites are met
4. Check AWS service limits

---

**Note**: This setup is optimized for Free Tier but includes paid services (ALB). Monitor your AWS billing dashboard to track costs.





