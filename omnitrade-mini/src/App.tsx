import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars, Text } from '@react-three/drei';
import Lenis from '@studio-freight/lenis';
import * as THREE from 'three';
import { Settings, Play, Database, ShieldAlert, Cpu, Wallet, History, ExternalLink, Activity } from 'lucide-react';
import { formulateTradingIntent, APIKeys } from './lib/ai-cascade';
import { connectWallet, executeIntentOnChain, getLiveContext } from './lib/web3';

function MonadNode() {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  
  useFrame((_state, delta) => {
    if (meshRef.current && glowRef.current) {
      meshRef.current.rotation.x += delta * 0.4;
      meshRef.current.rotation.y += delta * 1.2;
      glowRef.current.rotation.x -= delta * 0.2;
      glowRef.current.rotation.y -= delta * 0.8;
      
      // Pulsating effect
      const scale = 1 + Math.sin(Date.now() * 0.002) * 0.05;
      meshRef.current.scale.set(scale, scale, scale);
    }
  });

  return (
    <group>
      {/* Core Node */}
      <mesh ref={meshRef} position={[0, 0, 0]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#8b5cf6" wireframe opacity={0.8} transparent />
      </mesh>
      
      {/* Pulsating Glow Ring */}
      <mesh ref={glowRef} position={[0, 0, 0]}>
        <torusGeometry args={[1.5, 0.02, 16, 100]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

function Scene() {
  return (
    <Canvas camera={{ position: [0, 0, 6] }}>
      <ambientLight intensity={0.2} />
      <spotLight position={[5, 5, 5]} intensity={2} color="#d8b4fe" />
      <pointLight position={[-5, -5, -5]} intensity={1} color="#3b82f6" />
      <MonadNode />
      <Stars radius={50} depth={50} count={3000} factor={5} saturation={0.5} fade speed={1.5} />
      <Text position={[0, -2.5, 0]} fontSize={0.25} color="#d8b4fe" fillOpacity={0.8}>
        Awaiting Intent.
      </Text>
      <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={0.3} />
    </Canvas>
  );
}

const defaultKeys: APIKeys = { 
  groq: import.meta.env.VITE_GROQ_API_KEY || '', 
  huggingface: import.meta.env.VITE_HF_API_KEY || '' 
};

interface HistoryEntry {
  id: string;
  intent: string;
  provider: string;
  txHash: string;
  time: string;
  success: boolean;
}

export default function App() {
  const [showSettings, setShowSettings] = useState(false);
  const [keys, setKeys] = useState<APIKeys>(defaultKeys);
  const [rpcUrl, setRpcUrl] = useState(import.meta.env.VITE_GETBLOCK_RPC_URL || '');
  
  const [logs, setLogs] = useState<string[]>([]);
  const [query, setQuery] = useState('Swap 10 USDC to MON');
  const [isExecuting, setIsExecuting] = useState(false);
  
  // Web3 State
  const [walletClient, setWalletClient] = useState<any>(null);
  const [address, setAddress] = useState<string>('');
  
  // History State
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const logEndRef = useRef<HTMLDivElement>(null);

  // Load keys and history from local storage
  useEffect(() => {
    const saved = localStorage.getItem('omni_keys');
    if (saved) setKeys(JSON.parse(saved));
    const savedRpc = localStorage.getItem('omni_rpc');
    if (savedRpc) setRpcUrl(savedRpc);
    
    const savedHistory = localStorage.getItem('omni_history');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
  }, []);

  const saveConfig = () => {
    localStorage.setItem('omni_keys', JSON.stringify(keys));
    localStorage.setItem('omni_rpc', rpcUrl);
    setShowSettings(false);
    addLog('🔧 Settings saved locally.');
  };

  const saveHistory = (newHistory: HistoryEntry[]) => {
    setHistory(newHistory);
    localStorage.setItem('omni_history', JSON.stringify(newHistory));
  };

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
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
       logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isExecuting]);

  const addLog = (msg: string) => {
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  const handleConnectWallet = async () => {
    try {
      const { walletClient: client, address: addr } = await connectWallet();
      setWalletClient(client);
      setAddress(addr);
      addLog(`💼 Wallet connected: ${addr.slice(0, 6)}...${addr.slice(-4)}`);
    } catch (err: any) {
      addLog(`❌ Wallet Error: ${err.message}`);
    }
  };

  const executeCascade = async () => {
    if (isExecuting) return;
    setIsExecuting(true);
    setLogs([]);
    addLog(`🚀 Starting AI Cascade for query: "${query}"`);
    
    let simulatedResult = null;
    let fallbackUsed = '';
    
    try {
      addLog(`📡 Fetching live Web3 Context via GetBlock...`);
      const contextStr = await getLiveContext(address, rpcUrl);
      addLog(`🔍 ${contextStr}`);

      simulatedResult = await formulateTradingIntent(query, contextStr, keys, addLog);
      fallbackUsed = simulatedResult.providerUsed;
      addLog(`✨ Intent formulated successfully in ${simulatedResult.executionTime}ms!`);
      
      const parsedIntent = JSON.parse(simulatedResult.intent);
      
      // Rich formatted intent card instead of raw JSON
      const statusIcon = parsedIntent.action === 'FAILED' ? '🔴' : '🟢';
      addLog(`__DIVIDER__`);
      addLog(`__CARD_START__${parsedIntent.action === 'FAILED' ? 'REJECTED' : 'APPROVED'}`);
      addLog(`__CARD_ROW__Status|${statusIcon} ${parsedIntent.action}`);
      addLog(`__CARD_ROW__Amount|${parsedIntent.amount} ${parsedIntent.asset_in}`);
      if (parsedIntent.asset_out) addLog(`__CARD_ROW__Target Asset|${parsedIntent.asset_out}`);
      addLog(`__CARD_ROW__Provider|${fallbackUsed.toUpperCase()}`);
      addLog(`__CARD_ROW__Latency|${simulatedResult.executionTime}ms`);
      addLog(`__CARD_ROW__Notes|${parsedIntent.notes}`);
      addLog(`__CARD_END__`);
      addLog(`__DIVIDER__`);

      if (parsedIntent.action === 'FAILED') {
        addLog(`🛑 AI Rejected: ${parsedIntent.notes}`);
        throw new Error("AI cancelled execution based on live context.");
      }

      // Web3 Execution
      const hash = await executeIntentOnChain(simulatedResult.intent, addLog, walletClient, address);
      
      const newEntry: HistoryEntry = {
        id: Math.random().toString(36).substr(2, 9),
        intent: JSON.parse(simulatedResult.intent).action + ' via ' + JSON.parse(simulatedResult.intent).asset_in,
        provider: fallbackUsed,
        txHash: hash,
        time: new Date().toLocaleTimeString(),
        success: true
      };
      saveHistory([newEntry, ...history]);

    } catch (err: any) {
      addLog(`🚨 FATAL ERROR: ${err.message}`);
      
      const newEntry: HistoryEntry = {
        id: Math.random().toString(36).substr(2, 9),
        intent: query,
        provider: fallbackUsed || 'Failed',
        txHash: 'N/A',
        time: new Date().toLocaleTimeString(),
        success: false
      };
      saveHistory([newEntry, ...history]);
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="w-full min-h-[200vh] bg-[#0a0a0a] text-white font-sans selection:bg-purple-500/30 font-light overflow-x-hidden">
      
      {/* 3D Canvas Background */}
      <div className="fixed top-0 left-0 w-full h-screen z-0 opacity-50 blur-[1px]">
        <Scene />
      </div>

      {/* Frame / UI Flow */}
      <div className="relative z-10 flex flex-col items-center w-full min-h-screen pt-10 px-4 md:px-8">
        
        <header className="px-6 py-4 bg-black/60 backdrop-blur-xl rounded-2xl border border-white/10 flex items-center justify-between gap-4 w-full max-w-5xl mb-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-purple-500 rounded-full animate-pulse shadow-[0_0_15px_#a855f7]" />
            <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent flex items-center gap-2">
              <Cpu className="w-6 h-6 text-purple-400" />
              OmniTrade AI
            </h1>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={handleConnectWallet}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${address ? 'bg-purple-600/20 text-purple-300 border border-purple-500/50' : 'bg-white text-black hover:bg-gray-200'}`}
            >
              <Wallet className="w-4 h-4" />
              {address ? `${address.slice(0,6)}...${address.slice(-4)}` : 'Connect Wallet'}
            </button>
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors border border-white/10"
            >
              <Settings className="w-5 h-5 text-gray-300" />
            </button>
          </div>
        </header>

        {showSettings && (
          <div className="w-full max-w-5xl bg-black/80 backdrop-blur-xl border border-purple-500/20 rounded-2xl p-6 mb-8 shadow-2xl animate-in fade-in slide-in-from-top-4">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-purple-300">
              <Database className="w-5 h-5" /> Provider Configuration
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-blue-400 mb-1">Groq API Key (Llama 3)</label>
                <input type="password" value={keys.groq} onChange={(e) => setKeys({...keys, groq: e.target.value})} className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-purple-500 transition-colors" placeholder="gsk_..." />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">HuggingFace Key (Fallback 2 Qwen)</label>
                <input type="password" value={keys.huggingface} onChange={(e) => setKeys({...keys, huggingface: e.target.value})} className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-purple-500 transition-colors" placeholder="hf_..." />
              </div>
              <div>
                <label className="block text-blue-400 mb-1">GetBlock RPC URL</label>
                <input type="text" value={rpcUrl} onChange={(e) => setRpcUrl(e.target.value)} className="w-full bg-black/50 border border-blue-500/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors" placeholder="https://go.getblock.io/..." />
              </div>
            </div>
            <button onClick={saveConfig} className="mt-6 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 rounded-lg font-medium transition-all w-full sm:w-auto shadow-lg hover:shadow-purple-500/25">
              Securely Save Config
            </button>
            <p className="text-xs text-gray-500 mt-3 flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> Keys are intentionally stored in local browser storage only for this testing environment.
            </p>
          </div>
        )}

        {/* Dashboard Grid */}
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
          
          {/* Controls */}
          <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                <Activity className="w-5 h-5 text-purple-400" />
                Formulate Intent
              </h2>
              <p className="text-xs text-gray-400">
                Describe your desired action. AI handles parameter extraction and fallback selection. Wallet signatures required.
              </p>
            </div>
            
            <textarea
              className="w-full h-40 bg-white/5 border border-white/10 rounded-xl p-4 text-sm text-gray-200 resize-none focus:outline-none focus:border-purple-500 transition-colors mb-4 placeholder:text-gray-600 font-mono"
              placeholder="e.g., Target 100 USDC swap to MON when block gas is below 20 gwei."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            
            <button 
              onClick={executeCascade}
              disabled={isExecuting || !address}
              className="mt-auto w-full py-4 bg-white text-black hover:bg-gray-200 active:scale-95 transition-all rounded-xl font-bold shadow-[0_0_20px_rgba(255,255,255,0.2)] flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              {isExecuting ? (
                <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-black group-hover:scale-110 transition-transform" />
              )}
              {isExecuting ? 'Processing Cascade...' : address ? 'Execute Strategy' : 'Connect Wallet First'}
            </button>
          </div>

          {/* Test DOM Console */}
          <div className="lg:col-span-2 bg-[#09090b]/90 backdrop-blur-2xl border border-white/10 rounded-2xl p-2 shadow-2xl flex flex-col h-[400px]">
             <div className="bg-black/50 px-4 py-3 rounded-t-xl border-b border-white/5 flex items-center justify-between">
               <div className="flex items-center gap-2">
                 <div className="w-3 h-3 bg-red-500/80 rounded-full" />
                 <div className="w-3 h-3 bg-yellow-500/80 rounded-full" />
                 <div className="w-3 h-3 bg-green-500/80 rounded-full" />
               </div>
               <span className="text-xs text-gray-500 font-mono tracking-wider items-center flex gap-2">
                 <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse block" /> live-execution-feed.log
               </span>
             </div>
             <div className="flex-1 p-5 overflow-y-auto font-mono text-[13px] text-[#4ade80] space-y-3 custom-scrollbar">
               {logs.length === 0 ? (
                 <div className="text-gray-600 italic h-full flex items-center justify-center">System idle. Awaiting user intent or wallet connection...</div>
               ) : (
                  logs.map((log: string, i: number) => {
                    // Divider
                    if (log.includes('__DIVIDER__')) {
                      return <div key={i} className="my-2 h-px bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />;
                    }
                    // Card header
                    if (log.includes('__CARD_START__')) {
                      const status = log.split('__CARD_START__')[1];
                      const isRejected = status === 'REJECTED';
                      return (
                        <div key={i} className={`mt-1 px-4 py-2 rounded-t-lg border-t border-x ${isRejected ? 'border-red-500/30 bg-red-950/30' : 'border-green-500/30 bg-green-950/30'} flex items-center justify-between`}>
                          <span className="text-xs font-bold tracking-widest uppercase text-gray-400">AI Intent Resolution</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isRejected ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-green-500/20 text-green-400 border border-green-500/30'}`}>{status}</span>
                        </div>
                      );
                    }
                    // Card row
                    if (log.includes('__CARD_ROW__')) {
                      const content = log.split('__CARD_ROW__')[1];
                      const [label, value] = content.split('|');
                      return (
                        <div key={i} className="px-4 py-1.5 border-x border-white/5 bg-white/[0.02] flex justify-between items-center gap-4">
                          <span className="text-gray-500 text-xs uppercase tracking-wider shrink-0">{label}</span>
                          <span className="text-gray-200 text-xs text-right">{value}</span>
                        </div>
                      );
                    }
                    // Card end
                    if (log.includes('__CARD_END__')) {
                      return <div key={i} className="mb-1 h-1 rounded-b-lg border-b border-x border-white/5 bg-white/[0.02]" />;
                    }
                    // Regular log line
                    return (
                      <div key={i} className={`whitespace-pre-wrap leading-relaxed ${log.includes('❌') || log.includes('🛑') || log.includes('🚨') ? 'text-red-400' : log.includes('✅') ? 'text-blue-400 font-semibold' : log.includes('⚠️') ? 'text-yellow-400' : log.includes('⛽') ? 'text-cyan-400' : log.includes('🔄') ? 'text-orange-400' : ''}`}>
                        {log}
                      </div>
                    );
                  })
               )}
               <div ref={logEndRef} className="h-4 w-full" />
             </div>
          </div>
        </div>

        {/* History Table */}
        <div className="w-full max-w-5xl mb-20">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-gray-400" /> Execution History
          </h3>
          <div className="bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 uppercase bg-white/5 border-b border-white/10">
                  <tr>
                     <th className="px-6 py-4">Status</th>
                     <th className="px-6 py-4">Action Intent</th>
                     <th className="px-6 py-4">Compute Layer</th>
                     <th className="px-6 py-4">Tx Hash (Monad)</th>
                     <th className="px-6 py-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500 italic">No executions logged yet.</td>
                    </tr>
                  ) : history.map((entry) => (
                    <tr key={entry.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4">
                        {entry.success ? (
                          <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full border border-green-500/30">Success</span>
                        ) : (
                          <span className="px-2 py-1 bg-red-500/20 text-red-400 text-xs rounded-full border border-red-500/30">Failed</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-300 font-medium">{entry.intent}</td>
                      <td className="px-6 py-4">
                         <span className="text-purple-300 bg-purple-500/10 px-2 py-1 rounded text-xs border border-purple-500/20 capitalize">
                           {entry.provider}
                         </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-gray-400">
                        {entry.txHash !== 'N/A' ? (
                          <a href={`https://testnet.monadexplorer.com/tx/${entry.txHash}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-blue-400 transition-colors">
                            {entry.txHash.slice(0, 8)}...{entry.txHash.slice(-6)}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          'N/A'
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-400 text-xs">{entry.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
      
      {/* Footer minimal spacing */}
      <div className="h-20 w-full" />
    </div>
  );
}
