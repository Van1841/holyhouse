import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Lists whatever optional files exist under public/assets, so the game only
 * requests files that are really there (no 404s, procedural fallback otherwise).
 */
function assetManifest() {
  const id = 'virtual:asset-manifest';
  const root = path.resolve('public/assets');
  const walk = (dir) =>
    !fs.existsSync(dir)
      ? []
      : fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(path.join(dir, e.name)) : [path.relative(root, path.join(dir, e.name)).replaceAll('\\', '/')],
        );
  return {
    name: 'asset-manifest',
    resolveId: (s) => (s === id ? '\0' + id : null),
    load: (s) => (s === '\0' + id ? `export default ${JSON.stringify(walk(root))};` : null),
    configureServer(server) {
      const refresh = (file) => {
        if (!path.resolve(file).startsWith(root)) return;
        const mod = server.moduleGraph.getModuleById('\0' + id);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({
  base: './', // relative paths: works on Vercel, any sub-folder and inside Capacitor
  plugins: [assetManifest()],
  build: { target: 'es2020', chunkSizeWarningLimit: 900 },
  // lets a temporary Cloudflare tunnel reach `npm run preview`
  preview: { allowedHosts: ['.trycloudflare.com'] },
});
