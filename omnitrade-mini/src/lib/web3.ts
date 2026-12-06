import { createPublicClient, createWalletClient, custom, formatEther, http, parseEther } from 'viem';
import { monadTestnet } from 'viem/chains';

// Official Monad Testnet RPC fallback (can be overridden by GetBlock URL)
export const DEFAULT_RPC = monadTestnet.rpcUrls.default.http[0];

export function getPublicClient(getBlockUrl?: string) {
  const endpoint = getBlockUrl?.trim() || DEFAULT_RPC;
  return createPublicClient({
    chain: monadTestnet,
    transport: http(endpoint),
  });
}

/**
 * Fetch live blockchain telemetry and proxy market price to inject into AI strategies.
 */
export async function getLiveContext(address?: string, getBlockUrl?: string): Promise<string> {
  const client = getPublicClient(getBlockUrl);
  let blockLabel = 'Unavailable';
  let balance = '0.0000';

  try {
    const blockNumber = await client.getBlockNumber();
    blockLabel = blockNumber.toString();
    if (address) {
      const bal = await client.getBalance({ address: address as `0x${string}` });
      balance = Number(formatEther(bal)).toFixed(4);
    }
  } catch {
    blockLabel = 'RPC Offline (Fallback)';
  }

  // Fetch live CoinGecko proxy price (SOL ticker used as testnet market oracle stand-in)
  let monPriceStr = 'Unavailable';
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd');
    if (res.ok) {
      const data = await res.json();
      if (data.solana && typeof data.solana.usd === 'number') {
        monPriceStr = `$${data.solana.usd}`;
      }
    }
  } catch {
    monPriceStr = 'Unavailable';
  }

  return `Live Context -> Block: ${blockLabel} | User Balance: ${balance} MON | Market Ticker ($MON): ${monPriceStr}`;
}

/**
 * Connect the browser EIP-1193 wallet provider (MetaMask / Coinbase Wallet).
 */
export async function connectWallet() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('No Web3 wallet installed! Please install MetaMask or launch Sandbox Demo mode.');
  }

  const walletClient = createWalletClient({
    chain: monadTestnet,
    transport: custom(window.ethereum),
  });

  const [address] = await walletClient.requestAddresses();
  return { walletClient, address };
}

/**
 * Switch to Monad Testnet if needed, simulate gas via eth_estimateGas, and submit 0-value test tx.
 */
export async function executeIntentOnChain(
  intentJson: string,
  onLog: (msg: string) => void,
  walletClient?: any,
  address?: string,
  rpcUrl?: string
): Promise<string> {
  onLog('🔧 [Web3] Parsing intent for on-chain execution...');

  if (!walletClient || !address) {
    onLog('❌ [Web3 Error] Wallet not connected! Please connect your wallet first.');
    throw new Error('Wallet not connected');
  }

  try {
    const intent = JSON.parse(intentJson);
    onLog(`🔧 [Web3] Action: ${intent.action || 'SWAP'} | Amount: ${intent.amount || '0'} ${intent.asset_in || 'Token'}`);
    onLog('⚡ [Wallet] Verifying correct network layer...');

    const currentChainId = await walletClient.getChainId();
    if (currentChainId !== monadTestnet.id) {
      onLog('🔄 [Wallet] Network mismatch detected. Prompting switch to Monad Testnet...');
      try {
        await walletClient.switchChain({ id: monadTestnet.id });
      } catch (switchErr: any) {
        if (switchErr?.code === 4902 || switchErr?.message?.includes('not been added')) {
          onLog('🔄 [Wallet] Chain not found. Prompting to add Monad Testnet to wallet...');
          await walletClient.addChain({ chain: monadTestnet });
          await walletClient.switchChain({ id: monadTestnet.id });
        } else {
          throw switchErr;
        }
      }
    }

    onLog('⚡ [Wallet] Running Pre-Flight transaction simulation...');
    const publicClient = getPublicClient(rpcUrl);
    try {
      const gasEstimate = await publicClient.estimateGas({
        account: address as `0x${string}`,
        to: address as `0x${string}`,
        value: parseEther('0'),
      });
      onLog(`⛽ [Simulation] Estimated Gas: ${gasEstimate.toString()} units`);
    } catch (simErr: any) {
      const reason = typeof simErr?.message === 'string' ? simErr.message.split('\n')[0] : 'Simulation unavailable';
      onLog(`⚠️ [Simulation Warning] Gas estimation failed: ${reason}`);
    }

    onLog('⚡ [Wallet] Requesting signature for 0-value test transaction...');

    const txHash = await walletClient.sendTransaction({
      account: address as `0x${string}`,
      to: address as `0x${string}`,
      value: parseEther('0'),
      chain: monadTestnet,
    });

    onLog(`✅ [Monad] Transaction Submitted! Hash: ${txHash.slice(0, 10)}...${txHash.slice(-8)}`);
    return txHash;
  } catch (err: any) {
    onLog(`❌ [Web3 Error] ${err.message}`);
    throw err;
  }
}
