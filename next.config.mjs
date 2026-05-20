/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The Python pipeline lives in viral_shorts/ and must not be traced.
  // We don't need to do anything special — Next ignores non-app/non-pages dirs by default.
  experimental: {
    serverComponentsExternalPackages: ["msedge-tts"],
  },
};

export default nextConfig;
