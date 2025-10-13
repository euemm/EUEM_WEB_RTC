/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable React Strict Mode to prevent duplicate mounts in development
  // This prevents duplicate WebSocket connections and media stream requests
  reactStrictMode: false,
  
  // Asset prefix for serving from nginx subdirectory
  // Nginx strips the prefix, so Next.js serves from / but client fetches from /web-rtc/
  assetPrefix: '/web-rtc',
}

module.exports = nextConfig

