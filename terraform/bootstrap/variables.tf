variable "aws_region" {
  description = "AWS region for the portal foundation."
  type        = string
  default     = "ap-south-1"
}

variable "name_prefix" {
  description = "Lowercase prefix used to name portal foundation resources."
  type        = string
  default     = "aws-ai-portal"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,20}$", var.name_prefix))
    error_message = "name_prefix must be 3 to 21 lowercase letters, digits, or hyphens and start with a letter."
  }
}

variable "environment" {
  description = "Foundation environment name."
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "qa", "uat", "prod"], var.environment)
    error_message = "environment must be dev, qa, uat, or prod."
  }
}

variable "portal_table_name" {
  description = "The single DynamoDB table used internally by the portal."
  type        = string
  default     = "ai-portal-requests"
}

variable "kubernetes_version" {
  description = "Amazon EKS Kubernetes version."
  type        = string
  default     = "1.37"
}

variable "vpc_cidr" {
  description = "CIDR range for the EKS VPC."
  type        = string
  default     = "10.40.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "Two public subnet CIDRs for the internet gateway and NAT gateway."
  type        = list(string)
  default     = ["10.40.0.0/20", "10.40.16.0/20"]

  validation {
    condition     = length(var.public_subnet_cidrs) == 2
    error_message = "Provide exactly two public subnet CIDRs, one for each availability zone."
  }
}

variable "private_subnet_cidrs" {
  description = "Two private subnet CIDRs for EKS nodes and workloads."
  type        = list(string)
  default     = ["10.40.32.0/20", "10.40.48.0/20"]

  validation {
    condition     = length(var.private_subnet_cidrs) == 2
    error_message = "Provide exactly two private subnet CIDRs, one for each availability zone."
  }
}

variable "eks_public_access_cidrs" {
  description = "Public IPv4 CIDRs allowed to reach the EKS Kubernetes API. Set this to your admin/VPN egress CIDR(s)."
  type        = list(string)

  validation {
    condition     = length(var.eks_public_access_cidrs) > 0 && alltrue([for cidr in var.eks_public_access_cidrs : can(cidrhost(cidr, 0))])
    error_message = "Provide at least one valid IPv4 CIDR for EKS API access; do not use 0.0.0.0/0."
  }
}

variable "node_instance_types" {
  description = "EC2 instance types for the managed EKS node group."
  type        = list(string)
  default     = ["t3.medium"]
}

variable "node_desired_size" {
  description = "Initial desired node count."
  type        = number
  default     = 2
}

variable "node_min_size" {
  description = "Minimum managed node count."
  type        = number
  default     = 1
}

variable "node_max_size" {
  description = "Maximum managed node count."
  type        = number
  default     = 3
}

variable "log_retention_days" {
  description = "Retention for EKS control plane logs."
  type        = number
  default     = 30
}
