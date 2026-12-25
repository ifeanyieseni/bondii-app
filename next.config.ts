import type { NextConfig } from "next";

// Members' photos come from this deployment's own storage, and only from there.
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      ...(convexUrl?.startsWith('https://')
        ? [new URL('/api/storage/**', convexUrl)]
        : []),
    ],
  },
};

export default nextConfig;
