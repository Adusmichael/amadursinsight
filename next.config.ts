import type { NextConfig } from "next";

// Two builds from one codebase:
//   npm run build         -> normal Next.js app with /api/generate (Vercel)
//   npm run build:static  -> static site in ./out + PHP proxy (Namecheap / cPanel)
const isStatic = process.env.npm_lifecycle_event === "build:static";

const shared: NextConfig = {
  env: {
    NEXT_PUBLIC_GENERATE_ENDPOINT:
      process.env.NEXT_PUBLIC_GENERATE_ENDPOINT || (isStatic ? "/api/generate.php" : "/api/generate"),
  },
};

const nextConfig: NextConfig = isStatic
  ? {
      ...shared,
      output: "export",
      // No Next image-optimisation server on static hosting.
      images: { unoptimized: true },
      // Serve /about as /about/index.html cleanly under Apache.
      trailingSlash: true,
    }
  : {
      ...shared,
      // "server.ts" switches on src/app/api/generate/route.server.ts, which a
      // static export cannot contain.
      pageExtensions: ["tsx", "ts", "server.ts"],
      // The route reads its prompts from disk, so ship them with the function.
      outputFileTracingIncludes: { "/api/generate": ["./src/lib/*.txt"] },
    };

export default nextConfig;
