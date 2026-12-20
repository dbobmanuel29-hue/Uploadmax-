import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        // Serve CompressBase's FFmpeg worker and companion assets through
        // the PostMax origin so browsers allow Worker() to be constructed.
        source: "/compressbase-assets/:path*",
        destination: "https://compressbase.com/:path*",
      },
    ];
  },
};

export default nextConfig;
