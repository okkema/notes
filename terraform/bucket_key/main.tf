data "cloudflare_api_token_permission_groups_list" "r2_read" {
  name = "Workers%20R2%20Storage%20Bucket%20Item%20Read"
}

data "cloudflare_api_token_permission_groups_list" "r2_write" {
  name = "Workers%20R2%20Storage%20Bucket%20Item%20Write"
}

resource "cloudflare_account_token" "bucket_key" {
  account_id = var.account_id
  name       = "${var.name}-${var.bucket_name}"

  policies = [{
    effect = "allow"
    permission_groups = [
      { id = one(data.cloudflare_api_token_permission_groups_list.r2_read.result).id },
      { id = one(data.cloudflare_api_token_permission_groups_list.r2_write.result).id },
    ]
    resources = {
      "com.cloudflare.edge.r2.bucket.${var.account_id}_${var.jurisdiction}_${var.bucket_name}" = "*"
    }
  }]
}
