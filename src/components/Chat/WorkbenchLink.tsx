import { runtimeUrl } from '../../sandbox/runtimeProtocol';
export function WorkbenchLink() {
  const appOrigin = window.location.origin;
  const configured = [
    {label:'Web workbench',raw:import.meta.env.VITE_ARH_WEB_WORKBENCH_URL},
    {label:'Data workbench',raw:import.meta.env.VITE_ARH_DATA_WORKBENCH_URL},
    {label:'Python runtime',raw:import.meta.env.VITE_ARH_RUNTIME_URL}
  ].flatMap(item=>{
    try { return [{label:item.label,url:runtimeUrl(item.raw,appOrigin).href}]; } catch { return []; }
  });
  const links = configured.filter(item=>item.label!=='Python runtime' && configured.filter(other=>new URL(other.url).origin===new URL(item.url).origin).length===1);
  return <>{links.map(item=><a key={item.label} href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-xs text-neutral-300 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2">{item.label} ↗</a>)}</>;
}
