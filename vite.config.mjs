import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.mjs';

const port = 4177;
const path = process.env.BLUE_BOSSA_PROJECT || fileURLToPath(new URL('./data/project.json', import.meta.url));
const store = createStore(path);
const stores = new Map([
  ['blue-bossa', store],
  ['blues-news', createStore(fileURLToPath(new URL('./data/blues-news.json', import.meta.url)))],
  ['architect-of-extensions', createStore(fileURLToPath(new URL('./data/architect-of-extensions.json', import.meta.url)))],
  ['montuno-solo', createStore(fileURLToPath(new URL('./data/montuno-solo.json', import.meta.url)))],
  ['montuno', createStore(fileURLToPath(new URL('./data/montuno.json', import.meta.url)))],
]);

function localProject(request, response, next) {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (url.pathname === '/api/session') {
    response.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'});
    return response.end(JSON.stringify({canEdit:false}));
  }
  if (url.pathname !== '/api/project') return next();
  void (async () => {
    const send = (status, body) => {
      response.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
      response.end(JSON.stringify(body));
    };
    try {
      const selectedStore = stores.get(url.searchParams.get('lesson') ?? 'blue-bossa');
      if (!selectedStore) return send(404, {error:'That lesson is unavailable.'});
      const origin = request.headers.origin;
      if (origin && !['http://127.0.0.1:' + port, 'http://localhost:' + port].includes(origin)) {
        return send(403, {error:'Open the local lesson first.'});
      }
      if (request.method === 'GET') return send(200, await selectedStore.read());
      if (request.method === 'PUT') return send(403, {error:'Sign in on the shared site to edit.'});
      return send(405, {error:'Use the project editor to save changes.'});
    } catch (error) {
      send(error.status || 400, {error:error.message});
    }
  })();
}

export default defineConfig(({mode}) => ({
  base:'./',
  build:{copyPublicDir:mode !== 'montuno-reader'},
  server: {
    host:'127.0.0.1',
    port,
    strictPort:true,
    watch:{ignored:['**/data/*.json', '**/data/*.tmp', '**/dist-montuno/**']},
    fs:{deny:['**/.env*', '**/.git/**', '**/data/**']},
  },
  plugins: [{
    name:'local-lesson-files',
    configureServer(server) { server.middlewares.use(localProject); },
    configurePreviewServer(server) { server.middlewares.use(localProject); },
  }],
  preview:{host:'127.0.0.1', port, strictPort:true},
}));
