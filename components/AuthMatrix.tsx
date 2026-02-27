import { useState } from 'react';
import { Github, Linkedin, Chrome, Cpu, Shield, Terminal, Activity, Lock, ChevronRight } from 'lucide-react';

interface AuthMatrixProps {
  onLogin: (provider: string, username: string) => void;
}

export const AuthMatrix: React.FC<AuthMatrixProps> = ({ onLogin }) => {
  const [authStep, setAuthStep] = useState<'idle' | 'negotiating' | 'verifying'>('idle');
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (msg: string) => setLogs(prev => [...prev.slice(-4), `> ${msg}`]);

  const handleAuth = (provider: string, mockUser: string) => {
    setSelectedProvider(provider);
    setAuthStep('negotiating');
    
    // Simulation of OAuth Flow
    setTimeout(() => addLog(`CONNECTING TO ${provider.toUpperCase()}_GATEWAY...`), 100);
    setTimeout(() => addLog("HANDSHAKE_INITIATED..."), 600);
    setTimeout(() => addLog("EXCHANGING_TOKENS [OAUTH_2.0]..."), 1200);
    
    setTimeout(() => {
      setAuthStep('verifying');
      addLog("VERIFYING_IDENTITY_SCOPES...");
    }, 1800);

    setTimeout(() => {
      addLog("IDENTITY_CONFIRMED.");
      onLogin(provider, mockUser);
    }, 2800);
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-md animate-in fade-in zoom-in duration-500">
      
      {/* HEADER */}
      <div className="w-full mb-8 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-black border-2 border-nc-accent rounded-full mb-6 relative group">
          <div className="absolute inset-0 bg-nc-accent/20 rounded-full animate-ping opacity-20"></div>
          <Cpu className="w-10 h-10 text-nc-accent" />
          <div className="absolute -bottom-2 bg-black px-2 text-[10px] text-nc-accent font-mono border border-nc-accent">
            V.2.0.4
          </div>
        </div>
        <h1 className="text-4xl font-bold font-mono tracking-tighter text-white mb-1">
          CANN.ON.AI
        </h1>
        <p className="text-zinc-500 text-xs font-mono tracking-[0.2em] uppercase">
          Tactical Communication Matrix
        </p>
      </div>

      {/* LOGIN CARD */}
      <div className="w-full bg-zinc-900/40 border border-zinc-700 p-1 relative overflow-hidden rounded-lg backdrop-blur-sm">
        {/* Decorative Corner Lines */}
        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-nc-accent"></div>
        <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-nc-accent"></div>
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-nc-accent"></div>
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-nc-accent"></div>

        <div className="bg-black/80 p-8 rounded border border-zinc-800/50">
          
          {authStep === 'idle' ? (
            <>
              <div className="mb-6 flex items-center justify-between border-b border-zinc-800 pb-2">
                <span className="text-xs font-mono text-zinc-500">AUTHENTICATION_REQUIRED</span>
                <Lock className="w-3 h-3 text-red-500" />
              </div>

              <div className="space-y-3">
                <button 
                  onClick={() => handleAuth('google', 'Operative_Alpha')}
                  className="w-full group relative flex items-center justify-between p-4 bg-zinc-900 border border-zinc-700 hover:border-nc-accent hover:bg-zinc-800 transition-all duration-200"
                >
                  <div className="flex items-center space-x-3">
                    <Chrome className="w-5 h-5 text-white group-hover:text-nc-accent transition-colors" />
                    <span className="font-mono text-sm text-zinc-300 group-hover:text-white">Sign in with Google</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-nc-accent opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                </button>

                <button 
                  onClick={() => handleAuth('github', 'Dev_0x99')}
                  className="w-full group relative flex items-center justify-between p-4 bg-zinc-900 border border-zinc-700 hover:border-nc-accent hover:bg-zinc-800 transition-all duration-200"
                >
                  <div className="flex items-center space-x-3">
                    <Github className="w-5 h-5 text-white group-hover:text-nc-accent transition-colors" />
                    <span className="font-mono text-sm text-zinc-300 group-hover:text-white">Sign in with GitHub</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-nc-accent opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                </button>

                <button 
                  onClick={() => handleAuth('linkedin', 'Corp_Liaison')}
                  className="w-full group relative flex items-center justify-between p-4 bg-zinc-900 border border-zinc-700 hover:border-nc-accent hover:bg-zinc-800 transition-all duration-200"
                >
                  <div className="flex items-center space-x-3">
                    <Linkedin className="w-5 h-5 text-white group-hover:text-nc-accent transition-colors" />
                    <span className="font-mono text-sm text-zinc-300 group-hover:text-white">Sign in with LinkedIn</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-nc-accent opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                </button>
              </div>

              <div className="mt-6 text-[10px] text-zinc-600 text-center font-mono">
                SECURE_ENCLAVE // NO_CORDS_PROTOCOL
              </div>
            </>
          ) : (
            <div className="py-8 flex flex-col items-center">
               <Activity className="w-12 h-12 text-nc-accent animate-pulse mb-6" />
               <div className="w-full bg-zinc-900 h-1 rounded-full overflow-hidden mb-4">
                 <div className="h-full bg-nc-accent animate-progress-indeterminate"></div>
               </div>
               <div className="font-mono text-xs text-nc-accent mb-6 h-4">
                 {selectedProvider?.toUpperCase()}_UPLINK
               </div>
               
               <div className="w-full font-mono text-[10px] text-zinc-500 space-y-1 h-20 overflow-hidden border-t border-zinc-800 pt-2">
                 {logs.map((log, i) => (
                   <div key={i} className="animate-in slide-in-from-left-2">{log}</div>
                 ))}
               </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Footer Status */}
      <div className="mt-8 flex items-center space-x-4 text-[10px] font-mono text-zinc-600">
        <span className="flex items-center gap-1">
          <Terminal className="w-3 h-3" /> SYSTEM_READY
        </span>
        <span className="flex items-center gap-1">
          <Shield className="w-3 h-3" /> ENCRYPTED
        </span>
        <span className="text-nc-accent/50">
          LATENCY: 12ms
        </span>
      </div>
    </div>
  );
};
