import type { NextConfig } from "next";

// Members' photos come from this deployment's own storage, and only from there.
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

const nextConfig: NextConfig = {
  // Nobody may show Bondii inside their own page, or have a file treated as something it isn't.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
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
