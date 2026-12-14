// The required list is independent of the results. A duplicate pass cannot
// compensate for a missing check, and a newly added case needs explicit review.
export const requiredCases=Object.freeze([
  'ARH staging entry and no real API key',
  'ARH preview workbench links use exact isolated origins',
  'Python lab reviews inputs, plots CSV data and cancels isolated execution',
  'Deployed Python worker executes arithmetic and NumPy from exact parent',
  'Web workbench is cross-origin isolated and gated',
  'Deployed agent selection, draft review, undo and native Git bundle',
  'Deployed React reconciles TSX, clicks, live edits and locked Day.js',
  'Deployed QuickJS runs reviewed CommonJS modules in a fresh worker',
  'Deployed DuckDB executes query',
  'Deployed PGlite executes query',
  'Deployed PDF extraction',
  'Deployed Mermaid renderer',
  'Deployed GeoJSON and OBJ previews draw and clear',
  'Deployed English OCR'
]);

export function checkCoverage(results){
  const pending=new Set(requiredCases);
  for(const {name,status} of results){
    if(!pending.delete(name))throw Error('Duplicate or unregistered staging case');
    if(status!=='passed')throw Error('Staging case did not pass: '+name);
  }
  if(pending.size)throw Error('Missing staging cases: '+[...pending].join(', '));
  return results.length+'/'+requiredCases.length+' deployed browser cases passed';
}
