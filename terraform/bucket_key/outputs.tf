output "access_key_id" {
  description = "R2 S3 API access key ID (the Cloudflare API token ID)."
  value       = cloudflare_account_token.bucket_key.id
}

output "secret_access_key" {
  description = "R2 S3 API secret access key (SHA-256 hex digest of the token value)."
  value       = sensitive(sha256(cloudflare_account_token.bucket_key.value))
  sensitive   = true
}
