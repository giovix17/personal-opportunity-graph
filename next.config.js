/** @type {import('next').NextConfig} */
const nextConfig = {
  // Netlify exposes CONTEXT during the build. Embed only the non-secret
  // context label so server-side proxy guards can enforce preview read-only
  // behavior even when build-only variables are absent at function runtime.
  env: {
    PIS_DEPLOY_CONTEXT: process.env.CONTEXT ?? "local",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
};
module.exports = nextConfig;
