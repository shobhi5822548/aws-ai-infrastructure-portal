# Platform bootstrap

This root module defines the shared platform foundation: one protected portal
request table, an EKS cluster and managed node group, VPC networking, a KMS key,
CloudWatch control-plane logs, an SQS provisioning queue and dead-letter queue,
and a versioned encrypted S3 bucket for Terraform state.

The portal request table uses `request_id` as its only primary key. Its GSIs
support project and environment history queries. Application teams' requested
DynamoDB tables are provisioned separately by the resource Terraform workflow.

## Safety and state initialization

The S3 backend is configured for native S3 lockfiles. The bootstrap creates its
own state bucket, so its first initialization must use local state. After an
approved first apply creates the bucket, migrate the local state into it with
the bucket name and KMS key ARN from Terraform outputs:

```bash
cd terraform/bootstrap
terraform init -backend=false
terraform validate
terraform plan -out=bootstrap.tfplan
# Review the plan and obtain explicit approval before applying it.
terraform apply bootstrap.tfplan
terraform output -raw terraform_state_bucket_name
terraform output -raw platform_kms_key_arn
terraform init -migrate-state \
  -backend-config="bucket=$(terraform output -raw terraform_state_bucket_name)" \
  -backend-config="key=bootstrap/terraform.tfstate" \
  -backend-config="region=$(terraform output -raw aws_region)" \
  -backend-config="kms_key_id=$(terraform output -raw platform_kms_key_arn)" \
  -backend-config="encrypt=true"
```

The apply command above is documentation for a later, explicitly approved
bootstrap. It has not been run. Use a dedicated AWS profile or temporary
credentials; never put credentials in Terraform variables or this repository.

Set `eks_public_access_cidrs` in a local `terraform.tfvars` to the admin/VPN
egress CIDR before planning. The module rejects a global `0.0.0.0/0` API rule.
That file is ignored by Git.

The VPC uses private EKS subnets and a single NAT gateway. This is a cost-aware
development foundation, not a multi-NAT production network. EKS control plane,
EC2 nodes, NAT gateway, KMS key, logs and storage can incur AWS charges. Do not
apply this module until cost and account settings are reviewed.
