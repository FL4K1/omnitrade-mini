import type { AIProvider, ParsedIntent } from './ai-cascade';

export const SANDBOX_ADDRESS = '0x71C9a4F3b2E8d105C4A8f92B6E1c3D7a04829E4A';
export const SANDBOX_BALANCE_MON = 12.5;
export const FALLBACK_ORACLE_PRICE_USD = 142.8;

export interface StrategyPreset {
  id: string;
  label: string;
  tag: 'Approve' | 'Price Guard' | 'Balance Guard' | 'Fallback';
  query: string;
}

export const STRATEGY_PRESETS: StrategyPreset[] = [
  {
    id: 'swap-usdc',
    label: 'Swap 10 USDC → MON',
    tag: 'Approve',
    query: 'Swap 10 USDC to MON',
  },
  {
    id: 'price-guardrail',
    label: 'Conditional MON < $1',
    tag: 'Price Guard',
    query: 'Swap 100 USDC to MON only if MON is below $1',
  },
  {
    id: 'balance-guardrail',
    label: 'Stake 5000 MON',
    tag: 'Balance Guard',
    query: 'Stake 5000 MON',
  },
  {
    id: 'transfer-fallback',
    label: 'Transfer 2.5 MON',
    tag: 'Fallback',
    query: 'Transfer 2.5 MON to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
  },
];

export interface TelemetrySnapshot {
  block: string;
  balanceMon: string;
  marketPriceUsd: string;
  numericPriceUsd: number | null;
}

/**
 * Parse the Live Context injection string into structured telemetry values for UI cards.
 */
export function parseContextTelemetry(contextStr: string): TelemetrySnapshot {
  const blockMatch = contextStr.match(/Block:\s*([^|]+)/i);
  const balMatch = contextStr.match(/User Balance:\s*([\d.]+)\s*MON/i);
  const priceMatch = contextStr.match(/Market Ticker \(\$MON\):\s*([^|]+)/i);

  const marketPriceUsd = priceMatch ? priceMatch[1].trim() : 'Unavailable';
  const numericMatch = marketPriceUsd.match(/[\d.]+/);

  return {
    block: blockMatch ? blockMatch[1].trim() : 'Unavailable',
    balanceMon: balMatch ? balMatch[1].trim() : '0.0000',
    marketPriceUsd,
    numericPriceUsd: numericMatch ? Number(numericMatch[0]) : null,
  };
}

/**
 * Deterministic natural-language trading intent evaluator for Sandbox Demo mode.
 * Mirrors the exact safety guardrails (balance + price oracle threshold) without external API keys.
 */
