import type { NextConfig } from "next";
import { AUTH_PATHS } from "./src/lib/api-version";
import { SITE_MODULES } from "./src/lib/dashboard-tenant";

// Server-to-server proxy target (read at build/runtime in Node, not sent to the
// browser as-is).
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  // Quote payments was split up: client payments are a Billing tab, wallets a Lawyer exits tab, and
  // the sidebar item became Lawyer subscriptions. Old links and bookmarks land on the new pages.
  async redirects() {
    return [
      { source: "/dashboard/quote-payments", destination: "/dashboard/billing/quote-payments", permanent: false },
      { source: "/dashboard/quote-payments/wallets", destination: "/dashboard/lawyer-exits/wallets", permanent: false },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...SITE_MODULES.map((module) => ({
          source: `/dashboard/:site(kr|ph|uk)/${module}/:rest*`,
          destination: `/dashboard/${module}/:site/:rest*`,
        })),
        { source: "/dashboard/:tenant(kr|ph|uk)/:rest+", destination: "/dashboard/:rest+" },
      ],
      afterFiles: AUTH_PATHS.map((source) => ({ source, destination: `${API_URL}${source}` })),
      fallback: [],
    };
  },
};

export default nextConfig;
