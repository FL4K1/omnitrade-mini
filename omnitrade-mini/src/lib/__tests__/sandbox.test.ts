import { describe, expect, it } from 'vitest';
import {
  evaluateSandboxIntent,
  parseContextTelemetry,
  runSandboxCascade,
} from '../sandbox';

describe('parseContextTelemetry', () => {
  it('extracts block, balance, and price from live context string', () => {
    const parsed = parseContextTelemetry(
      'Live Context -> Block: 21740192 | User Balance: 12.5000 MON | Market Ticker ($MON): $142.8'
    );

    expect(parsed).toEqual({
      block: '21740192',
      balanceMon: '12.5000',
      marketPriceUsd: '$142.8',
      numericPriceUsd: 142.8,
    });
  });

  it('handles unavailable fields safely', () => {
    const parsed = parseContextTelemetry('Live Context -> Block: RPC Offline | Market Ticker ($MON): Unavailable');
    expect(parsed.numericPriceUsd).toBeNull();
    expect(parsed.balanceMon).toBe('0.0000');
  });
});

describe('evaluateSandboxIntent', () => {
  it('approves valid swaps when no guardrail is violated', () => {
    const { parsedIntent, simulatedProvider } = evaluateSandboxIntent(
      'Swap 10 USDC to MON',
      12.5,
      142.8
    );

    expect(parsedIntent.action).toBe('SWAP');
    expect(parsedIntent.amount).toBe('10');
    expect(parsedIntent.asset_in).toBe('USDC');
    expect(parsedIntent.asset_out).toBe('MON');
    expect(simulatedProvider).toBe('groq');
  });

  it('rejects conditional trades when market price exceeds threshold', () => {
    const { parsedIntent } = evaluateSandboxIntent(
      'Swap 100 USDC to MON only if MON is below $1',
      12.5,
      142.8
    );

    expect(parsedIntent.action).toBe('FAILED');
    expect(parsedIntent.notes).toMatch(/Price guardrail triggered/);
  });

  it('rejects native MON actions exceeding wallet balance', () => {
    const { parsedIntent } = evaluateSandboxIntent('Stake 5000 MON', 12.5, 142.8);

    expect(parsedIntent.action).toBe('FAILED');
    expect(parsedIntent.notes).toMatch(/Insufficient MON balance/);
  });

  it('demonstrates HuggingFace fallback for transfer intents', async () => {
    const logs: string[] = [];
    const result = await runSandboxCascade(
      'Transfer 2.5 MON to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      'Live Context -> Block: 21740192 | User Balance: 12.5000 MON | Market Ticker ($MON): $142.80',
      (m) => logs.push(m)
    );

    expect(result.providerUsed).toBe('huggingface');
    expect(result.parsedIntent.action).toBe('TRANSFER');
    expect(logs.some((l) => l.includes('failing over to HuggingFace'))).toBe(true);
  });
});
