/** Validated build-time configuration. Vite exposes only `VITE_*` variables to the browser. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');
