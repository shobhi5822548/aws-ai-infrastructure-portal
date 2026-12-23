output "eks_cluster_name" {
  description = "EKS cluster name."
  value       = aws_eks_cluster.platform.name
}

output "aws_region" {
  description = "AWS region used for the platform foundation."
  value       = var.aws_region
}

output "eks_cluster_endpoint" {
  description = "EKS API endpoint."
  value       = aws_eks_cluster.platform.endpoint
}

output "eks_cluster_arn" {
  description = "EKS cluster ARN."
  value       = aws_eks_cluster.platform.arn
}

output "eks_private_subnet_ids" {
  description = "Private subnet IDs used by EKS nodes and workloads."
  value       = aws_subnet.private[*].id
}

output "portal_requests_table_name" {
  description = "The single portal-owned DynamoDB request table."
  value       = aws_dynamodb_table.portal_requests.name
}

output "portal_requests_table_arn" {
  description = "ARN of the portal-owned DynamoDB request table."
  value       = aws_dynamodb_table.portal_requests.arn
}

output "platform_kms_key_arn" {
  description = "KMS key ARN used for platform data encryption."
  value       = aws_kms_key.platform.arn
}

output "terraform_state_bucket_name" {
  description = "Protected S3 bucket reserved for Terraform state."
  value       = aws_s3_bucket.terraform_state.bucket
}

output "provisioning_queue_url" {
  description = "SQS queue URL for asynchronous provisioning requests."
  value       = aws_sqs_queue.provisioning.url
}

output "provisioning_queue_arn" {
  description = "SQS queue ARN for asynchronous provisioning requests."
  value       = aws_sqs_queue.provisioning.arn
}

output "provisioning_dead_letter_queue_arn" {
  description = "SQS dead-letter queue ARN."
  value       = aws_sqs_queue.provisioning_dlq.arn
}

output "cloudtrail_arn" {
  description = "Multi-region management event CloudTrail ARN."
  value       = aws_cloudtrail.platform.arn
}

output "cloudtrail_log_bucket_name" {
  description = "Protected S3 bucket for audit log delivery."
  value       = aws_s3_bucket.cloudtrail_logs.bucket
}
