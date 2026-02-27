

import React, { useState } from 'react';
import { Shield, ShieldCheck, Lock, Activity, Check, LockKeyhole, Cpu, FileSignature, Key } from 'lucide-react';
import { User, TrustLevel, RiskReport, Snapshot } from '../types';

interface SafetyCenterProps {
  user: User;
  riskReports: RiskReport[];
  snapshots: Snapshot[];
  onClose: () => void;
  onSimulateLevel: (level: TrustLevel) => void;
}

export const SafetyCenter: React.FC<SafetyCenterProps> = ({ user, riskReports, snapshots, onClose, onSimulateLevel }) => {
  const [activeTab, setActiveTab] = useState<'identity' | 'risk_feed' | 'evidence'>('identity');
  const [showKey, setShowKey] = useState(false);

  const getTrustColor = (score: number) => {
    if (score >= 90) return 'text-nc-accent';
    if (score >= 50) return 'text-yellow-500';
    return 'text-red-500';
  };

  const levels: { id: TrustLevel, label: string, features: string[] }[] = [
    { id: 'new', label: 'ARRIVAL MODE', features: ['Public Chat Only', 'No Links', 'No DMs'] },
    { id: 'verified', label: 'COMMUNITY MODE', features: ['Link Sharing', 'Voice Access', 'Invite Perms'] },
    { id: 'trusted', label: 'TRUSTED MODE', features: ['Direct Messages', 'Private Rooms', 'File Uploads'] },
  ];

  // --- IDENTITY VIEW ---
  const IdentityView = () => (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 animate-in fade-in">
       {/* Column 1: Sovereign Identity (4 cols) */}
       <div className="md:col-span-5 space-y-6 border-r border-zinc-800 pr-6">
            <div className="bg-black/40 border border-zinc-800 rounded-lg p-6 relative overflow-hidden">
               <div className="absolute top-0 right-0 p-2 opacity-10">
                 <Cpu className="w-32 h-32" />
               </div>
               
               <h3 className="text-sm font-mono text-zinc-500 uppercase mb-4 flex items-center gap-2">
                 <Key className="w-4 h-4" /> Sovereign Identity
               </h3>
               
               <div className="flex items-center space-x-4 mb-6">
                 <div className="relative">
                   <div className="w-20 h-20 rounded-full border-4 border-zinc-800 flex items-center justify-center bg-black">
                     <span className={`text-2xl font-bold font-mono ${getTrustColor(user.safety.trustScore)}`}>
                       {user.safety.trustScore}
                     </span>
                   </div>
                 </div>
                 
                 <div className="overflow-hidden">
                   <div className="text-white font-bold text-lg">{user.username}</div>
                   <div className="text-[10px] text-zinc-600 font-mono mt-1 break-all bg-black p-1 rounded border border-zinc-800">
                     {user.did}
                   </div>
                 </div>
               </div>

               <div className="space-y-2">
                 <button 
                   onClick={() => setShowKey(!showKey)}
                   className="w-full text-xs font-mono bg-zinc-900 hover:bg-zinc-800 text-zinc-400 py-2 rounded border border-zinc-800 transition-colors"
                 >
                   {showKey ? 'HIDE PUBLIC KEY' : 'REVEAL PUBLIC KEY (PEM)'}
                 </button>
                 {showKey && (
                   <div className="text-[9px] font-mono text-nc-accent bg-black p-2 rounded border border-zinc-800 whitespace-pre-wrap break-all h-32 overflow-y-auto">
                     {user.publicKey}
                   </div>
                 )}
               </div>
            </div>

            {/* ATTESTATION LEDGER */}
            <div className="bg-zinc-900/10 border border-zinc-800 rounded-lg p-4 h-64 overflow-y-auto">
              <div className="flex items-center justify-between mb-3 border-b border-zinc-800 pb-2">
                <div className="flex items-center gap-2 text-zinc-400">
                  <FileSignature className="w-4 h-4" />
                  <span className="font-mono text-xs font-bold uppercase">Attestation Ledger</span>
                </div>
                <span className="text-[10px] text-zinc-600">{user.safety.attestations.length} RECORDS</span>
              </div>
              
              <div className="space-y-2">
                {user.safety.attestations.map((att) => (
                  <div key={att.id} className="text-[10px] bg-black/50 p-2 rounded border border-zinc-800/50 font-mono">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">{att.type.toUpperCase()}</span>
                      <span className={att.value >= 0 ? 'text-green-500' : 'text-red-500'}>
                        {att.value > 0 ? '+' : ''}{att.value}
                      </span>
                    </div>
                    <div className="text-zinc-700 truncate mt-1">SIG: {att.signature.substring(0, 20)}...</div>
                  </div>
                ))}
              </div>
            </div>
       </div>

       {/* Column 2: Trust Graph (7 cols) */}
       <div className="md:col-span-7 space-y-6">
          <h3 className="text-sm font-mono text-zinc-500 uppercase border-b border-zinc-800 pb-2">Trust Capabilities</h3>
          
          <div className="space-y-4">
            {levels.map((lvl) => {
              const isUnlocked = user.safety.level === lvl.id || (user.safety.level === 'trusted' && lvl.id !== 'admin') || (user.safety.level === 'verified' && lvl.id === 'new');
              const isCurrent = user.safety.level === lvl.id;
              
              return (
                <div key={lvl.id} className={`relative p-4 rounded-lg border transition-all ${
                  isCurrent 
                    ? 'bg-nc-accent/5 border-nc-accent ring-1 ring-nc-accent/50' 
                    : isUnlocked 
                      ? 'bg-zinc-900/50 border-zinc-700 opacity-70' 
                      : 'bg-black border-zinc-800 opacity-40 grayscale'
                }`}>
                  <div className="flex justify-between items-start relative z-10">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className={`text-xs font-bold font-mono uppercase ${isCurrent ? 'text-nc-accent' : 'text-zinc-400'}`}>
                          {lvl.label}
                        </span>
                        {isUnlocked && <Check className="w-3 h-3 text-green-500" />}
                        {!isUnlocked && <Lock className="w-3 h-3 text-zinc-600" />}
                      </div>
                      <ul className="mt-2 space-y-1">
                        {lvl.features.map(f => (
                          <li key={f} className="text-xs text-zinc-400 flex items-center space-x-2">
                            <div className="w-1 h-1 bg-zinc-600 rounded-full" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-8 pt-4 border-t border-zinc-800">
             <div className="flex items-center gap-2 mb-2">
               <span className="text-xs font-mono text-zinc-500">SIMULATE ATTESTATION:</span>
             </div>
             <div className="flex gap-2">
                {levels.map(l => (
                  <button
                    key={l.id}
                    onClick={() => onSimulateLevel(l.id)}
                    className="text-[10px] bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1 rounded font-mono uppercase border border-zinc-700"
                  >
                    Set {l.id}
                  </button>
                ))}
             </div>
          </div>
       </div>
    </div>
  );

  // --- RISK FEED VIEW ---
  const RiskFeedView = () => (
    <div className="flex flex-col h-full animate-in fade-in">
       <div className="flex items-center justify-between mb-6">
          <div className="space-y-1">
            <h3 className="text-lg font-mono font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-red-500" />
              RISK_PATTERN_ANALYSIS
            </h3>
            <p className="text-xs text-zinc-500 font-mono">
              AI-ASSISTED SIGNAL DETECTION.
            </p>
          </div>
       </div>

       <div className="flex-1 overflow-y-auto space-y-4 pr-2">
         {riskReports.length === 0 ? (
           <div className="h-64 flex flex-col items-center justify-center text-zinc-600 border border-dashed border-zinc-800 rounded-lg">
             <ShieldCheck className="w-12 h-12 mb-4 opacity-20" />
             <p className="font-mono text-sm">NO RISK PATTERNS DETECTED</p>
           </div>
         ) : (
           riskReports.map((report) => (
             <div key={report.id} className="bg-zinc-900/30 border border-zinc-800 rounded-lg p-4">
                <div className="flex justify-between items-start mb-4">
                   <span className="font-mono text-white text-sm font-bold">Risk Score: {report.riskScore}</span>
                   <span className="text-[10px] text-zinc-500">{report.timestamp.toLocaleTimeString()}</span>
                </div>
                <div className="grid grid-cols-5 gap-1 mb-4">
                   {/* Simplified Visualization of breakdown */}
                   <div className="col-span-1 bg-zinc-800 h-1 rounded overflow-hidden">
                     <div className="bg-red-500 h-full" style={{width: `${report.scoreBreakdown.ms * 100}%`}}></div>
                   </div>
                   {/* ... others ... */}
                </div>
                <p className="text-sm text-zinc-400 font-mono">{report.summary}</p>
             </div>
           ))
         )}
       </div>
    </div>
  );

  // --- EVIDENCE VIEW ---
  const EvidenceView = () => (
    <div className="flex flex-col h-full animate-in fade-in">
        <h3 className="text-lg font-mono font-bold text-white mb-6 flex items-center gap-2">
           <LockKeyhole className="w-5 h-5 text-blue-500" />
           EVIDENCE_VAULT
        </h3>
       <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {snapshots.map(snap => (
             <div key={snap.id} className="bg-zinc-900/20 border border-zinc-800 rounded p-4 font-mono">
                <div className="flex justify-between items-start mb-2">
                   <span className="text-xs text-blue-500 font-bold uppercase">{snap.id}</span>
                   <span className="text-[10px] text-zinc-500">{snap.timestamp.toLocaleString()}</span>
                </div>
                <div className="bg-black p-3 rounded border border-zinc-800 text-zinc-300 text-sm mb-2 break-all">
                   {snap.encryptedContent}
                </div>
                <div className="text-[10px] text-zinc-600">DID: {snap.reporterDid}</div>
             </div>
          ))}
       </div>
    </div>
  );

  return (
    <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-nc-panel border border-nc-border rounded-xl shadow-2xl overflow-hidden flex flex-col h-[90vh]">
        <div className="h-16 bg-zinc-900 border-b border-nc-border flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center space-x-3">
            <Shield className="w-6 h-6 text-nc-accent" />
            <h2 className="text-xl font-mono font-bold text-white tracking-tight">SOVEREIGN_MATRIX</h2>
          </div>
          <div className="flex space-x-2">
             <button onClick={() => setActiveTab('identity')} className={`px-3 py-1 rounded text-xs font-mono font-bold ${activeTab === 'identity' ? 'bg-zinc-700 text-white' : 'text-zinc-500'}`}>IDENTITY</button>
             <button onClick={() => setActiveTab('risk_feed')} className={`px-3 py-1 rounded text-xs font-mono font-bold ${activeTab === 'risk_feed' ? 'bg-zinc-700 text-white' : 'text-zinc-500'}`}>RISK</button>
             <button onClick={() => setActiveTab('evidence')} className={`px-3 py-1 rounded text-xs font-mono font-bold ${activeTab === 'evidence' ? 'bg-zinc-700 text-white' : 'text-zinc-500'}`}>VAULT</button>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white font-mono text-sm ml-4">[CLOSE]</button>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
           {activeTab === 'identity' ? <IdentityView /> : activeTab === 'risk_feed' ? <RiskFeedView /> : <EvidenceView />}
        </div>
      </div>
    </div>
  );
};