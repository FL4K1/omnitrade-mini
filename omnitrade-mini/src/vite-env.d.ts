/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GROQ_API_KEY: string;
  readonly VITE_HF_API_KEY: string;
  readonly VITE_GETBLOCK_RPC_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Declare window.ethereum for Web3 wallet providers
interface Window {
  ethereum?: any;
}
