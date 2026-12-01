CREATE TABLE IF NOT EXISTS "mcp_upload_links" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mcp_upload_links_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "mcp_upload_links_token_key" ON "mcp_upload_links"("token");
CREATE INDEX IF NOT EXISTS "mcp_upload_links_user_id_created_at_idx" ON "mcp_upload_links"("user_id", "created_at");
