# Quick Start Guide - AWS Deployment

This is a condensed guide to get you up and running quickly. For detailed information, see [README.md](README.md).

## Prerequisites Checklist

- [ ] AWS Account created
- [ ] AWS CLI installed and configured (`aws configure`)
- [ ] Terraform installed (>= 1.0)
- [ ] Docker installed and running
- [ ] Gemini API key (for chatbot features)

## Step-by-Step Deployment

### 1. Build and Push Docker Images

```bash
# From project root
./aws/deploy-images.sh
```

**Save the ECR repository URLs** displayed at the end - you'll need them in the next step.

### 2. Configure Terraform Variables

```bash
cd aws
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars`:
```hcl
db_password            = "CHANGE_THIS_TO_SECURE_PASSWORD"
ecr_repository_backend = "YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/campus-marketplace-backend:latest"
ecr_repository_frontend = "YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/campus-marketplace-frontend:latest"
gemini_api_key         = "YOUR_GEMINI_API_KEY"
```

### 3. Deploy Infrastructure

```bash
terraform init
terraform plan    # Review what will be created
terraform apply   # Type 'yes' to confirm
```

**Wait 10-15 minutes** for deployment to complete (RDS takes time to initialize).

### 4. Get Your Application URL

```bash
terraform output alb_dns_name
```

Visit: `http://<alb-dns-name>`

## Common Issues

### Images not found
- Make sure you ran `./aws/deploy-images.sh` first
- Verify ECR repository URLs in `terraform.tfvars` are correct

### Database connection errors
- Wait a few more minutes for RDS to fully initialize
- Check security groups allow traffic from EC2 to RDS

### Application not accessible
- Check ALB target health: `aws elbv2 describe-target-health --target-group-arn <arn>`
- Verify EC2 instances are running: `aws ec2 describe-instances --filters "Name=tag:Name,Values=campus-marketplace-asg-instance"`

## Cleanup

To remove all resources and stop charges:

```bash
cd aws
terraform destroy
```

**Warning**: This deletes everything including the database!

## Next Steps

- Set up HTTPS with AWS Certificate Manager
- Configure a custom domain with Route 53
- Set up CloudWatch monitoring dashboards
- Configure CI/CD pipeline

For more details, see [README.md](README.md).





