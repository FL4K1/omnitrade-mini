# OmniTrade Mini 🚀

OmniTrade Mini is a sophisticated, AI-driven intent execution terminal built for the **Monad Testnet**. This application bridges the UX gap between human language and complex blockchain interactions by combining advanced Generative AI with live Web3 telemetry.

Instead of navigating complex DEX interfaces, users can simply type an objective (e.g., *"Swap 10 USDC to MON"*). The application injects live user wallet states into the AI, formulates a precise execution intent via Groq's high-speed inference endpoints, and securely pipes the parsed parameters directly into MetaMask via `viem`.

## ✨ Core Features

*   **⚡ AI Intent Cascade (Sub-400ms)**
    *   Utilizes **Groq (Llama 3)** as the primary inference engine for instantaneous transaction parsing.
    *   Features an automatic fallback protocol routing to **HuggingFace (Qwen)** if the primary node degrades, ensuring the terminal never goes offline.
*   **📡 Live Context Injection (LCI)**
    *   Before the AI formulates any trade logic, the application securely pings a **GetBlock RPC** to read the current Monad Block Number and the User's live wallet balance.
    *   The AI utilizes this injected context to perform deterministic **Pre-Flight Checks**, instantly declining the transaction (without wasting gas) if the user has insufficient funds.
*   **🛡️ Automated Viem Guardrails**
    *   Features smart Web3 middleware that actively protects the user from broadcasting transactions to the wrong network.
    *   If connected to Ethereum Mainnet, OmniTrade natively intercepts the command, injects the Monad Testnet parameters directly into MetaMask, and auto-prompts a secure network switch before signature.
*   **💻 3D "Thought Process" DOM Console**
    *   A stunning, reactive UI built on `@react-three/fiber` and `tailwindcss`.
    *   Features a live execution terminal that visualizes the exact API handshakes, RPC fetches, JSON parsing blocks, and signature requests in real time.

## 🛠️ Use Cases

This terminal architecture is specifically designed for high-frequency, logic-driven DeFi environments like Monad.

1.  **Natural Language Swapping:** Users can execute standard DEX swaps using plain English rather than navigating highly technical router interfaces.
2.  **Context-Aware Safety Parsing:** If a user accidentally types *"Swap 10,000,000 MON to USDC"* but only holds 5 MON, the AI recognizes the logical impossibility based on injected RPC context and gracefully fails the intent *before* demanding a cryptographic wallet signature.
3.  **Automated Strategy Prototyping:** Provides developers with a modular framework to test AI-driven trading strategies that rely on realtime block data.

## ⚙️ Tech Stack

*   **Frontend**: React 18, Vite, TypeScript
*   **Design/UI**: TailwindCSS, React-Three-Fiber, Lucide Icons
*   **Blockchain Integration**: Viem, MetaMask Providers
*   **AI Inference**: Groq Cloud API, HuggingFace Serverless API
*   **RPC Node**: GetBlock (Monad Testnet)

## 🏁 Getting Started

### 1. Prerequisites
You will need Node.js (`v18` or higher) and functional Web3 Wallet plugin (like MetaMask) installed in your browser.

### 2. Installation
Clone the repository and install the NPM dependencies:
\`\`\`bash
npm install
\`\`\`

### 3. Environment Setup
The architecture requires an RPC provider and AI keys. OmniTrade utilizes a UI-level secure credentials manager, but you can define fallback defaults using an environment file.

Create a `.env` file inside the `env/` directory mirroring the `env/.env.example` file:
\`\`\`env
VITE_GROQ_API_KEY="gsk_..."
VITE_HF_API_KEY="hf_..."
VITE_GETBLOCK_RPC_URL="https://go.getblock.io/..."
\`\`\`

### 4. Run the Application
You can use the native scripts to spin up the development dashboard:
\`\`\`bash
npm run dev
\`\`\`
*(Or double-click the `start_dev.bat` wrapper if operating on Windows).*

### 5. Execution Protocol
1. Open the dashboard at `http://localhost:5173`.
2. Connect your Web3 Wallet.
3. Type a trading intent into the terminal.
4. Watch the AI build the payload and approve the network signature!

> **Note for Testing:** The current execution block securely defaults to broadcasting a **0-value native token transaction** back to the user's own address. This ensures that you can heavily test the complex AI parsing and cryptographic signature pipeline without actually burning testnet assets on a generic router contract!
