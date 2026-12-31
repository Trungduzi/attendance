/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_BASE_BE: string;
  readonly VITE_WSS_URL: string;
  readonly VITE_PORT: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  aface?: { locate(): Promise<import("./hooks/use-geolocation").GeoPosition> };
}
