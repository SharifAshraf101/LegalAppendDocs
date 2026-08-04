/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // בונה שרת עצמאי ב-.next/standalone, לאריזה למחשב אחר
  output: 'standalone',
  experimental: {
    // pdf-lib ו-fontkit רצים בצד השרת בלבד ואינם עוברים bundling
    serverComponentsExternalPackages: ['pdf-lib', '@pdf-lib/fontkit'],
  },
};

module.exports = nextConfig;
