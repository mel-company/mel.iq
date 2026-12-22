import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { SEO_PAGES, SITE } from "./src/seo/pages.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = resolve(__filename, "..");

const escapeAttr = (value) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Writes `seo-pages/<page>.html` for every public page in `src/seo/pages.ts`
 * (a copy of index.html with that page's title, description, canonical and
 * share tags) and `sitemap.xml` from the same list. vercel.json rewrites each
 * page path to its file, so link previews and crawlers that never run
 * JavaScript stop seeing the homepage's tags on every URL.
 */
function seoPagesPlugin() {
  return {
    name: "mel-seo-pages",
    apply: "build",
    // After Vite's own HTML plugin, which adds index.html to the bundle.
    enforce: "post",
    generateBundle(_options, bundle) {
      const index = bundle["index.html"];
      if (!index || index.type !== "asset") return;
      const html = String(index.source);

      // Each page needs a rewrite to its file, or Vercel keeps serving the
      // homepage shell there. Fail the build instead of shipping that.
      const vercel = readFileSync(resolve(__dirname, "vercel.json"), "utf8");
      const rewrite = vercel.match(/"\/:page\(([^)]*)\)"/);
      const rewritten = new Set(rewrite ? rewrite[1].split("|") : []);
      // Nested paths (/partners/join) get their own explicit rewrite.
      for (const m of vercel.matchAll(/"source":\s*"\/([a-z0-9-]+(?:\/[a-z0-9-]+)+)"/g)) rewritten.add(m[1]);
      for (const page of SEO_PAGES) {
        if (page.path !== "/" && !rewritten.has(page.path.slice(1))) {
          throw new Error(
            `[mel-seo-pages] add "${page.path.slice(1)}" to the /:page(...) rewrite in vercel.json (nested paths: their own rewrite)`,
          );
        }
      }

      const setTag = (source, pattern, replacement, label) => {
        if (!pattern.test(source)) {
          throw new Error(`[mel-seo-pages] index.html is missing ${label}`);
        }
        return source.replace(pattern, replacement);
      };

      for (const page of SEO_PAGES) {
        if (page.path === "/") continue;
        const url = `${SITE}${page.path}`;
        const title = escapeAttr(page.title);
        const shareTitle = escapeAttr(page.ogTitle || page.title);
        const description = escapeAttr(page.description);
        let out = html;
        out = setTag(out, /<title>[^<]*<\/title>/, `<title>${title}</title>`, "<title>");
        out = setTag(out, /(<meta name="description"\s+content=")[^"]*(")/, `$1${description}$2`, "description");
        out = setTag(out, /(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`, "canonical");
        out = setTag(out, /(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`, "og:url");
        out = setTag(out, /(<meta property="og:title" content=")[^"]*(")/, `$1${shareTitle}$2`, "og:title");
        out = setTag(out, /(<meta property="og:image:alt" content=")[^"]*(")/, `$1${shareTitle}$2`, "og:image:alt");
        out = setTag(out, /(<meta property="og:description"\s+content=")[^"]*(")/, `$1${description}$2`, "og:description");
        out = setTag(out, /(<meta name="twitter:url" content=")[^"]*(")/, `$1${url}$2`, "twitter:url");
        out = setTag(out, /(<meta name="twitter:title" content=")[^"]*(")/, `$1${shareTitle}$2`, "twitter:title");
        out = setTag(out, /(<meta name="twitter:description"\s+content=")[^"]*(")/, `$1${description}$2`, "twitter:description");
        this.emitFile({
          type: "asset",
          fileName: `seo-pages${page.path}.html`,
          source: out,
        });
      }

      const today = new Date().toISOString().slice(0, 10);
      const urls = SEO_PAGES.map(
        (page) => `  <url>
    <loc>${SITE}${page.path}</loc>
    <lastmod>${today}</lastmod>
    <priority>${page.priority.toFixed(2)}</priority>
  </url>`,
      ).join("\n");
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), seoPagesPlugin()],
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  // Modern baseline cuts the Legacy JavaScript polyfill tax that shows up
  // hardest under PSI mobile throttling (~10–15 KiB + parse time).
  build: {
    target: "es2022",
    cssTarget: "chrome111",
  },
  // server: {
  //   proxy: {
  //     "/api/v1": {
  //       target: "http://localhost:3000",
  //       changeOrigin: true,
  //     },
  //   },
  // },
});
