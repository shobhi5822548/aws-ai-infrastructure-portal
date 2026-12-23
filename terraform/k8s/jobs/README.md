# Terraform Jobs

Provisioning Jobs will be created by the SQS worker for each approved request.
There is intentionally no static Job that runs `terraform apply` here. The
worker image, per-request Terraform workspace, approval handling, and Job
template are not implemented yet, so no AWS resources can be provisioned by
this repository at this stage.

## Per request contract

The worker should load the request from DynamoDB using the SQS `request_id`.
The request record includes the centrally allocated `team_id` and `team_name`.
The Terraform job must use the immutable `team_id` in resource names and tags,
apply only that request's selected resources, and persist safe Terraform outputs
(ARNs, names, endpoints, and ports) to `terraform_outputs`. Never persist secret
values or passwords there. The API status endpoint returns these outputs for the
frontend's completed resource guide.

Each team's AWS CLI role and policy must be scoped to resources tagged with its
`team_id`; request IDs and team IDs alone are labels, not authentication.
