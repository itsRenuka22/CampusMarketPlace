variable "db_password" {
  description = "RDS database password"
  type        = string
  sensitive   = true
}

variable "ecr_repository_backend" {
  description = "ECR repository URL for backend image"
  type        = string
}

variable "ecr_repository_frontend" {
  description = "ECR repository URL for frontend image"
  type        = string
}

variable "gemini_api_key" {
  description = "Google Gemini API key"
  type        = string
  sensitive   = true
}





