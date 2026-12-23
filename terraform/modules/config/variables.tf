variable "name_prefix" {
  description = "Prefix for resources created by this module."
  type        = string
}

variable "environment" {
  description = "Deployment environment (dev, qa, prod)."
  type        = string
}
