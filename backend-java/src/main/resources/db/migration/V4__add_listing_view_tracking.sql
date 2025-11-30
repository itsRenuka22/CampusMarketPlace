-- Add view_count column to listings table
ALTER TABLE listings ADD COLUMN IF NOT EXISTS view_count BIGINT DEFAULT 0;

-- Create listing_views table to track unique views
CREATE TABLE IF NOT EXISTS listing_views (
    id BIGSERIAL PRIMARY KEY,
    listing_id VARCHAR(36) NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE,
    viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45)
);

-- Create indexes for listing_views
CREATE INDEX IF NOT EXISTS idx_listing_views_listing_id ON listing_views(listing_id);
CREATE INDEX IF NOT EXISTS idx_listing_views_user_id ON listing_views(user_id);
CREATE INDEX IF NOT EXISTS idx_listing_views_ip_address ON listing_views(listing_id, ip_address) WHERE user_id IS NULL;

-- Create unique partial indexes for unique view tracking
-- For logged-in users: one view per user per listing
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_listing_user_view 
    ON listing_views(listing_id, user_id) 
    WHERE user_id IS NOT NULL;

-- For anonymous users: one view per IP per listing
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_listing_ip_view 
    ON listing_views(listing_id, ip_address) 
    WHERE user_id IS NULL AND ip_address IS NOT NULL;

