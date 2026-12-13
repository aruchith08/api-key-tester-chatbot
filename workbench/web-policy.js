// Only the reviewed local web build uses this policy. The srcdoc preview adds
// its own default-src 'none' policy and cannot execute scripts.
export const webCSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; frame-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
