/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable React Strict Mode to prevent duplicate mounts in development
  // This prevents duplicate WebSocket connections and media stream requests
  reactStrictMode: false,
}

module.exports = nextConfig

