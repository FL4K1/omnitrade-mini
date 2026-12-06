import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import Lenis from '@studio-freight/lenis';
import * as THREE from 'three';
import {
  Activity,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  History,
  Play,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { APIKeys, formulateTradingIntent, ParsedIntent } from './lib/ai-cascade';
import {
  FALLBACK_ORACLE_PRICE_USD,
  parseContextTelemetry,
  runSandboxCascade,
  SANDBOX_ADDRESS,
  SANDBOX_BALANCE_MON,
  STRATEGY_PRESETS,
} from './lib/sandbox';
import { connectWallet, DEFAULT_RPC, executeIntentOnChain, getLiveContext } from './lib/web3';

function MonadNode() {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (meshRef.current && glowRef.current) {
      meshRef.current.rotation.x += delta * 0.25;
      meshRef.current.rotation.y += delta * 0.65;
      glowRef.current.rotation.x -= delta * 0.15;
      glowRef.current.rotation.y -= delta * 0.45;

      const scale = 1 + Math.sin(state.clock.elapsedTime * 1.6) * 0.04;
      meshRef.current.scale.set(scale, scale, scale);
    }
  });

  return (
    <group position={[0, 0.4, 0]}>
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[1.15, 0]} />
        <meshStandardMaterial color="#8b5cf6" wireframe opacity={0.55} transparent />
      </mesh>
      <mesh ref={glowRef}>
        <torusGeometry args={[1.75, 0.018, 16, 100]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

function Scene() {
  return (
    <Canvas camera={{ position: [0, 0, 6.5] }} dpr={[1, 1.5]}>
      <ambientLight intensity={0.25} />
      <spotLight position={[5, 5, 5]} intensity={1.8} color="#d8b4fe" />
      <pointLight position={[-5, -5, -5]} intensity={1} color="#3b82f6" />
      <MonadNode />
      <Stars radius={55} depth={50} count={2400} factor={4} saturation={0.5} fade speed={1} />
      <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.25} />
    </Canvas>
  );
}

const defaultKeys: APIKeys = {
  groq: import.meta.env.VITE_GROQ_API_KEY || '',
  huggingface: import.meta.env.VITE_HF_API_KEY || '',
};

type ExecutionStatus = 'success' | 'simulated' | 'failed';

interface HistoryEntry {
  id: string;
  intent: string;
  provider: string;
  txHash: string;
  time: string;
  status: ExecutionStatus;
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [showSettings, setShowSettings] = useState(false);
  const [keys, setKeys] = useState<APIKeys>(defaultKeys);
  const [rpcUrl, setRpcUrl] = useState(import.meta.env.VITE_GETBLOCK_RPC_URL || '');

  const [logs, setLogs] = useState<string[]>([]);
  const [query, setQuery] = useState(STRATEGY_PRESETS[0].query);
  const [isExecuting, setIsExecuting] = useState(false);

  // Web3 & Sandbox state
  const [walletClient, setWalletClient] = useState<any>(null);
  const [address, setAddress] = useState<string>('');
  const [sandboxMode, setSandboxMode] = useState<boolean>(false);

  // Telemetry state
  const [telemetry, setTelemetry] = useState({
    block: '10143 Ready',
    balance: '—',
    oraclePrice: 'Live on Run',
  });

