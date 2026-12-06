<div align="center">

# ⚡ OmniTrade AI

**Natural-language Web3 trading intent terminal with fault-tolerant AI cascade, live Monad Testnet context injection, and pre-flight transaction simulation.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-onni--trade.netlify.app-8b5cf6?style=for-the-badge&logo=netlify&logoColor=white)](https://onni-trade.netlify.app)
[![GitHub Repo](https://img.shields.io/badge/GitHub-FL4K1%2Fomnitrade--mini-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/FL4K1/omnitrade-mini)

![React](https://img.shields.io/badge/React-18.2-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)
![Viem](https://img.shields.io/badge/Viem-2.13-1C1C1C?style=flat-square&logo=ethereum&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js%20%2F%20R3F-WebGL-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Monad Testnet](https://img.shields.io/badge/Monad%20Testnet-Chain%2010143-7c3aed?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-16%2F16%20Passing-22c55e?style=flat-square)
![Build](https://img.shields.io/badge/Build%20%26%20Lint-Passing-10b981?style=flat-square)

[**Launch Live App →**](https://onni-trade.netlify.app) · [**Architecture**](#-architecture) · [**Walkthrough**](#-product-walkthrough) · [**Quick Start**](#-quick-start)

</div>

---

## 🎯 Why It Matters — Engineering Highlights

| Pillar | Engineering Decision | Implementation |
|---|---|---|
| **Resilient AI Cascade** | Eliminates single-provider downtime by routing primary inference to **Groq (`llama-3.1-8b-instant`)** with automatic failover to **HuggingFace (`Qwen/Qwen1.5-7B-Chat`)** on HTTP errors or invalid JSON. | [`ai-cascade.ts`](omnitrade-mini/src/lib/ai-cascade.ts) |
| **Live Context & Guardrails** | Injects real-time Monad block height, native `MON` balance (`formatEther`), and CoinGecko price context into the system prompt so insufficient balances or violated price thresholds abort pre-flight (`FAILED`). | [`web3.ts`](omnitrade-mini/src/lib/web3.ts) · [`ai-cascade.ts`](omnitrade-mini/src/lib/ai-cascade.ts) |
| **Pre-Flight Simulation & Auto-Chain** | Runs `eth_estimateGas` against the configured Monad/GetBlock RPC endpoint prior to signing, and automates EIP-3085 `addChain` (`4902`) + `switchChain` to **Monad Testnet (`10143`)**. | [`web3.ts`](omnitrade-mini/src/lib/web3.ts) |
| **Interactive Sandbox Demo** | Enables recruiters and reviewers without MetaMask or API keys to test approvals, price/balance guardrails, and Groq→Qwen failover safely—explicitly marked `Dry-Run (No On-Chain Tx)`. | [`sandbox.ts`](omnitrade-mini/src/lib/sandbox.ts) |
| **Client-Only Key Isolation** | API keys and custom GetBlock RPC URLs persist strictly in browser `localStorage` with safe JSON parsing guards—zero secrets committed or transmitted to an OmniTrade backend. | [`App.tsx`](omnitrade-mini/src/App.tsx) |
| **Bundled WebGL Split-Chunking** | Separates `three`, `@react-three/fiber` / `@react-three/drei`, and `viem` into isolated Rollup chunks to keep the main application bundle lean (`51.75 kB` app JS). | [`vite.config.ts`](omnitrade-mini/vite.config.ts) |

---

## 📸 Product Walkthrough

> Captured directly from the live production deployment at **[onni-trade.netlify.app](https://onni-trade.netlify.app)** (`1440×900` desktop viewport, `0` console errors, `0` failed network requests).

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/01-dashboard-overview.png" alt="OmniTrade AI Main Dashboard Overview" />
      <br />
      <strong>1. Telemetry & Intent Terminal</strong> — Clean WebGL backdrop, live telemetry strip, 1-click strategy presets, and idle execution console.
    </td>
    <td width="50%">
      <img src="docs/screenshots/02-sandbox-approved-swap.png" alt="Approved Swap Intent and Gas Simulation" />
      <br />
      <strong>2. Intent Resolution & Pre-Flight Gas Sim</strong> — Structured <code>AI INTENT RESOLUTION</code> card with provider latency and simulated <code>eth_estimateGas</code> (<code>21000 units</code>).
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/03-guardrail-rejection-and-history.png" alt="Autonomous Guardrail Rejection and Multi-Provider History" />
      <br />
      <strong>3. Guardrail Abort & Multi-Provider History</strong> — Autonomous price-threshold rejection (<code>MON &lt; $1</code> vs <code>$142.80</code>) alongside Groq &amp; HuggingFace execution logs.
    </td>
    <td width="50%">
      <img src="docs/screenshots/04-provider-config-modal.png" alt="Provider Configuration Modal" />
      <br />
      <strong>4. Provider Configuration Modal</strong> — Accessible overlay for Groq, HuggingFace fallback, and custom GetBlock/Monad RPC URLs stored locally in browser storage.
    </td>
  </tr>
</table>

---

## 🏗️ Architecture

```mermaid
flowchart TD
    U["User Natural-Language Prompt"] --> M{"Execution Mode"}

    M -- "Live Web3 Mode" --> CTX["1. Context Acquisition (web3.ts)"]
    CTX --> RPC["Monad / GetBlock RPC (Block + MON Balance)"]
    CTX --> ORC["CoinGecko Oracle (Proxy $MON Price)"]
    RPC --> PROMPT["Prompt Context Injection"]
    ORC --> PROMPT

    PROMPT --> GROQ["2. Primary AI: Groq (Llama 3.1 8B Instant)"]
    GROQ -- "Valid JSON Intent" --> GUARD{"3. Safety Guardrail Check"}
    GROQ -- "HTTP Error / Invalid JSON" --> HF["Fallback AI: HuggingFace (Qwen 1.5 7B)"]
    HF -- "Valid JSON Intent" --> GUARD
    HF -- "All Providers Failed" --> ERR["Log Fatal Error & Abort"]

    GUARD -- "Action == FAILED" --> REJECT["Render Red REJECTED Card & Abort Pre-Flight"]
    GUARD -- "Action Approved" --> CHAIN["4. Chain Guard (Monad Testnet 10143 / EIP-3085)"]
    CHAIN --> GAS["5. Pre-Flight Simulation (eth_estimateGas)"]
    GAS --> SIGN["6. WalletClient Signature (0-Value Test Tx) -> Explorer Link"]

    M -- "Sandbox Demo Mode" --> SIM["Deterministic Guardrail & Failover Simulator (sandbox.ts)"]
    SIM --> SIMOUT["Render SIMULATED / REJECTED Card & Dry-Run History Row"]
```

---

## 📂 Repository Structure

```text
OmniTrade Mini (Monad)/
├── .gitignore                          # Root ignore rules (.env*, node_modules, dist, .netlify)
├── netlify.toml                        # Netlify build pipeline (base: omnitrade-mini, SPA redirect)
├── README.md                           # Project showcase & architecture documentation
├── docs/
│   └── screenshots/                    # Verified 1440x900 live deployment captures
│       ├── 01-dashboard-overview.png
│       ├── 02-sandbox-approved-swap.png
│       ├── 03-guardrail-rejection-and-history.png
│       └── 04-provider-config-modal.png
└── omnitrade-mini/
    ├── .eslintrc.cjs                   # ESLint + TypeScript + React Hooks rules
    ├── .gitignore                      # App-level ignore rules (env/.env, dist, logs)
    ├── README.md                       # Package-level documentation
    ├── env/
    │   └── .env.example                # Template for VITE_GROQ_API_KEY, VITE_HF_API_KEY, VITE_GETBLOCK_RPC_URL
    ├── index.html                      # Dark-themed root document
    ├── package.json                    # Scripts: dev, build, type-check, lint, test, preview
    ├── start_dev.bat                   # Portable Windows dev launcher (%~dp0)
    ├── tailwind.config.js              # Tailwind CSS configuration
    ├── tsconfig.json                   # TypeScript compiler configuration
    ├── vite.config.ts                  # Vite + manualChunks bundle splitting
    ├── vitest.config.ts                # Vitest unit-test configuration
    └── src/
        ├── App.tsx                     # Dashboard UI, WebGL scene, telemetry, modal & execution feed
        ├── index.css                   # Tailwind base & dark terminal custom scrollbar styles
        ├── main.tsx                    # React 18 entry point
        ├── vite-env.d.ts               # Vite env & window.ethereum typings
        └── lib/
            ├── ai-cascade.ts           # Groq -> HuggingFace cascade & JSON intent validation
            ├── sandbox.ts              # Deterministic sandbox evaluator & telemetry parser
            ├── web3.ts                 # Viem Monad Testnet client, live context, gas sim & tx flow
            └── __tests__/
                ├── ai-cascade.test.ts  # 6 tests: JSON parsing, Groq primary, HF fallback, failure path
                ├── sandbox.test.ts     # 6 tests: telemetry parsing, price/balance guards, HF failover
                └── web3.test.ts        # 4 tests: RPC defaults, context fetch, 4902 addChain, gas sim
```

---

## ✅ Verified Checks & Testing

All checks below were executed cleanly against the repository after the final code changes:

| Check | Command | Result | Notes |
|---|---|---|---|
| **Type Check** | `npm run type-check` (`tsc --noEmit`) | **Passed** (`exit 0`) | Clean compilation across `src/` |
| **Linting** | `npm run lint` (`eslint . --ext ts,tsx --max-warnings 0`) | **Passed** (`exit 0`) | `0` errors, `0` warnings |
| **Unit Tests** | `npm test` (`vitest run`) | **16 / 16 Passed** | 3 suites (`ai-cascade`, `sandbox`, `web3` with mocked `fetch` & `viem` clients) |
| **Production Build** | `npm run build` (`vite build`) | **Passed** (`exit 0`) | 3,233 modules transformed; split chunks (`index`, `web3-vendor`, `r3f-vendor`, `three-core`) |
| **Live Deployment** | `https://onni-trade.netlify.app` (`1440×900` Chromium) | **Verified** (`HTTP 200`) | `0` console errors, `0` failed requests; all 4 interactive flows verified |

---

## 🚀 Quick Start

### Option A — Instant Browser Demo (No Setup)
1. Open **[https://onni-trade.netlify.app](https://onni-trade.netlify.app)**.
2. Click **Try Sandbox** (or **Launch Sandbox Demo**) to test approved swaps, conditional price rejections, balance checks, and Groq→Qwen fallback immediately.

### Option B — Local Full-Stack / Web3 Mode
```bash
git clone https://github.com/FL4K1/omnitrade-mini.git
cd omnitrade-mini/omnitrade-mini
npm install
npm run dev
```

To run with live LLM inference and custom Monad RPC telemetry:
1. Open `http://localhost:5173` and connect **MetaMask** or **Coinbase Wallet**.
2. Click the **Settings (⚙️)** button and supply your **Groq API Key** (`gsk_...`), optional **HuggingFace Key** (`hf_...`), and optional **GetBlock / Monad RPC URL** (or populate `omnitrade-mini/env/.env` from `omnitrade-mini/env/.env.example`).

### Verification Commands
```bash
cd omnitrade-mini
npm run type-check
npm run lint
npm test
npm run build
```

---

## ⚖️ Trade-offs & Current Limitations

- **Safe Testnet Execution:** Live on-chain execution currently broadcasts a **0-value native self-transfer** on **Monad Testnet (`10143`)** after `eth_estimateGas` so wallet switching, gas estimation, and explorer links can be verified without deploying custom DEX router contracts or risking funds.
- **Market Oracle Proxy:** Live market context queries CoinGecko's public `solana` simple-price endpoint as a testnet price proxy (`Market Ticker ($MON)`) until an on-chain Pyth/Monad oracle feed is integrated.
- **Browser-Side API Keys:** Groq and HuggingFace keys are stored in browser `localStorage` for zero-backend hackathon/demo portability; a production deployment should proxy model inference through serverless functions.
- **Mocked Test Doubles:** Automated Vitest unit tests validate cascade fallback, guardrail math, and EIP-1193/3085 error handling against stubbed `fetch` and `viem` clients rather than live paid API calls.

---

<div align="center">

MIT License · Built for the Monad Ecosystem

</div>
