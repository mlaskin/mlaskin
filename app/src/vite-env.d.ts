/// <reference types="vite/client" />

declare global {
  interface Window {
    tabletMath?: {
      getVersion: () => Promise<string>;
    };
  }
}

export {};
