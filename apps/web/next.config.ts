import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the Next.js dev tools indicator (bottom-left badge)
  devIndicators: false,

  // Opening the app from another device on the LAN (a phone, for testing capture)
  // otherwise has its dev/HMR requests blocked. Development only — Next ignores
  // this in production builds.
  allowedDevOrigins: ['localhost', '127.0.0.1', '*.local', '10.*', '172.*', '192.168.*'],
};

export default nextConfig;
