<div align="center">

# ⚡ OmniTrade AI

**Natural-language Web3 trading intent terminal with fault-tolerant AI cascade, live Monad Testnet context injection, and pre-flight transaction simulation.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-onni--trade.netlify.app-8b5cf6?style=for-the-badge&logo=netlify&logoColor=white)](https://onni-trade.netlify.app)
[![GitHub Repo](https://img.shields.io/badge/GitHub-FL4K1%2Fomnitrade--mini-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/FL4K1/omnitrade-mini)

![React](https://img.shields.io/badge/React-18.2-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)
![Viem](https://img.shields.io/badge/Viem-2.13-1C1C1C?style=flat-square&logo=ethereum&logoColor=white)
![Monad Testnet](https://img.shields.io/badge/Monad%20Testnet-Chain%2010143-7c3aed?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-16%2F16%20Passing-22c55e?style=flat-square)

</div>

> See the [root README](../README.md) for full architecture diagrams, engineering highlights, and verified checks.

## Product Walkthrough

<table>
  <tr>
    <td width="50%">
      <img src="../docs/screenshots/01-dashboard-overview.png" alt="OmniTrade AI Main Dashboard Overview" />
      <br />
      <strong>1. Telemetry & Intent Terminal</strong> — WebGL backdrop, live telemetry strip, and 1-click strategy presets.
    </td>
    <td width="50%">
      <img src="../docs/screenshots/02-sandbox-approved-swap.png" alt="Approved Swap Intent and Gas Simulation" />
      <br />
      <strong>2. Intent Resolution & Pre-Flight Gas Sim</strong> — Structured intent card with simulated <code>eth_estimateGas</code>.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="../docs/screenshots/03-guardrail-rejection-and-history.png" alt="Autonomous Guardrail Rejection and Multi-Provider History" />
      <br />
      <strong>3. Guardrail Abort & Multi-Provider History</strong> — Price-threshold rejection and Groq/HuggingFace history logs.
    </td>
    <td width="50%">
      <img src="../docs/screenshots/04-provider-config-modal.png" alt="Provider Configuration Modal" />
      <br />
      <strong>4. Provider Configuration Modal</strong> — Local browser storage configuration for Groq, HuggingFace, and Monad RPC.
    </td>
  </tr>
</table>

## Quick Start

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run type-check
npm run lint
npm test
npm run build
```
