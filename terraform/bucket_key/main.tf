data "cloudflare_account_api_token_permission_groups_list" "r2_read" {
  account_id = var.account_id
  name       = "Workers R2 Storage Bucket Item Read"
}

data "cloudflare_account_api_token_permission_groups_list" "r2_write" {
  account_id = var.account_id
  name       = "Workers R2 Storage Bucket Item Write"
}

resource "cloudflare_account_token" "bucket_key" {
  account_id = var.account_id
  name       = "${var.name}-${var.bucket_name}"

  policies = [{
    effect = "allow"
    permission_groups = [
      { id = one(data.cloudflare_account_api_token_permission_groups_list.r2_read.result).id },
      { id = one(data.cloudflare_account_api_token_permission_groups_list.r2_write.result).id },
    ]
    resources = {
      "com.cloudflare.edge.r2.bucket.${var.account_id}_${var.jurisdiction}_${var.bucket_name}" = "*"
    }
  }]
}
