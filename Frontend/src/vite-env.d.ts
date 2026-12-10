/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the API including `/api/v1`, e.g. https://api.example.com/api/v1. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
