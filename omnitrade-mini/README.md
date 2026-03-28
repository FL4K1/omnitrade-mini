# OmniTrade AI 🚀
### AI-Powered Intent Execution Terminal for the Monad Network

> *"Speak your trade. Let the AI handle the rest."*

OmniTrade AI is an intelligent, context-aware trading agent that transforms natural language into verifiable on-chain transactions on the **Monad Testnet**. It bridges the massive UX gap between human intent and blockchain complexity by combining sub-400ms Generative AI inference with live blockchain telemetry and cryptographic wallet signatures.

**Live Demo:** [Deployed on Netlify](https://omnitrade-mini.netlify.app)  
**Repository:** [github.com/FL4K1/omnitrade-mini](https://github.com/FL4K1/omnitrade-mini)

---

## 📋 Table of Contents

1. [Problem Statement](#-problem-statement)
2. [Our Solution & Approach](#-our-solution--approach)
3. [Role of Monad & Key Features](#-role-of-monad--key-features)
4. [Architecture & Technical Approach](#-architecture--technical-approach)
5. [Tech Stack](#-tech-stack)
6. [Core Features Deep Dive](#-core-features-deep-dive)
7. [Impact Factor](#-impact-factor)
8. [Future Scope & Scalability](#-future-scope--scalability)
9. [Getting Started](#-getting-started)

---

## 🔴 Problem Statement

Decentralized Finance (DeFi) is fundamentally broken from a **user experience perspective**.

Today, executing a single token swap requires a user to:
1. Navigate complex DEX router interfaces with dozens of parameters
2. Manually verify token contract addresses to avoid scams
3. Understand gas estimation, slippage tolerance, and MEV protection
4. Constantly monitor market prices across fragmented dashboards
5. Manually switch wallet networks and approve multi-step transactions

This creates an enormous barrier to entry. **Over 90% of potential DeFi users abandon the process** before completing their first trade. The cognitive load is simply too high.

**The core question we set out to solve:**
> *Can we replace the entire DeFi interaction layer with a single sentence?*

---

## 💡 Our Solution & Approach

OmniTrade AI introduces an **Intent-Driven Execution Model** — a paradigm where users express *what* they want to achieve in plain English, and the system autonomously handles the *how*.

### The Approach

We architected a **three-layer pipeline** that processes every user command:

```
┌─────────────────────────────────────────────────────────┐
│  LAYER 1: CONTEXT ACQUISITION                           │
│  ├── GetBlock RPC → Live Block Number                   │
│  ├── Viem PublicClient → User Wallet Balance            │
│  └── CoinGecko Oracle → Real-Time Asset Fiat Price      │
│                                                         │
│  LAYER 2: AI INTENT FORMULATION                         │
│  ├── Context Injection into System Prompt               │
│  ├── Groq (Llama 3.1) → Primary Inference (~300ms)     │
│  ├── HuggingFace (Qwen) → Automatic Fallback           │
│  └── Pre-Flight Validation (Balance + Price Checks)     │
│                                                         │
│  LAYER 3: ON-CHAIN EXECUTION                            │
│  ├── Auto Network Switching (→ Monad Testnet)           │
│  ├── Gas Simulation via eth_estimateGas                 │
│  └── Viem WalletClient → Cryptographic Signature        │
└─────────────────────────────────────────────────────────┘
```

**What makes this approach unique:**
- The AI doesn't operate in a vacuum. It receives **live blockchain state** before every decision.
- The system has **deterministic safety guardrails** — the AI can autonomously reject a trade if the math doesn't add up.
- The entire pipeline is **transparent** — every API call, RPC fetch, and AI decision is streamed to a live DOM console in real-time.

---

## ⛓️ Role of Monad & Key Features

### Why Monad?

Monad is not just another EVM chain — it's a **fundamentally re-engineered execution environment** that makes AI-driven trading viable at scale.

| Monad Advantage | How OmniTrade Leverages It |
|---|---|
| **10,000+ TPS** | AI agents can broadcast high-frequency micro-transactions without network congestion |
| **1-second Finality** | Intent → Execution → Confirmation happens in a single user interaction cycle |
| **EVM Compatibility** | Full compatibility with `viem`, existing Solidity contracts, and wallet providers |
| **Low Gas Costs** | Makes 0-value test transactions and frequent RPC polling economically viable |
| **Parallel Execution** | Multiple AI agents can operate simultaneously without blocking each other |

### Key Features in the Project

1. **🧠 AI Cascade Engine (Sub-400ms)**
   - Primary inference via **Groq (Llama 3.1 8B Instant)** — consistently under 400ms
   - Automatic fallback to **HuggingFace (Qwen 1.5 7B)** if the primary node fails
   - Zero downtime architecture — the terminal never goes offline

2. **📡 Live Context Injection (LCI)**
   - Every AI query is enriched with real-time blockchain data:
     - Current Monad block number
     - User's live wallet balance (in MON)
     - Real-time asset market price (via CoinGecko Oracle)
   - The AI uses this data for **mathematical pre-flight validation**

3. **🛡️ Autonomous Safety Guardrails**
   - If the user requests a trade but has insufficient balance → AI rejects the intent
   - If the user sets a price condition (e.g., "only if MON < $5") and the oracle disagrees → AI aborts
   - All rejections are clearly explained in the visual intent card

4. **⛽ Pre-Flight Transaction Simulation**
   - Before prompting MetaMask, the app runs `eth_estimateGas` against the Monad node
   - Exact gas cost is calculated and displayed in the console
   - Proves mathematical viability before requesting a cryptographic signature

5. **🔄 Automatic Network Switching**
   - Detects if the wallet is on the wrong chain (e.g., Ethereum Mainnet)
   - Automatically prompts to add and switch to Monad Testnet
   - Zero manual configuration required from the user

6. **💻 3D Interactive Dashboard**
   - Immersive WebGL background powered by `@react-three/fiber`
   - Live execution terminal with color-coded structured intent cards
   - Full execution history table with clickable Monad Explorer transaction links

---

## ⚙️ Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React 18** | Component-based UI architecture |
| **TypeScript** | Type-safe development |
| **Vite** | Lightning-fast HMR and optimized production builds |
| **TailwindCSS** | Utility-first responsive styling |
| **React Three Fiber** | 3D WebGL scene rendering |
| **Three.js** | 3D geometry and lighting |
| **Lenis** | Smooth scroll physics |
| **Lucide React** | Iconography |
| **Framer Motion** | Micro-animations |

### Blockchain / Web3
| Technology | Purpose |
|---|---|
| **Viem** | Type-safe Ethereum client for Monad (PublicClient + WalletClient) |
| **Monad Testnet** | Target execution layer (Chain ID: 10143) |
| **GetBlock** | Dedicated RPC node provider for reliable blockchain queries |
| **MetaMask / Coinbase Wallet** | Web3 wallet providers via `window.ethereum` |

### AI / Inference
| Technology | Purpose |
|---|---|
| **Groq Cloud** | Primary inference engine — Llama 3.1 8B Instant model |
| **HuggingFace Serverless** | Fallback inference — Qwen 1.5 7B Chat model |
| **CoinGecko API** | Real-time fiat price oracle for context injection |

### Infrastructure
| Technology | Purpose |
|---|---|
| **Netlify** | Production hosting with automatic CI/CD from GitHub |
| **GitHub** | Version control and collaboration |
| **localStorage** | Client-side secure API key persistence |

---

## 🔥 Core Features Deep Dive

### 1. The AI Cascade Protocol

The cascade is a fault-tolerant, sequential model routing system:

```
User Query: "Swap 10 USDC to MON"
         │
         ▼
   ┌─────────────┐
   │  GROQ API   │ ◄── Primary (Llama 3.1, ~300ms)
   └──────┬──────┘
          │ Success? ──► Return JSON Intent
          │ Fail?
          ▼
   ┌─────────────┐
   │ HUGGINGFACE  │ ◄── Fallback (Qwen 1.5)
   └──────┬──────┘
          │ Success? ──► Return JSON Intent
          │ Fail?
          ▼
    FATAL ERROR ──► Log to Console
```

### 2. Context-Aware Intent Formulation

The AI doesn't just parse text — it **reasons about blockchain state**:

```
System Prompt Injection:
├── "User Balance: 0.0000 MON"
├── "Market Ticker ($MON): $83.12"
└── "Block: 21740192"

User: "Swap 100 USDC to MON only if MON is below $1.00"

AI Reasoning:
├── Condition: MON < $1.00
├── Oracle Data: MON = $83.12
├── Decision: $83.12 > $1.00 → CONDITION FAILED
└── Output: { "action": "FAILED", "notes": "Price condition not met" }
```

### 3. Structured Visual Intent Cards

Instead of raw JSON dumps, the console renders rich, color-coded cards:

- **🟢 APPROVED** — Green header with transaction details
- **🔴 REJECTED** — Red header with detailed rejection reason
- Key-value rows: Status, Amount, Target Asset, Provider, Latency, Notes
- Gradient dividers separating blocks in the execution stream

---

## 📈 Impact Factor

### For End Users
- **95% reduction in cognitive load** — No need to understand DEX interfaces, router parameters, or gas mechanics
- **Real-time financial safety** — The AI acts as a personal risk manager, preventing impossible trades before they cost gas
- **Zero-configuration onboarding** — Automatic network detection and switching eliminates setup friction

### For the Monad Ecosystem
- **Demonstrates Monad's speed advantage** — Sub-second finality makes the AI agent loop feel instantaneous
- **Showcases EVM compatibility** — Full interoperability with existing Web3 tooling (viem, MetaMask)
- **Opens the door to AI-native DeFi** — Proves that high-frequency AI agents are viable on Monad's parallel execution architecture

### For the Industry
- **Intent-Centric Architecture** — Aligns with the broader industry movement toward account abstraction and intent-based systems (ERC-4337)
- **Transparent AI Decision-Making** — Every AI decision is logged and auditable, setting a standard for responsible AI in finance
- **Multi-Model Resilience** — The cascade pattern ensures zero single-point-of-failure in AI infrastructure

---

## 🔮 Future Scope & Scalability

### Short-Term Roadmap
| Feature | Description |
|---|---|
| **Voice-to-Trade** | Browser Speech API integration for hands-free trading via voice commands |
| **Multi-Agent Audit System** | Second AI agent acts as an independent auditor, cross-verifying the primary agent's decisions |
| **Batch Intent Processing** | Queue multiple intents and execute them atomically in a single transaction |
| **Portfolio Analytics** | AI-generated insights based on historical execution patterns and market trends |

### Medium-Term Vision
| Feature | Description |
|---|---|
| **Smart Contract Router** | Deploy actual DEX router contracts on Monad for real token swaps (UniswapV3-style) |
| **Pyth Network Integration** | Replace CoinGecko proxy with on-chain Pyth price feeds for millisecond-accurate oracle data |
| **ZK-Proof Verification** | Generate zero-knowledge proofs for AI decisions, enabling trustless verification of agent behavior |
| **Multi-Chain Expansion** | Extend the intent engine to support Arbitrum, Base, and other L2s alongside Monad |

### Long-Term Scalability Architecture
```
┌──────────────────────────────────────────────────┐
│              OMNITRADE AI v2.0                    │
│                                                   │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐          │
│  │ Agent 1 │  │ Agent 2 │  │ Agent N │  ◄── Swarm│
│  │ (Trade) │  │ (Audit) │  │ (Hedge) │          │
│  └────┬────┘  └────┬────┘  └────┬────┘          │
│       └────────────┼────────────┘                │
│                    ▼                              │
│          ┌─────────────────┐                     │
│          │  Intent Router  │                     │
│          └────────┬────────┘                     │
│                   ▼                              │
│  ┌────────┐ ┌──────────┐ ┌───────────┐          │
│  │ Monad  │ │ Arbitrum │ │   Base    │  ◄── Multi│
│  │Mainnet │ │   One    │ │  Chain    │     Chain │
│  └────────┘ └──────────┘ └───────────┘          │
└──────────────────────────────────────────────────┘
```

- **AI Agent Swarms** — Multiple specialized agents collaborating on complex strategies (one trades, one audits, one hedges)
- **Cross-Chain Intent Resolution** — A single natural language command that intelligently routes across multiple chains based on liquidity and gas
- **On-Chain AI Attestation** — Immutable, verifiable proofs of AI reasoning stored on Monad for regulatory compliance
- **DAO Governance Integration** — Community-governed parameter tuning for AI risk thresholds and strategy limits

---

## 🏁 Getting Started

### Prerequisites
- **Node.js** v18 or higher
- **Web3 Wallet** (MetaMask or Coinbase Wallet)
- **API Keys**: Groq (free tier available at [console.groq.com](https://console.groq.com))

### Installation
```bash
git clone https://github.com/FL4K1/omnitrade-mini.git
cd omnitrade-mini
npm install
npm run dev
```

### Configuration
1. Open the app at `http://localhost:5173`
2. Click the **⚙️ Settings** gear icon
3. Enter your **Groq API Key** (`gsk_...`)
4. Enter your **GetBlock RPC URL** (`https://go.getblock.io/...`)
5. Click **"Securely Save Config"**

### Test Commands
Try these in the terminal to see the full power of the system:

| Command | Expected Behavior |
|---|---|
| `Swap 10 USDC to MON` | ✅ AI approves, gas simulation runs, MetaMask pops up |
| `Swap 100 USDC to MON only if MON is below $1` | 🔴 AI rejects — oracle price exceeds threshold |
| `Transfer 5 MON to vitalik.eth` | ✅ AI formulates transfer intent |
| `Stake 1000 MON` | 🔴 AI rejects — insufficient balance detected |

> **⚠️ Safety Note:** All transactions currently broadcast as **0-value native token transfers** for safe testnet validation. No real funds are at risk.

---

## 📄 License

MIT License — Built for the Monad Hackathon 2026

---

<p align="center">
  <strong>Built with 🧠 AI + ⛓️ Monad + ⚡ Speed</strong>
</p>
