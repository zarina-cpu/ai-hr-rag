/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: [
    "pdf2json",
    "pdf-parse",
    "pdfjs-dist",
    "@google/genai",
    "pg",
    "files-sdk",
    "@aws-sdk/client-s3",
  ],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
