/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REALTIME_PROVIDER?: 'mock' | 'supabase' | 'reverb';
  readonly VITE_API_URL?: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_SUPABASE_CHANNEL?: string;
  readonly VITE_REVERB_APP_KEY?: string;
  readonly VITE_REVERB_HOST?: string;
  readonly VITE_REVERB_PORT?: string;
  readonly VITE_REVERB_SCHEME?: string;
  readonly VITE_REVERB_CHANNEL?: string;
}
