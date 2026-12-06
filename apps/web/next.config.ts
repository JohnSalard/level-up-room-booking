import path from "node:path";
import type { NextConfig } from "next";

// Opt out of the Next.js CLI's anonymous usage telemetry for dev and build.
process.env.NEXT_TELEMETRY_DISABLED ??= "1";

const workspaceRoot = path.resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  // Don't let `next dev` write AGENTS.md / upgrade notes into the project.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
