/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable React Strict Mode to prevent duplicate mounts in development
  // This prevents duplicate WebSocket connections and media stream requests
  reactStrictMode: false,
  
  // Base path for serving the app from a subdirectory
  // Set this to match your nginx location (e.g., '/web-rtc')
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  
  // Asset prefix for CDN or subdirectory serving
  assetPrefix: process.env.NEXT_PUBLIC_BASE_PATH || '',
}

module.exports = nextConfig

