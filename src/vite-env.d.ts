/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_USE_MOCKS?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_AI_URL?: string;
  readonly VITE_VOICE_URL?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
