import type { NextConfig } from "next";

// Export statique : le site est un ensemble de fichiers HTML/JS servis par Netlify,
// les données passent directement du navigateur à Supabase (protégées par RLS).
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
