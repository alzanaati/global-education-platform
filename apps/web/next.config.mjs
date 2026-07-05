/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Output target per platform: static export on Netlify / GitHub Pages (fully
  // client-driven app — LiveKit/WebSocket run in the browser), Vercel's native
  // output on Vercel, and a standalone server bundle for Docker elsewhere.
  output:
    process.env.NETLIFY || process.env.GH_PAGES
      ? 'export'
      : process.env.VERCEL
        ? undefined
        : 'standalone',
  // GitHub Pages serves a project site under /<repo>/, so prefix routes/assets.
  basePath: process.env.GH_PAGES ? '/global-education-platform' : undefined,
  // Static export can't use the on-demand image optimizer.
  images: { unoptimized: true },
  // Transpile shared workspace packages that ship TypeScript/ESM.
  transpilePackages: ['@gep/types'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Allow the live classroom (same-origin) to use the camera, mic, and
          // screen share; everything else stays locked down.
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
