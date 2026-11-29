import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
export default defineConfig(({ mode }) => ({
  envPrefix: mode === "e2e" ? "CASEWEAVE_E2E_ONLY_" : "VITE_",
  build: {
    rollupOptions: {
      input: { caseweave: "index.html", firmweave: "firmweave.html" },
    },
  },
  plugins: [
    react(),
    {
      name: "caseweave-offline-shell",
      generateBundle(_options, bundle) {
        const assets = [
          "/",
          "/index.html",
          "/firmweave.html",
          ...Object.keys(bundle).map((name) => "/" + name),
        ];
        const version = createHash("sha256")
          .update(JSON.stringify(assets))
          .digest("hex")
          .slice(0, 12);
        // Only built static assets enter the cache. No documents, reports, SDK requests or POSTs.
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `const CACHE='caseweave-shell-${version}';const ASSETS=${JSON.stringify(assets)};self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));});self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('caseweave-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;if(ASSETS.includes(u.pathname)){e.respondWith(caches.open(CACHE).then(c=>c.match(u.pathname)).then(hit=>hit||fetch(e.request)));}else if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('/index.html'))));}});`,
        });
      },
    },
  ],
  test: { include: ["src/**/*.test.ts"] },
  server: {
    host: "127.0.0.1",
    watch: { ignored: ["**/playwright-report/**", "**/release/**"] },
  },
}));
