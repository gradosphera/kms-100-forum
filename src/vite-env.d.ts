/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_STAGE: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_LOCAL_API_URL: string;
  readonly VITE_FORUM_PIN: string;
  readonly VITE_TONCONNECT_MANIFEST_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
