/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "aka.doubaocdn.com" },
      { protocol: "https", hostname: "flagcdn.com" },
      { protocol: "https", hostname: "trae-api-cn.mchost.guru" },
    ],
  },
};

export default nextConfig;
