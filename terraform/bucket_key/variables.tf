variable "account_id" {
  description = "Cloudflare account ID."
  type        = string
}

variable "bucket_name" {
  description = "Name of the R2 bucket to scope the credentials to."
  type        = string
}

variable "name" {
  description = "Name prefix for the API token."
  type        = string
  default     = "bucket-key"
}

variable "jurisdiction" {
  description = "R2 bucket jurisdiction."
  type        = string
  default     = "default"
}
