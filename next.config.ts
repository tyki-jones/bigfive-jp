import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
  // Dev server only: lets phones on the same Wi-Fi open the local site
  // (e.g. http://192.168.0.53:3001). Has no effect on the live site.
  allowedDevOrigins: ["192.168.*.*"],
};

// Guide pages are written as Markdown in content/guide/*.md.
// remark-gfm adds tables, strikethrough and automatic links.
const withMDX = createMDX({
  extension: /\.(md|mdx)$/,
  options: {
    remarkPlugins: ["remark-gfm"],
  },
});

export default withMDX(nextConfig);
