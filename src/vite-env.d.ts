/// <reference types="vite/client" />

// Must stay an interface so it merges with Vite's own ImportMetaEnv.
// oxlint-disable-next-line typescript/consistent-type-definitions
interface ImportMetaEnv {
  readonly VITE_JEV_ENABLED?: string;
}
