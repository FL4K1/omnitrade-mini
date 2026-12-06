import { afterEach, describe, expect, it, vi } from 'vitest';
import { extractJsonObject, formulateTradingIntent } from '../ai-cascade';

describe('extractJsonObject', () => {
  it('parses clean JSON payloads', () => {
    const parsed = extractJsonObject(
      JSON.stringify({
        action: 'SWAP',
        amount: '10',
        asset_in: 'USDC',
        asset_out: 'MON',
        notes: 'Swap USDC for MON',
      })
    );

    expect(parsed).toEqual({
      action: 'SWAP',
      amount: '10',
      asset_in: 'USDC',
      asset_out: 'MON',
      notes: 'Swap USDC for MON',
    });
  });

  it('extracts JSON wrapped in markdown fences', () => {
    const parsed = extractJsonObject(
      '```json\n{"action":"failed","amount":"100","asset_in":"USDC","asset_out":"MON","notes":"Price too high"}\n```'
    );

    expect(parsed.action).toBe('FAILED');
    expect(parsed.notes).toBe('Price too high');
  });

  it('throws on unsupported actions', () => {
    expect(() =>
      extractJsonObject('{"action":"LEVERAGE","amount":"5","asset_in":"MON"}')
    ).toThrow(/Invalid intent action/);
  });
});

describe('formulateTradingIntent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses Groq as primary provider when available', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                action: 'SWAP',
                amount: '10',
                asset_in: 'USDC',
                asset_out: 'MON',
                notes: 'Primary route ready',
              }),
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const logs: string[] = [];
    const result = await formulateTradingIntent(
      'Swap 10 USDC to MON',
      'Live Context -> Block: 100 | User Balance: 5.0000 MON | Market Ticker ($MON): $120',
      { groq: 'gsk_test_key', huggingface: 'hf_test_key' },
      (m) => logs.push(m)
    );

    expect(result.providerUsed).toBe('groq');
    expect(result.parsedIntent.action).toBe('SWAP');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(logs.some((l) => l.includes('Success using GROQ'))).toBe(true);
  });

  it('falls back to HuggingFace when Groq fails or returns invalid JSON', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => 'Rate limit exceeded',
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            generated_text:
              'Here is the intent: {"action":"TRANSFER","amount":"2","asset_in":"MON","asset_out":null,"notes":"Fallback succeeded"}',
          },
        ],
      });
    vi.stubGlobal('fetch', fetchMock);

    const logs: string[] = [];
    const result = await formulateTradingIntent(
      'Transfer 2 MON',
      'Live Context -> Block: 100 | User Balance: 5.0000 MON | Market Ticker ($MON): $120',
      { groq: 'gsk_test_key', huggingface: 'hf_test_key' },
      (m) => logs.push(m)
    );

    expect(result.providerUsed).toBe('huggingface');
    expect(result.parsedIntent.action).toBe('TRANSFER');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logs.some((l) => l.includes('GROQ failed'))).toBe(true);
    expect(logs.some((l) => l.includes('Success using HUGGINGFACE'))).toBe(true);
  });

  it('throws descriptive error when all providers fail', async () => {
    const logs: string[] = [];
    await expect(
      formulateTradingIntent('Swap 10 USDC to MON', 'context', { groq: '', huggingface: '' }, (m) =>
        logs.push(m)
      )
    ).rejects.toThrow(/All AI providers in the cascade failed/);
    expect(logs.some((l) => l.includes('GROQ failed'))).toBe(true);
    expect(logs.some((l) => l.includes('HUGGINGFACE failed'))).toBe(true);
  });
});
