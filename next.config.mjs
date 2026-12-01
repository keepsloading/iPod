import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import withBundleAnalyzer from "@next/bundle-analyzer";

initOpenNextCloudflareForDev();

const analyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  basePath: "/ipod",
  turbopack: {},
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  compiler: {
    styledComponents: true,
  },
  experimental: {
    useTypeScriptCli: true,
  },
  async rewrites() {
    return [
      {
        source: "/.well-known/assetlinks.json",
        destination:
          "https://ipod-classic.aceso-6c492cb62d.workers.dev/ipod/api/assetlinks",
        basePath: false,
      },
    ];
  },
};

export default analyzer(nextConfig);
