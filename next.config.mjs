import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  async redirects() {
    // /status and /search are retired as destinations (Front Page v2, #5).
    // Permanent redirects keep old links working; the request's query string is
    // carried over, so /search?q=... lands on /news?q=....
    return [
      { source: "/status", destination: "/", statusCode: 301 },
      { source: "/search", destination: "/news", statusCode: 301 },
    ];
  },
  headers: () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Content-Security-Policy",
          value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://ipapi.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
        },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
};

if (process.env.NODE_ENV === "development") {
  // Keep next dev from appending generated instructions to the project's AGENTS.md.
  nextConfig.agentRules = false;
  nextConfig.experimental = { agentUpgrade: false };
  initOpenNextCloudflareForDev();
}

export default nextConfig;
