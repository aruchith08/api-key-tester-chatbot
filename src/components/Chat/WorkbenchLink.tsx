import { runtimeUrl } from '../../sandbox/runtimeProtocol';
export function WorkbenchLink() {
  let url: URL;
  try { url = runtimeUrl(import.meta.env.VITE_ARH_WEB_WORKBENCH_URL, window.location.origin); } catch { return null; }
  return <a href={url.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-xs text-neutral-300 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2">Web workbench ↗</a>;
}
