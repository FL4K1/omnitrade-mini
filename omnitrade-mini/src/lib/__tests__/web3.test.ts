import { afterEach, describe, expect, it, vi } from 'vitest';
import { monadTestnet } from 'viem/chains';

const {
  mockGetBlockNumber,
  mockGetBalance,
  mockEstimateGas,
  mockCreatePublicClient,
} = vi.hoisted(() => {
  const getBlockNumber = vi.fn();
  const getBalance = vi.fn();
  const estimateGas = vi.fn();
  const createPublicClient = vi.fn(() => ({
    getBlockNumber,
    getBalance,
    estimateGas,
  }));
  return {
    mockGetBlockNumber: getBlockNumber,
    mockGetBalance: getBalance,
    mockEstimateGas: estimateGas,
    mockCreatePublicClient: createPublicClient,
  };
});

vi.mock('viem', async () => {
  const actual = await vi.importActual<typeof import('viem')>('viem');
  return {
    ...actual,
    createPublicClient: mockCreatePublicClient,
  };
});

import { DEFAULT_RPC, executeIntentOnChain, getLiveContext } from '../web3';

describe('web3 module', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses official Monad Testnet RPC as default', () => {
    expect(DEFAULT_RPC).toBe(monadTestnet.rpcUrls.default.http[0]);
  });

  it('injects live RPC block, balance, and CoinGecko price into context', async () => {
    mockGetBlockNumber.mockResolvedValueOnce(123456n);
    mockGetBalance.mockResolvedValueOnce(2500000000000000000n);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ solana: { usd: 150.25 } }),
      })
    );

    const ctx = await getLiveContext('0x0000000000000000000000000000000000000001');
    expect(ctx).toBe(
      'Live Context -> Block: 123456 | User Balance: 2.5000 MON | Market Ticker ($MON): $150.25'
    );
  });

  it('switches/adds chain on 4902, runs gas simulation with custom RPC, and submits tx', async () => {
    mockEstimateGas.mockResolvedValueOnce(21000n);
    const mockWalletClient = {
      getChainId: vi.fn().mockResolvedValueOnce(1),
      switchChain: vi
        .fn()
        .mockRejectedValueOnce({ code: 4902, message: 'Chain not added' })
        .mockResolvedValueOnce(undefined),
      addChain: vi.fn().mockResolvedValueOnce(undefined),
      sendTransaction: vi.fn().mockResolvedValueOnce('0xabc123def456'),
    };

    const logs: string[] = [];
    const hash = await executeIntentOnChain(
      JSON.stringify({ action: 'SWAP', amount: '10', asset_in: 'USDC' }),
      (m) => logs.push(m),
      mockWalletClient,
      '0x0000000000000000000000000000000000000001',
      'https://custom.rpc.example'
    );

    expect(hash).toBe('0xabc123def456');
    expect(mockWalletClient.addChain).toHaveBeenCalledWith({ chain: monadTestnet });
    expect(mockCreatePublicClient).toHaveBeenCalledTimes(1);
    expect(mockEstimateGas).toHaveBeenCalledTimes(1);
    expect(logs.some((l) => l.includes('Estimated Gas: 21000 units'))).toBe(true);
  });

  it('rejects execution when wallet is disconnected', async () => {
    const logs: string[] = [];
    await expect(
      executeIntentOnChain(JSON.stringify({ action: 'SWAP' }), (m) => logs.push(m))
    ).rejects.toThrow(/Wallet not connected/);
  });
});
