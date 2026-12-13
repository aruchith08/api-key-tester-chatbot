import { runtimeUrl } from '../../sandbox/runtimeProtocol';
export function WorkbenchLink() {
  const links = [{label:'Web workbench',raw:import.meta.env.VITE_ARH_WEB_WORKBENCH_URL},{label:'Data workbench',raw:import.meta.env.VITE_ARH_DATA_WORKBENCH_URL}].flatMap(item=>{
    try { return [{label:item.label,url:runtimeUrl(item.raw,window.location.origin).href}]; } catch { return []; }
  });
  return <>{links.map(item=><a key={item.label} href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-xs text-neutral-300 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2">{item.label} ↗</a>)}</>;
}
