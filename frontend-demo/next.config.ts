import type { NextConfig } from "next";
import path from "node:path";
const config: NextConfig = { devIndicators: false, distDir: process.env.NEXT_BUILD_DIR || ".next", outputFileTracingRoot: path.resolve(process.cwd()) };
export default config;
