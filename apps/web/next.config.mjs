/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Standalone server bundle for the Docker/Kubernetes runtime. On Vercel
  // (`VERCEL=1`), use Vercel's native output instead.
  output: process.env.VERCEL ? undefined : 'standalone',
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
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
