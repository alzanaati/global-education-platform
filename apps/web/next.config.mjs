/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Standalone server bundle for the Docker/Kubernetes runtime. On managed
  // platforms (Vercel / Netlify) use their native output instead.
  output: process.env.VERCEL || process.env.NETLIFY ? undefined : 'standalone',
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
