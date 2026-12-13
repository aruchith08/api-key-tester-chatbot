// The review dialog and the VM use exactly the same module filter.
export function scriptFiles(files){
  return Object.fromEntries(Object.entries(files).filter(([path])=>
    /\.(js|json)$/.test(path)&&!/(^|\/)package(-lock)?\.json$/i.test(path)));
}
