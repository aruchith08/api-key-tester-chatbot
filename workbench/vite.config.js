import {defineConfig} from 'vite';
// Local integration preview. Production must replicate these on the dedicated host.
const headers={
  'Cross-Origin-Opener-Policy':'same-origin',
  'Cross-Origin-Embedder-Policy':'require-corp',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), usb=(), payment=()'
};
export default defineConfig({server:{headers},preview:{headers}});
