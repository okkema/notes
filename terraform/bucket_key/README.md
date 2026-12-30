# Cloudflare R2 Bucket Key

Creates an account-owned Cloudflare API token scoped to a single R2 bucket and exports S3-compatible credentials for it.

Cloudflare requires the S3 `secret_access_key` for an API-created token to be the SHA-256 hex digest of the token `value`, which this module computes for you.

## Usage

```hcl
module "bucket_key" {
  source      = "./bucket_key"
  account_id  = var.cloudflare_account_id
  bucket_name = module.bucket.name
  name        = var.github_repository
}

# module.bucket_key.access_key_id
# module.bucket_key.secret_access_key (sensitive)
```

## External hosting

This module is structured to be extracted into `okkema/terraform-cloudflare-bucket_key` and published to the Terraform Cloud private registry as `app.terraform.io/okkema/bucket_key/cloudflare`. When published, change only the `source` (and add a `version` constraint) in consuming configurations.
