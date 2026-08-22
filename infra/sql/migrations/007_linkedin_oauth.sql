-- Migration: Add LinkedIn OAuth columns to auth.users
-- Adds linkedinId, linkedinAccessToken, linkedinRefreshToken for LinkedIn login + posting

ALTER TABLE auth.users
  ADD COLUMN IF NOT EXISTS linkedin_id          VARCHAR(255),
  ADD COLUMN IF NOT EXISTS linkedin_access_token TEXT,
  ADD COLUMN IF NOT EXISTS linkedin_refresh_token TEXT;

-- Unique index on linkedin_id for fast lookups during OAuth callback
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_linkedin_id
  ON auth.users (linkedin_id)
  WHERE linkedin_id IS NOT NULL;
