import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// In `npm run dev`, serve the /api/* Vercel functions locally so the Sarvam
// key in .env stays on the server, exactly as it does on Vercel.
function localApi() {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = req.url?.match(/^\/api\/([a-z-]+)(\?.*)?$/);
        if (!m) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.js`);
          const fn = mod[req.method];
          if (!fn) {
            res.statusCode = 405;
            return res.end();
          }
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const request = new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers: req.headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          });
          const response = await fn(request);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (e) {
          if (e?.code === 'ERR_LOAD_URL' || /Failed to load/.test(e?.message)) return next();
          console.error(e);
          res.statusCode = 500;
          res.end('{"error":"local api error"}');
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server-side only: expose .env values to the API functions, never to the bundle.
  const env = loadEnv(mode, process.cwd(), '');
  if (env.SARVAM_API_KEY) process.env.SARVAM_API_KEY = env.SARVAM_API_KEY;
  return { plugins: [react(), localApi()] };
});