export function evaluateSandboxIntent(
  userQuery: string,
  balanceMon: number,
  oraclePriceUsd: number
): { parsedIntent: ParsedIntent; simulatedProvider: AIProvider } {
  const normalized = userQuery.trim();
  const lower = normalized.toLowerCase();

  // Extract first amount + asset pair
  const amountMatch = normalized.match(/(\d+(?:\.\d+)?)/);
  const amount = amountMatch ? amountMatch[1] : '10';
  const numericAmount = Number(amount);

  const isStake = /\bstake\b/i.test(lower);
  const isTransfer = /\b(transfer|send)\b/i.test(lower);
  const action: ParsedIntent['action'] = isStake ? 'STAKE' : isTransfer ? 'TRANSFER' : 'SWAP';

  let assetIn = 'USDC';
  let assetOut: string | null = 'MON';

  const swapPair = normalized.match(/\b(\d+(?:\.\d+)?)\s*([a-zA-Z]{2,10})\s+(?:to|for|into)\s+([a-zA-Z]{2,10})\b/i);
  if (swapPair) {
    assetIn = swapPair[2].toUpperCase();
    assetOut = swapPair[3].toUpperCase();
  } else {
    const singleAsset = normalized.match(/\b(\d+(?:\.\d+)?)\s*([a-zA-Z]{2,10})\b/i);
    if (singleAsset) {
      assetIn = singleAsset[2].toUpperCase();
    }
    assetOut = isStake ? 'stMON' : isTransfer ? null : 'MON';
  }

  // Guardrail 1: Price threshold check (e.g., "only if MON is below $1" or "< $10")
  const belowMatch = lower.match(/(?:below|under|<)\s*\$?\s*(\d+(?:\.\d+)?)/);
  if (belowMatch) {
    const threshold = Number(belowMatch[1]);
    if (oraclePriceUsd >= threshold) {
      return {
        parsedIntent: {
          action: 'FAILED',
          amount,
          asset_in: assetIn,
          asset_out: assetOut,
          notes: `Price guardrail triggered: market oracle ($${oraclePriceUsd.toFixed(2)}) exceeds threshold (< $${threshold}).`,
        },
        simulatedProvider: 'groq',
      };
    }
  }

  const aboveMatch = lower.match(/(?:above|over|>)\s*\$?\s*(\d+(?:\.\d+)?)/);
  if (aboveMatch) {
    const threshold = Number(aboveMatch[1]);
    if (oraclePriceUsd <= threshold) {
      return {
        parsedIntent: {
          action: 'FAILED',
          amount,
          asset_in: assetIn,
          asset_out: assetOut,
          notes: `Price guardrail triggered: market oracle ($${oraclePriceUsd.toFixed(2)}) is not above threshold (> $${threshold}).`,
        },
        simulatedProvider: 'groq',
      };
    }
  }

  // Guardrail 2: Native MON balance check
  if (assetIn === 'MON' && numericAmount > balanceMon) {
    return {
      parsedIntent: {
        action: 'FAILED',
        amount,
        asset_in: assetIn,
        asset_out: assetOut,
        notes: `Insufficient MON balance: requested ${numericAmount} MON, wallet holds ${balanceMon.toFixed(4)} MON.`,
      },
      simulatedProvider: 'groq',
    };
  }

  // Simulate primary Groq -> HuggingFace fallback on transfer/fallback flows
  const simulatedProvider: AIProvider = isTransfer ? 'huggingface' : 'groq';

  const notes =
    action === 'TRANSFER'
      ? `Validated ${amount} ${assetIn} transfer within ${balanceMon.toFixed(2)} MON balance via Qwen fallback.`
      : action === 'STAKE'
        ? `Validated ${amount} ${assetIn} staking intent against Monad validator pool.`
        : `Validated ${amount} ${assetIn} -> ${assetOut ?? 'MON'} route at $${oraclePriceUsd.toFixed(2)} oracle quote.`;

  return {
    parsedIntent: {
      action,
      amount,
      asset_in: assetIn,
      asset_out: assetOut,
      notes,
    },
    simulatedProvider,
  };
}

export interface SandboxExecutionResult {
  parsedIntent: ParsedIntent;
  providerUsed: AIProvider;
  executionTime: number;
  gasEstimate: string;
}

/**
 * Run a transparent, local-only Sandbox pipeline simulation (never submits a real on-chain tx).
 */
export async function runSandboxCascade(
  userQuery: string,
  contextStr: string,
  onLog: (msg: string) => void
): Promise<SandboxExecutionResult> {
  const snapshot = parseContextTelemetry(contextStr);
  const oraclePrice = snapshot.numericPriceUsd ?? FALLBACK_ORACLE_PRICE_USD;
  const { parsedIntent, simulatedProvider } = evaluateSandboxIntent(
    userQuery,
    SANDBOX_BALANCE_MON,
    oraclePrice
  );

  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  onLog('▶️ [SANDBOX] Attempting Groq (Llama 3.1 8B Instant)...');
  await delay(140);

  if (simulatedProvider === 'huggingface') {
    onLog('⚠️ [SANDBOX] Groq rate-limit simulated — failing over to HuggingFace...');
    onLog('▶️ [SANDBOX] Attempting HuggingFace (Qwen 1.5 7B Serverless)...');
    await delay(160);
    onLog('✅ [SANDBOX] Fallback success using HUGGINGFACE!');
    return {
      parsedIntent,
      providerUsed: 'huggingface',
      executionTime: 300,
      gasEstimate: '21000',
    };
  }

  onLog('✅ [SANDBOX] Success using GROQ!');
  return {
    parsedIntent,
    providerUsed: 'groq',
    executionTime: 184,
    gasEstimate: '21000',
  };
}
