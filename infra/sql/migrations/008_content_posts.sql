-- 008: Content / Blog Posts management for admin dashboard

CREATE SCHEMA IF NOT EXISTS content;

CREATE TABLE content.posts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "authorId"    UUID NOT NULL,
  title         TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  excerpt       TEXT,
  body          TEXT NOT NULL DEFAULT '',
  "coverImageUrl" TEXT,
  category      TEXT NOT NULL DEFAULT 'Company News',
  tags          JSONB DEFAULT '[]',
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','scheduled','published','archived')),
  "publishedAt" TIMESTAMPTZ,
  "scheduledFor" TIMESTAMPTZ,
  "seoTitle"    TEXT,
  "seoDescription" TEXT,
  "seoKeywords" JSONB DEFAULT '[]',
  "viewCount"   INT DEFAULT 0,
  featured      BOOLEAN DEFAULT false,
  "createdAt"   TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt"   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_content_posts_status ON content.posts (status);
CREATE INDEX idx_content_posts_author ON content.posts ("authorId");
CREATE INDEX idx_content_posts_category ON content.posts (category);
CREATE INDEX idx_content_posts_created ON content.posts ("createdAt" DESC);
CREATE INDEX idx_content_posts_published ON content.posts ("publishedAt" DESC);
CREATE INDEX idx_content_posts_slug ON content.posts (slug);
