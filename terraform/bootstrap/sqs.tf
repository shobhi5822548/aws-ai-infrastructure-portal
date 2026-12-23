resource "aws_sqs_queue" "provisioning_dlq" {
  name                      = "${local.prefix}-provisioning-dlq"
  message_retention_seconds = 1209600
  sqs_managed_sse_enabled   = true

  tags = { Name = "${local.prefix}-provisioning-dlq" }
}

resource "aws_sqs_queue" "provisioning" {
  name                       = "${local.prefix}-provisioning"
  visibility_timeout_seconds = 900
  message_retention_seconds  = 345600
  receive_wait_time_seconds  = 20
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.provisioning_dlq.arn
    maxReceiveCount     = 5
  })

  tags = { Name = "${local.prefix}-provisioning" }
}