  // History state
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const logEndRef = useRef<HTMLDivElement>(null);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  }, []);

  // Load persisted config and history safely
  useEffect(() => {
    const parsedKeys = safeParseJson<Partial<APIKeys>>(localStorage.getItem('omni_keys'), {});
    if (parsedKeys.groq || parsedKeys.huggingface) {
      setKeys({
        groq: parsedKeys.groq || defaultKeys.groq,
        huggingface: parsedKeys.huggingface || defaultKeys.huggingface,
      });
    }

    const savedRpc = localStorage.getItem('omni_rpc');
    if (savedRpc) setRpcUrl(savedRpc);

    const savedHistory = safeParseJson<Array<Partial<HistoryEntry> & { success?: boolean }>>(
      localStorage.getItem('omni_history'),
      []
    );
    if (Array.isArray(savedHistory) && savedHistory.length > 0) {
      const normalized: HistoryEntry[] = savedHistory.map((item) => ({
        id: item.id || Math.random().toString(36).slice(2, 11),
        intent: item.intent || 'Intent',
        provider: item.provider || 'groq',
        txHash: item.txHash || 'N/A',
        time: item.time || '',
        status: item.status ?? (item.success ? 'success' : 'failed'),
      }));
      setHistory(normalized);
    }
  }, []);

  // Close settings modal on Escape
  useEffect(() => {
    if (!showSettings) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSettings(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSettings]);

  // Smooth scrolling via Lenis
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (logEndRef.current && isExecuting) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [logs, isExecuting]);

  const appendHistory = useCallback((entry: HistoryEntry) => {
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 25);
      localStorage.setItem('omni_history', JSON.stringify(next));
      return next;
    });
  }, []);

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('omni_history');
  };

  const saveConfig = () => {
    localStorage.setItem('omni_keys', JSON.stringify(keys));
    localStorage.setItem('omni_rpc', rpcUrl);
    setShowSettings(false);
    addLog('🔧 Provider configuration saved to browser localStorage.');
  };

  const resetConfig = () => {
    setKeys(defaultKeys);
    setRpcUrl('');
    localStorage.removeItem('omni_keys');
    localStorage.removeItem('omni_rpc');
    addLog('🔄 Provider configuration reset to defaults.');
  };

  const handleConnectWallet = async () => {
    try {
      const { walletClient: client, address: addr } = await connectWallet();
      setSandboxMode(false);
      setWalletClient(client);
      setAddress(addr);
      setTelemetry((prev) => ({ ...prev, balance: 'Fetching...' }));
      addLog(`💼 Wallet connected: ${addr.slice(0, 6)}...${addr.slice(-4)}`);
    } catch (err: any) {
      addLog(`❌ Wallet Error: ${err.message}`);
    }
  };

  const toggleSandboxMode = () => {
    if (sandboxMode) {
      setSandboxMode(false);
      setTelemetry({
        block: '10143 Ready',
        balance: address ? 'Fetching...' : '—',
        oraclePrice: 'Live on Run',
      });
      addLog('🔌 Exited Sandbox Demo mode.');
      return;
    }

    setWalletClient(null);
    setAddress('');
    setSandboxMode(true);
    setTelemetry({
      block: '#21,740,192 (Sim)',
      balance: `${SANDBOX_BALANCE_MON.toFixed(4)} MON`,
      oraclePrice: `$${FALLBACK_ORACLE_PRICE_USD.toFixed(2)} (Proxy)`,
    });
    addLog(`🧪 Sandbox Demo enabled (${SANDBOX_ADDRESS.slice(0, 6)}...${SANDBOX_ADDRESS.slice(-4)} · Simulated Monad Testnet).`);
  };

  const emitIntentCard = (
    parsedIntent: ParsedIntent,
    provider: string,
    executionTime: number,
    isSandbox: boolean
  ) => {
    const isRejected = parsedIntent.action === 'FAILED';
    const statusIcon = isRejected ? '🔴' : isSandbox ? '🟣' : '🟢';
    const badge = isRejected ? 'REJECTED' : isSandbox ? 'SANDBOX_APPROVED' : 'APPROVED';

    addLog('__DIVIDER__');
    addLog(`__CARD_START__${badge}`);
    addLog(`__CARD_ROW__Status|${statusIcon} ${parsedIntent.action}`);
    addLog(`__CARD_ROW__Amount|${parsedIntent.amount} ${parsedIntent.asset_in}`);
    if (parsedIntent.asset_out) addLog(`__CARD_ROW__Target Asset|${parsedIntent.asset_out}`);
    addLog(`__CARD_ROW__Provider|${provider.toUpperCase()}${isSandbox ? ' (SIM)' : ''}`);
    addLog(`__CARD_ROW__Latency|${executionTime}ms`);
    addLog(`__CARD_ROW__Notes|${parsedIntent.notes}`);
    addLog('__CARD_END__');
    addLog('__DIVIDER__');
  };

  const executeCascade = async () => {
    if (isExecuting) return;
    if (!sandboxMode && !address) return;

    setIsExecuting(true);
    setLogs([]);
    addLog(`🚀 Starting ${sandboxMode ? 'Sandbox ' : ''}AI Cascade for: "${query}"`);

    let providerUsed = '';

    try {
      if (sandboxMode) {
        const contextStr = `Live Context -> Block: 21740192 | User Balance: ${SANDBOX_BALANCE_MON.toFixed(4)} MON | Market Ticker ($MON): $${FALLBACK_ORACLE_PRICE_USD.toFixed(2)}`;
        addLog('📡 [SANDBOX] Injecting simulated Monad Testnet telemetry...');
        addLog(`🔍 ${contextStr}`);

        const simResult = await runSandboxCascade(query, contextStr, addLog);
        providerUsed = simResult.providerUsed;
        addLog(`✨ Intent formulated in ${simResult.executionTime}ms.`);

        emitIntentCard(simResult.parsedIntent, providerUsed, simResult.executionTime, true);

        if (simResult.parsedIntent.action === 'FAILED') {
          addLog(`🛑 Guardrail Rejected: ${simResult.parsedIntent.notes}`);
          appendHistory({
            id: Math.random().toString(36).slice(2, 11),
            intent: `${query.slice(0, 36)}${query.length > 36 ? '…' : ''}`,
            provider: `${providerUsed} (sim)`,
            txHash: 'N/A',
            time: new Date().toLocaleTimeString(),
            status: 'failed',
          });
          return;
        }

        addLog('⚡ [SANDBOX] Running simulated Pre-Flight eth_estimateGas...');
        addLog(`⛽ [Simulation] Estimated Gas: ${simResult.gasEstimate} units (Monad Testnet 10143)`);
        addLog('🟣 [SANDBOX] Dry-run complete. No real wallet signature or on-chain transaction was broadcast.');

        appendHistory({
          id: Math.random().toString(36).slice(2, 11),
          intent: `${simResult.parsedIntent.action} ${simResult.parsedIntent.amount} ${simResult.parsedIntent.asset_in}${simResult.parsedIntent.asset_out ? ` → ${simResult.parsedIntent.asset_out}` : ''}`,
          provider: `${providerUsed} (sim)`,
          txHash: 'SIMULATED',
          time: new Date().toLocaleTimeString(),
          status: 'simulated',
        });
        return;
      }

      // Live Mode execution
      addLog('📡 Fetching live Web3 Context via Monad RPC & CoinGecko...');
      const contextStr = await getLiveContext(address, rpcUrl);
      addLog(`🔍 ${contextStr}`);

      const snapshot = parseContextTelemetry(contextStr);
      setTelemetry({
        block: snapshot.block,
        balance: `${snapshot.balanceMon} MON`,
        oraclePrice: snapshot.marketPriceUsd,
      });

      const result = await formulateTradingIntent(query, contextStr, keys, addLog);
      providerUsed = result.providerUsed;
      addLog(`✨ Intent formulated successfully in ${result.executionTime}ms!`);

      const { parsedIntent } = result;
      emitIntentCard(parsedIntent, providerUsed, result.executionTime, false);

      if (parsedIntent.action === 'FAILED') {
        addLog(`🛑 AI Rejected: ${parsedIntent.notes}`);
        throw new Error('AI cancelled execution based on live context.');
      }

      const hash = await executeIntentOnChain(result.intent, addLog, walletClient, address, rpcUrl);

      appendHistory({
        id: Math.random().toString(36).slice(2, 11),
        intent: `${parsedIntent.action} ${parsedIntent.amount} ${parsedIntent.asset_in}${parsedIntent.asset_out ? ` → ${parsedIntent.asset_out}` : ''}`,
        provider: providerUsed,
        txHash: hash,
        time: new Date().toLocaleTimeString(),
        status: 'success',
      });
    } catch (err: any) {
      addLog(`🚨 EXECUTION HALTED: ${err.message}`);
      appendHistory({
        id: Math.random().toString(36).slice(2, 11),
        intent: query,
        provider: providerUsed || 'Failed',
        txHash: 'N/A',
        time: new Date().toLocaleTimeString(),
        status: 'failed',
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const activeAddress = sandboxMode ? SANDBOX_ADDRESS : address;
  const canExecute = !isExecuting && (sandboxMode || Boolean(address)) && query.trim().length > 0;

  return (
    <div className="w-full min-h-screen bg-[#07070b] text-white font-sans selection:bg-purple-500/30 font-light overflow-x-hidden relative">
      {/* 3D Canvas Background */}
      <div className="fixed inset-0 z-0 opacity-45 pointer-events-none">
        <Scene />
      </div>

      {/* Main Container */}
      <div className="relative z-10 flex flex-col items-center w-full pt-6 pb-12 px-4 md:px-8">
        {/* Top Bar */}
        <header className="px-5 py-3.5 bg-[#0b0b12]/80 backdrop-blur-xl rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3 w-full max-w-6xl mb-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 bg-purple-500 rounded-full animate-pulse shadow-[0_0_14px_#a855f7]" />
            <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 via-violet-300 to-blue-400 bg-clip-text text-transparent flex items-center gap-2">
              <Cpu className="w-5 h-5 text-purple-400" />
              OmniTrade AI
            </h1>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-purple-500/10 text-purple-300 border border-purple-500/25">
              Monad Testnet · 10143
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleSandboxMode}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 border ${
                sandboxMode
                  ? 'bg-purple-500/20 text-purple-200 border-purple-400/50 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                  : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
              title="Test full AI cascade and guardrails without MetaMask or API keys"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              {sandboxMode ? 'Sandbox Active' : 'Try Sandbox'}
            </button>

            <button
              onClick={handleConnectWallet}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 ${
                address
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                  : 'bg-white text-black hover:bg-gray-200'
              }`}
            >
              <Wallet className="w-4 h-4" />
              {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Connect Wallet'}
            </button>

            <button
              onClick={() => setShowSettings(true)}
              aria-label="Provider Configuration"
              className="p-2 hover:bg-white/10 rounded-lg transition-colors border border-white/10 text-gray-300 hover:text-white"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </header>

        {/* Telemetry Bar */}
        <div className="w-full max-w-6xl grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <div className="bg-[#0b0b12]/75 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-gray-400">Mode</span>
            <span
              className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-full border ${
                sandboxMode
                  ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                  : address
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-white/5 text-gray-300 border-white/10'
              }`}
            >
              {sandboxMode ? 'SANDBOX SIM' : address ? 'LIVE WALLET' : 'STANDBY'}
            </span>
          </div>

          <div className="bg-[#0b0b12]/75 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-gray-400">Monad Block</span>
            <span className="text-xs font-mono text-gray-200 truncate">{telemetry.block}</span>
          </div>

          <div className="bg-[#0b0b12]/75 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-gray-400">Wallet Balance</span>
            <span className="text-xs font-mono text-blue-300 truncate">{telemetry.balance}</span>
          </div>

          <div className="bg-[#0b0b12]/75 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-gray-400">AI Cascade</span>
            <span className="text-xs font-mono text-purple-300 truncate">Groq → Qwen 1.5</span>
          </div>
        </div>

        {/* Main Dashboard Grid */}
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-5 mb-7">
          {/* Controls */}
          <div className="lg:col-span-5 bg-[#0b0b12]/80 backdrop-blur-xl border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col lg:h-[472px]">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-purple-400" />
                  Formulate Intent
                </h2>
                <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                  Express a trade in plain English. Guardrails validate live balance and price thresholds before signing.
                </p>
              </div>
            </div>

            <textarea
              aria-label="Trading Intent Prompt"
              className="w-full h-28 bg-white/[0.04] border border-white/10 rounded-xl p-3.5 text-sm text-gray-100 resize-none focus:outline-none focus:border-purple-500 transition-colors mb-3 placeholder:text-gray-600 font-mono"
              placeholder="e.g., Swap 10 USDC to MON"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            {/* Strategy Presets */}
            <div className="mb-4">
              <div className="text-[11px] uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-purple-400" />
                Quick-Try Scenarios
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STRATEGY_PRESETS.map((preset) => {
                  const active = query === preset.query;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setQuery(preset.query)}
                      className={`text-left px-2.5 py-2 rounded-lg border text-xs transition-all ${
                        active
                          ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                          : 'bg-white/[0.03] border-white/10 text-gray-300 hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <div className="font-medium truncate">{preset.label}</div>
                      <div className="text-[10px] text-gray-500 font-mono">{preset.tag}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-auto space-y-2">
              <button
                onClick={executeCascade}
                disabled={!canExecute}
                className={`w-full py-3.5 transition-all rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed group ${
                  sandboxMode
                    ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white hover:from-purple-400 hover:to-blue-400 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
                    : 'bg-white text-black hover:bg-gray-200 shadow-[0_0_20px_rgba(255,255,255,0.18)]'
                }`}
              >
                {isExecuting ? (
                  <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current group-hover:scale-110 transition-transform" />
                )}
                {isExecuting
                  ? 'Processing Cascade...'
                  : sandboxMode
                    ? 'Run Sandbox Simulation'
                    : activeAddress
                      ? 'Execute Strategy'
                      : 'Connect Wallet First'}
              </button>

              {!sandboxMode && !address && (
                <button
                  type="button"
                  onClick={toggleSandboxMode}
                  className="w-full py-2 text-xs text-purple-300 hover:text-purple-200 bg-purple-500/10 hover:bg-purple-500/15 border border-purple-500/25 rounded-lg transition-colors"
                >
                  No MetaMask installed? Launch Sandbox Demo →
                </button>
              )}
            </div>
          </div>

          {/* Live Execution DOM Console */}
          <div className="lg:col-span-7 bg-[#09090f]/90 backdrop-blur-2xl border border-white/10 rounded-2xl p-2 shadow-2xl flex flex-col h-[420px] lg:h-[472px]">
            <div className="bg-black/50 px-4 py-2.5 rounded-t-xl border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 bg-red-500/80 rounded-full" />
                <div className="w-2.5 h-2.5 bg-yellow-500/80 rounded-full" />
                <div className="w-2.5 h-2.5 bg-green-500/80 rounded-full" />
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-400 font-mono tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse block" />
                  live-execution-feed.log
                </span>
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLogs([])}
                    className="text-[11px] text-gray-500 hover:text-gray-300 font-mono transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto font-mono text-[12.5px] text-[#4ade80] custom-scrollbar flex flex-col">
              {logs.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 space-y-2">
                  <p className="text-gray-400 text-sm font-sans">
                    System idle. Ready to process natural-language Monad intents.
                  </p>
                  <p className="text-gray-600 text-xs">
                    Pipeline: Context Acquisition → Groq / Qwen Cascade → Pre-Flight Gas Sim → Signature
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {logs.map((log: string, i: number) => {
                  if (log.includes('__DIVIDER__')) {
                    return (
                      <div
                        key={i}
                        className="my-2 h-px bg-gradient-to-r from-transparent via-purple-500/40 to-transparent"
                      />
                    );
                  }
                  if (log.includes('__CARD_START__')) {
                    const status = log.split('__CARD_START__')[1];
                    const isRejected = status === 'REJECTED';
                    const isSandboxApproved = status === 'SANDBOX_APPROVED';
                    const label = isSandboxApproved ? 'SIMULATED' : status;
                    return (
                      <div
                        key={i}
                        className={`mt-1 px-4 py-2 rounded-t-lg border-t border-x ${
                          isRejected
                            ? 'border-red-500/30 bg-red-950/30'
                            : isSandboxApproved
                              ? 'border-purple-500/30 bg-purple-950/30'
                              : 'border-green-500/30 bg-green-950/30'
                        } flex items-center justify-between`}
                      >
                        <span className="text-xs font-bold tracking-widest uppercase text-gray-300">
                          AI Intent Resolution
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isRejected
                              ? 'bg-red-500/20 text-red-400 border-red-500/30'
                              : isSandboxApproved
                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                                : 'bg-green-500/20 text-green-400 border-green-500/30'
                          }`}
                        >
                          {label}
                        </span>
                      </div>
                    );
                  }
                  if (log.includes('__CARD_ROW__')) {
                    const content = log.split('__CARD_ROW__')[1];
                    const [label, ...rest] = content.split('|');
                    const value = rest.join('|');
                    return (
                      <div
                        key={i}
                        className="px-4 py-1.5 border-x border-white/5 bg-white/[0.02] flex justify-between items-center gap-4"
                      >
                        <span className="text-gray-500 text-xs uppercase tracking-wider shrink-0">
                          {label}
                        </span>
                        <span className="text-gray-200 text-xs text-right">{value}</span>
                      </div>
                    );
                  }
                  if (log.includes('__CARD_END__')) {
                    return (
                      <div
                        key={i}
                        className="mb-1 h-1 rounded-b-lg border-b border-x border-white/5 bg-white/[0.02]"
                      />
                    );
                  }
                  return (
                    <div
                      key={i}
                      className={`whitespace-pre-wrap leading-relaxed ${
                        log.includes('❌') || log.includes('🛑') || log.includes('🚨')
                          ? 'text-red-400'
                          : log.includes('✅')
                            ? 'text-blue-400 font-semibold'
                            : log.includes('⚠️')
                              ? 'text-yellow-400'
                              : log.includes('⛽')
                                ? 'text-cyan-400'
                                : log.includes('🟣') || log.includes('[SANDBOX]')
                                  ? 'text-purple-300'
                                  : log.includes('🔄')
                                    ? 'text-orange-400'
                                    : ''
                      }`}
                    >
                      {log}
                    </div>
                  );
                })}
                  <div ref={logEndRef} className="h-1 w-full" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Execution History Table */}
        <div className="w-full max-w-6xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-gray-400" /> Execution History
            </h3>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="text-xs text-gray-400 hover:text-gray-200 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
          </div>

          <div className="bg-[#0b0b12]/75 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 uppercase bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Action Intent</th>
                    <th className="px-5 py-3.5">Compute Layer</th>
                    <th className="px-5 py-3.5">Execution / Tx (Monad)</th>
                    <th className="px-5 py-3.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-7 text-center text-gray-500 italic">
                        No executions logged yet. Try a Quick-Try Scenario in Sandbox or connect MetaMask.
                      </td>
                    </tr>
                  ) : (
                    history.map((entry) => (
                      <tr key={entry.id} className="hover:bg-white/[0.04] transition-colors">
                        <td className="px-5 py-3.5">
                          {entry.status === 'success' ? (
                            <span className="px-2.5 py-0.5 bg-green-500/20 text-green-400 text-xs rounded-full border border-green-500/30">
                              Success
                            </span>
                          ) : entry.status === 'simulated' ? (
                            <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 text-xs rounded-full border border-purple-500/30">
                              Simulated
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 bg-red-500/20 text-red-400 text-xs rounded-full border border-red-500/30">
                              Rejected
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-gray-200 font-medium">{entry.intent}</td>
                        <td className="px-5 py-3.5">
                          <span className="text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded text-xs border border-purple-500/20 capitalize">
                            {entry.provider}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-gray-400">
                          {entry.txHash === 'SIMULATED' ? (
                            <span className="text-gray-400">Dry-Run (No On-Chain Tx)</span>
                          ) : entry.txHash !== 'N/A' ? (
                            <a
                              href={`https://testnet.monadexplorer.com/tx/${entry.txHash}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:text-blue-400 transition-colors"
                            >
                              {entry.txHash.slice(0, 8)}...{entry.txHash.slice(-6)}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            'Aborted Pre-Flight'
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-gray-400 text-xs">{entry.time}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Provider Configuration Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowSettings(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
        >
          <div
            className="w-full max-w-2xl bg-[#0d0d16] border border-purple-500/30 rounded-2xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="settings-modal-title" className="text-lg font-semibold flex items-center gap-2 text-purple-300">
                <Database className="w-5 h-5" /> Provider Configuration
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Close Settings"
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-blue-400 mb-1.5 text-xs font-medium">
                  Groq API Key (Primary · Llama 3.1 8B)
                </label>
                <input
                  type="password"
                  value={keys.groq}
                  onChange={(e) => setKeys({ ...keys, groq: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-purple-500 transition-colors"
                  placeholder="gsk_..."
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1.5 text-xs font-medium">
                  HuggingFace Key (Fallback · Qwen 1.5 7B)
                </label>
                <input
                  type="password"
                  value={keys.huggingface}
                  onChange={(e) => setKeys({ ...keys, huggingface: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-purple-500 transition-colors"
                  placeholder="hf_..."
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-blue-400 mb-1.5 text-xs font-medium">
                  Monad / GetBlock RPC URL (Optional Override)
                </label>
                <input
                  type="text"
                  value={rpcUrl}
                  onChange={(e) => setRpcUrl(e.target.value)}
                  className="w-full bg-black/50 border border-blue-500/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors font-mono text-xs"
                  placeholder={DEFAULT_RPC}
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={resetConfig}
                className="px-4 py-2 text-xs text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors"
              >
                Reset to Defaults
              </button>
              <button
                type="button"
                onClick={saveConfig}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 rounded-lg text-sm font-medium transition-all shadow-lg hover:shadow-purple-500/25"
              >
                Securely Save Config
              </button>
            </div>

            <p className="text-xs text-gray-500 mt-4 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-purple-400/70" />
              Keys are stored strictly in browser localStorage and never transmitted to any OmniTrade backend.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
