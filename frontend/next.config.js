const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/api\.nextroof\.co\.uk\/api\/v1\/properties/,
      handler: 'StaleWhileRevalidate',
      options: { cacheName: 'properties-cache', expiration: { maxEntries: 100, maxAgeSeconds: 300 } },
    },
    {
      urlPattern: /^https:\/\/api\.nextroof\.co\.uk\/api\/v1\/(auth|wallets|crm)/,
      handler: 'NetworkFirst',
      options: { cacheName: 'api-cache', networkTimeoutSeconds: 10, expiration: { maxEntries: 200, maxAgeSeconds: 60 } },
    },
    {
      urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com/,
      handler: 'CacheFirst',
      options: { cacheName: 'google-fonts', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 } },
    },
    {
      urlPattern: /^https:\/\/cdn\.nextroof\.co\.uk/,
      handler: 'CacheFirst',
      options: { cacheName: 'cdn-assets', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 } },
    },
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|avif|ico)$/,
      handler: 'CacheFirst',
      options: { cacheName: 'image-cache', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 } },
    },
    {
      urlPattern: /\.(?:js|css|woff2?)$/,
      handler: 'StaleWhileRevalidate',
      options: { cacheName: 'static-assets', expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 } },
    },
  ],
  buildExcludes: [/middleware-manifest\.json$/, /_middleware\.js$/, /_middleware\.js\.map$/, /app-build-manifest\.json$/],
  importScripts: ['push-handler.js'],
  fallbacks: {
    document: '/offline.html',
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // output: 'standalone', // Disabled to resolve Windows build race conditions with next-pwa
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.nextroof.co.uk' },
      { protocol: 'https', hostname: 'storage.nextroof.co.uk' },
      { protocol: 'https', hostname: 'api.nextroof.co.uk' },
      { protocol: 'https', hostname: 'storage.googleapis.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '*.blob.core.windows.net' },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [390, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  experimental: {
    serverActions: { allowedOrigins: ['nextroof.co.uk', 'staging.nextroof.co.uk', 'api.staging.nextroof.co.uk', 'app.nextroof.co.uk', 'localhost:3000'] },
    optimizePackageImports: ['lucide-react', 'recharts'],
  },
  async headers() {
    const isDev = process.env.NODE_ENV === 'development';
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.nextroof.co.uk/api/v1';
    const cdnUrl = process.env.CDN_BASE_URL || 'https://cdn.nextroof.co.uk';
    let apiOrigin = '';
    try { if (apiUrl) apiOrigin = new URL(apiUrl).origin; } catch { /* keep full url */ }

    const apiHosts = [apiOrigin, apiUrl, 'https://api.nextroof.co.uk', 'https://api.staging.nextroof.co.uk']
      .filter(Boolean)
      .filter((v, i, a) => a.indexOf(v) === i)
      .join(' ');

    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} https://js.stripe.com https://maps.googleapis.com https://static.cloudflareinsights.com`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      `img-src 'self' data: blob: https: ${cdnUrl}`,
      "font-src 'self' https://fonts.gstatic.com",
      "media-src 'self' blob: https://commondatastorage.googleapis.com https://storage.nextroof.co.uk https://cdn.nextroof.co.uk https://*.blob.core.windows.net",
      `connect-src 'self' ${apiHosts} https://api.stripe.com https://*.sentry.io https://cloudflareinsights.com wss:`,
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join('; ');

    // Widget pages must be embeddable in <iframe>s on agency websites, so relax
    // framing controls there only (this rule is last, so it overrides above).
    const widgetCsp = csp.replace("frame-ancestors 'none'", "frame-ancestors *");

    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy',    value: csp },
          { key: 'X-Frame-Options',           value: 'DENY' },
          { key: 'X-Content-Type-Options',     value: 'nosniff' },
          { key: 'X-XSS-Protection',           value: '1; mode=block' },
          { key: 'Referrer-Policy',            value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy',         value: 'camera=self, microphone=(), geolocation=self, payment=self' },
          { key: 'Strict-Transport-Security',  value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
      {
        source: '/w/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: widgetCsp },
          { key: 'X-Frame-Options', value: 'ALLOWALL' },
        ],
      },
    ];
  },
  async rewrites() {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.staging.nextroof.co.uk/api/v1';
    let apiOrigin = apiBaseUrl;
    try { apiOrigin = new URL(apiBaseUrl).origin; } catch { /* keep as-is */ }
    return [
      { source: '/api/:path*', destination: `${apiOrigin}/api/:path*` },
    ];
  },
};

module.exports = withPWA(nextConfig);
