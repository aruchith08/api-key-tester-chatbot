import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import path from 'path';
import { PROXY_DISABLED_BODY, PROXY_DISABLED_HEADERS } from './api/proxy';

function devProxyPlugin(): Plugin {
  return {
    name:'arh-disabled-legacy-proxy',
    configureServer(server){
      server.middlewares.use('/api/proxy',(_req,res)=>{
        res.writeHead(503,PROXY_DISABLED_HEADERS);
        res.end(PROXY_DISABLED_BODY);
      });
    },
    configurePreviewServer(server){
      server.middlewares.use('/api/proxy',(_req,res)=>{
        res.writeHead(503,PROXY_DISABLED_HEADERS);
        res.end(PROXY_DISABLED_BODY);
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), devProxyPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    cors: false,
  },
  preview: { cors: false }
});
