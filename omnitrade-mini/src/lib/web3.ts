import { createPublicClient, createWalletClient, custom, http, parseEther } from 'viem';
import { monadTestnet } from 'viem/chains';

// Hardcoded default fallback (can be overridden by GetBlock URL)
const DEFAULT_RPC = 'https://rpc-devnet.monad.xyz';

export function getPublicClient(getBlockUrl?: string) {
  return createPublicClient({
    chain: monadTestnet,
    transport: http(getBlockUrl || DEFAULT_RPC),
  });
}

// Fetch live blockchain data to inject into AI strategies
export async function getLiveContext(address?: string, getBlockUrl?: string) {
  const client = getPublicClient(getBlockUrl);
  let balance = "0";
  try {
    const blockNumber = await client.getBlockNumber();
    if (address) {
      const bal = await client.getBalance({ address: address as any });
      balance = (Number(bal) / 1e18).toFixed(4);
    }
    
    // Fetch live proxy oracle price (Solana as stand-in)
    let monPriceStr = "API Offline";
    try {
      const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd");
      const data = await res.json();
      if (data.solana && data.solana.usd) {
        monPriceStr = `$${data.solana.usd}`;
      }
    } catch (e) {
      monPriceStr = "Unavailable";
    }

    return `Live Context -> Block: ${blockNumber} | User Balance: ${balance} MON | Market Ticker ($MON): ${monPriceStr}`;
  } catch (e) {
    return 'Live Context -> Unable to fetch. Assume testnet fallback values.';
  }
}

// Connect the browser wallet helper
export async function connectWallet() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error("No Web3 wallet installed! Please install MetaMask or similar.");
  }
  
  const walletClient = createWalletClient({
    chain: monadTestnet,
    transport: custom(window.ethereum)
  });
  
  // Request account access
  const [address] = await walletClient.requestAddresses();
  return { walletClient, address };
}

// Actually execute the parsed AI Intent
export async function executeIntentOnChain(
  intentJson: string, 
  onLog: (msg: string) => void,
  walletClient?: any,
  address?: string
): Promise<string> {
  onLog("🔧 [Web3] Parsing intent for on-chain execution...");
  
  if (!walletClient || !address) {
    onLog("❌ [Web3 Error] Wallet not connected! Please connect your wallet first.");
    throw new Error("Wallet not connected");
  }

  try {
    const intent = JSON.parse(intentJson);
    onLog(`🔧 [Web3] Action: ${intent.action || 'SWAP'} | Amount: ${intent.amount || '0'} ${intent.asset_in || 'Token'}`);
    
    onLog("⚡ [Wallet] Verifying correct network layer...");
    
    // Automatically switch chains if not on Monad Testnet
    const currentChainId = await walletClient.getChainId();
    if (currentChainId !== monadTestnet.id) {
      onLog(`🔄 [Wallet] Network mismatch detected. Prompting switch to Monad Testnet...`);
      try {
        await walletClient.switchChain({ id: monadTestnet.id });
      } catch (switchErr: any) {
        // Error code 4902 indicates the chain isn't added yet
        if (switchErr.code === 4902 || (switchErr.message && switchErr.message.includes('not been added'))) {
          onLog(`🔄 [Wallet] Chain not found. Prompting to add Monad Testnet to wallet...`);
          await walletClient.addChain({ chain: monadTestnet });
          await walletClient.switchChain({ id: monadTestnet.id });
        } else {
          throw switchErr;
        }
      }
    }

    onLog("⚡ [Wallet] Running Pre-Flight transaction simulation...");
    const publicClient = getPublicClient();
    try {
      const gasEstimate = await publicClient.estimateGas({
        account: address as any,
        to: address as any,
        value: parseEther('0')
      });
      onLog(`⛽ [Simulation] Estimated Gas: ${gasEstimate.toString()} units`);
    } catch (simErr: any) {
      onLog(`⚠️ [Simulation Warning] Gas estimation failed: ${simErr.message.split('\n')[0]}`);
    }

    onLog("⚡ [Wallet] Requesting signature for 0-value test transaction...");

    // Sending a 0-value transaction to the user's own address for safe testing without mock contracts
    const txHash = await walletClient.sendTransaction({
      account: address,
      to: address,
      value: parseEther('0'),
      chain: monadTestnet
    });
    
    onLog(`✅ [Monad] Transaction Submitted! Hash: ${txHash.slice(0, 10)}...${txHash.slice(-8)}`);
    return txHash;

  } catch (err: any) {
    onLog(`❌ [Web3 Error] ${err.message}`);
    throw err;
  }
}
