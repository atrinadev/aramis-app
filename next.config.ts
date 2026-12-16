import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  allowedDevOrigins: [
    "app-fzqankvyb5awltcibozkntr7d4qbsohvpxmh7fg2pzawsvcbqvdl.makeproxy-c.figma.site",
    "192.168.100.3",
  ],
};

export default nextConfig;
