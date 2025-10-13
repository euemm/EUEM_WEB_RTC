/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable React Strict Mode to prevent duplicate mounts in development
  // This prevents duplicate WebSocket connections and media stream requests
  reactStrictMode: false,
  
  // Base path for serving the app from a subdirectory
  // Set this to match your nginx location (e.g., '/web-rtc')
  // To serve from root, set to ''
  basePath: '/web-rtc',
  
  // Asset prefix for CDN or subdirectory serving
  assetPrefix: '/web-rtc',
}

module.exports = nextConfig

