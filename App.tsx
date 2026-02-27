/**
 * CANN.ON.AI - Main Application Component
 * Secure Tactical Communication Platform with AI Integration
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Menu, 
  X,
  MessageSquare,
  Radio,
  Palette,
  Shield,
  Lock,
  Loader2,
  Power,
  Terminal as TerminalIcon,
  MonitorPlay,
  Wifi,
  WifiOff,
  Keyboard
} from 'lucide-react';
import { Room, Workspace, Message, User, ModuleType, TrustLevel, UserPermissions, RiskReport, Snapshot } from './types';
import { LiveVoiceRoom } from './components/LiveVoiceRoom';
import { ImageEditor } from './components/ImageEditor';
import { ChatInterface } from './components/ChatInterface';
import { SafetyCenter } from './components/SafetyCenter';
import { AuthMatrix } from './components/AuthMatrix';
import { MatrixRain } from './components/MatrixRain';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { analyzeConversationRisk } from './services/geminiService';
import { generateSovereignIdentity, createAttestation, calculateTrustScore, SovereignIdentity, signPayload, verifyMessage, clearIdentity } from './services/sovereignService';
import { sanitizeMessageContent, securityAudit, generateNonce } from './services/securityService';
import { useKeyboardShortcuts, createAppShortcuts } from './hooks/useKeyboardShortcuts';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { config } from './services/configService';

const WORKSPACES: Workspace[] = [
  {
    id: 'w1',
    name: 'CANN.ON',
    icon: 'C',
    rooms: [
      { id: 'r1', name: 'command-deck', description: 'Public frequency', defaultModules: ['chat'], minTrustLevel: 'new' },
      { id: 'r2', name: 'tactical-voice', description: 'Tactical + Voice', defaultModules: ['chat', 'voice'], minTrustLevel: 'verified' },
      { id: 'r3', name: 'intel-vis', description: 'Image Synthesis', defaultModules: ['canvas'], minTrustLevel: 'verified' },
      { id: 'r4', name: 'recon-ai', description: 'Grounded Intelligence', defaultModules: ['chat'], minTrustLevel: 'new' },
    ]
  },
  {
    id: 'w2',
    name: 'BlackOps',
    icon: 'B',
    rooms: [
      { id: 'r5', name: 'shadow-link', description: 'Encrypted', defaultModules: ['chat', 'voice'], minTrustLevel: 'trusted' },
    ]
  }
];

const getPermissions = (level: TrustLevel): UserPermissions => {
  switch (level) {
    case 'admin':
    case 'trusted':
      return { canPostLinks: true, canUploadFiles: true, canDm: true, canJoinPrivateRooms: true, canUseVoice: true };
    case 'verified':
      return { canPostLinks: true, canUploadFiles: false, canDm: false, canJoinPrivateRooms: false, canUseVoice: true };
    case 'new':
    default:
      return { canPostLinks: false, canUploadFiles: false, canDm: false, canJoinPrivateRooms: false, canUseVoice: false };
  }
};

type BootPhase = 'BIOS' | 'AUTH' | 'HANDSHAKE' | 'READY';

export default function App() {
  // State declarations
  const [bootPhase, setBootPhase] = useState<BootPhase>('BIOS');
  const [bootLog, setBootLog] = useState<string[]>([]);
  const sovereignIdentityRef = useRef<SovereignIdentity | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(WORKSPACES[0].id);
  const [activeRoomId, setActiveRoomId] = useState<string>(WORKSPACES[0].rooms[0].id);
  const [activeModules, setActiveModules] = useState<ModuleType[]>(['chat']);
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [riskReports, setRiskReports] = useState<RiskReport[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);
  const [isKeyboardModalOpen, setIsKeyboardModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isCinematicMode, setIsCinematicMode] = useState(true);
  const [showNetworkStatus, setShowNetworkStatus] = useState(false);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const networkStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const networkStatus = useNetworkStatus();

  const activeWorkspace = WORKSPACES.find(w => w.id === activeWorkspaceId) || WORKSPACES[0];
  const activeRoom = activeWorkspace.rooms.find(r => r.id === activeRoomId) || activeWorkspace.rooms[0];
  const permissions = currentUser ? getPermissions(currentUser.safety.level) : getPermissions('new');

  function hasRoomAccess(room: Room, user: User | null): boolean {
    if (!user) return false;
    const levels: TrustLevel[] = ['new', 'verified', 'trusted', 'admin'];
    const userLevelIdx = levels.indexOf(user.safety.level);
    const roomLevelIdx = levels.indexOf(room.minTrustLevel);
    return userLevelIdx >= roomLevelIdx;
  }

  const isRoomLocked = !hasRoomAccess(activeRoom, currentUser);

  // Effects
  useEffect(() => {
    const runBios = async () => {
      const logs = [
        `INITIALIZING CANN.ON.AI KERNEL v${config.version}...`,
        "CHECKING MEMORY INTEGRITY... OK",
        "LOADING TACTICAL MODULES... OK",
        "MOUNTING SECURE ENCLAVE... OK",
        "ESTABLISHING UPLINK..."
      ];

      for (const log of logs) {
        setBootLog(prev => [...prev, log]);
        await new Promise(r => setTimeout(r, 250));
      }
      
      await new Promise(r => setTimeout(r, 500));
      setBootPhase('AUTH');
    };

    runBios();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('[App] Service Worker registered:', reg.scope))
        .catch(err => console.error('[App] Service Worker registration failed:', err));
    }
  }, []);

  useEffect(() => {
    setShowNetworkStatus(true);
    if (networkStatusTimeoutRef.current) {
      clearTimeout(networkStatusTimeoutRef.current);
    }
    networkStatusTimeoutRef.current = setTimeout(() => {
      setShowNetworkStatus(false);
    }, 3000);

    return () => {
      if (networkStatusTimeoutRef.current) {
        clearTimeout(networkStatusTimeoutRef.current);
      }
    };
  }, [networkStatus.online]);

  useEffect(() => {
    setActiveModules(activeRoom.defaultModules);
  }, [activeRoom]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '?' && e.shiftKey) {
        e.preventDefault();
        setIsKeyboardModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handlers
  const handleLogin = useCallback(async (provider: string, username: string) => {
    try {
      setBootPhase('HANDSHAKE');
      securityAudit.log('AUTH_LOGIN_ATTEMPT', { provider });
      
      await new Promise(r => setTimeout(r, 1000));
      
      const identity = await generateSovereignIdentity(username);
      sovereignIdentityRef.current = identity;
      
      const genesisAttestation = await createAttestation(identity, identity.did, 'trust_genesis', 30);
      
      const user: User = {
        id: identity.did, 
        did: identity.did,
        username: identity.username,
        avatarUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(identity.did)}&backgroundColor=18181b`,
        status: 'online',
        publicKey: identity.publicKeyPem,
        safety: {
          trustScore: 30,
          level: 'new',
          isIdentityVerified: true, 
          accountAgeDays: 0,
          flags: 0,
          attestations: [genesisAttestation]
        }
      };
      
      setCurrentUser(user);
      securityAudit.log('AUTH_LOGIN_SUCCESS', { did: identity.did, provider });
      
      setMessages({
        [WORKSPACES[0].rooms[0].id]: [{ 
          id: generateNonce(), 
          userId: 'system', 
          content: `SECURE CHANNEL ESTABLISHED via ${provider.toUpperCase()}_OAUTH.\nIDENTITY: ${identity.did}\nKEYS: EPHEMERAL [MEMORY_ONLY]`, 
          timestamp: new Date(), 
          type: 'system' 
        }]
      });

      setBootPhase('READY');
    } catch (error) {
      securityAudit.error('AUTH_LOGIN_ERROR', error instanceof Error ? error : new Error(String(error)), { provider });
      setBootPhase('AUTH');
      alert('Authentication failed. Please try again.');
    }
  }, []);

  const handleRoomSwitch = useCallback((newRoomId: string) => {
    if (newRoomId === activeRoomId) return;

    setMessages(prev => {
      const newState = { ...prev };
      delete newState[activeRoomId];
      return newState;
    });

    setActiveRoomId(newRoomId);
    setIsSidebarOpen(false);

    const roomName = WORKSPACES.find(w => w.rooms.find(r => r.id === newRoomId))?.rooms.find(r => r.id === newRoomId)?.name || 'unknown';

    setMessages(prev => ({
      ...prev,
      [newRoomId]: [{ 
        id: generateNonce(), 
        userId: 'system', 
        content: `Switched to node: #${roomName}. Previous cache flushed.`, 
        timestamp: new Date(), 
        type: 'system' 
      }]
    }));
  }, [activeRoomId]);

  const handlePurgeSession = useCallback(() => {
     if (window.confirm("CRITICAL: Destroy Identity Keys and Wipe Memory?")) {
       securityAudit.log('SESSION_PURGE_INITIATED');
       clearIdentity(sovereignIdentityRef.current);
       setMessages({});
       sovereignIdentityRef.current = null;
       setCurrentUser(null);
       setBootLog([]);
       setRiskReports([]);
       setSnapshots([]);
       setBootPhase('BIOS');
       sessionStorage.clear();
       localStorage.clear();
       window.location.reload(); 
     }
  }, []);

  const handleSendMessage = useCallback(async (msg: Message) => {
    try {
      const sanitizedContent = sanitizeMessageContent(msg.content);
      if (!sanitizedContent && msg.type === 'text') return;

      let finalMsg = { ...msg, content: sanitizedContent || msg.content };
      
      if (msg.type === 'text' && sovereignIdentityRef.current && msg.userId === currentUser?.id) {
         const payload = `${finalMsg.content}:${finalMsg.timestamp.getTime()}`;
         const signature = await signPayload(sovereignIdentityRef.current.keyPair.privateKey, payload);
         
         finalMsg = {
           ...finalMsg,
           authorDid: sovereignIdentityRef.current.did,
           signature: signature,
           verified: false
         };
         
         if (currentUser.publicKey) {
           const isValid = await verifyMessage(finalMsg, currentUser.publicKey);
           finalMsg.verified = isValid;
         }
      }

      setMessages(prev => ({
        ...prev,
        [activeRoomId]: [...(prev[activeRoomId] || []), finalMsg]
      }));
    } catch (error) {
      securityAudit.error('MESSAGE_SEND_ERROR', error instanceof Error ? error : new Error(String(error)));
    }
  }, [activeRoomId, currentUser]);

  const handleSnapshotMessage = useCallback(async (msg: Message) => {
    try {
      if (!currentUser || !sovereignIdentityRef.current) return;
      
      securityAudit.log('SNAPSHOT_CREATED', { messageId: msg.id, reporter: currentUser.did });
      
      const snapshotContent = {
        originalId: msg.id,
        content: sanitizeMessageContent(msg.content),
        reporterDid: currentUser.did,
        timestamp: new Date().getTime()
      };
      
      const contentHash = btoa(encodeURIComponent(snapshotContent.content)).substring(0, 16) + '...';
      
      const signature = await signPayload(
         sovereignIdentityRef.current.keyPair.privateKey, 
         JSON.stringify(snapshotContent)
      );

      const newSnapshot: Snapshot = {
        id: `snap_${Date.now()}_${generateNonce().slice(0, 8)}`,
        originalMessageId: msg.id,
        contentHash: contentHash,
        encryptedContent: snapshotContent.content,
        timestamp: new Date(),
        reason: 'user_report',
        reporterId: currentUser.id,
        reporterDid: currentUser.did,
        reporterSignature: signature
      };
      setSnapshots(prev => [newSnapshot, ...prev]);
      
      handleSendMessage({
        id: generateNonce(),
        userId: 'system',
        content: `Evidence Block ${newSnapshot.id} sealed. Signed by ${currentUser.did.substring(0, 12)}...`,
        timestamp: new Date(),
        type: 'alert'
      });
    } catch (error) {
      securityAudit.error('SNAPSHOT_ERROR', error instanceof Error ? error : new Error(String(error)));
    }
  }, [currentUser, handleSendMessage]);

  const handleTriggerScan = useCallback(async () => {
    const currentMessages = messages[activeRoomId] || [];
    if (currentMessages.length === 0) return;
    
    setIsScanning(true);
    handleSendMessage({ 
      id: generateNonce(), 
      userId: 'system', 
      content: 'Scanning local buffer for risk patterns...', 
      timestamp: new Date(), 
      type: 'system' 
    });

    try {
      securityAudit.log('RISK_SCAN_TRIGGERED', { roomId: activeRoomId, messageCount: currentMessages.length });
      
      const report = await analyzeConversationRisk(currentMessages, activeRoomId);
      setRiskReports(prev => [report, ...prev]);
      
      handleSendMessage({
        id: generateNonce(),
        userId: 'system',
        content: `Scan Complete. Risk Score: ${report.riskScore}/100.`,
        timestamp: new Date(),
        type: 'alert'
      });

      if (report.riskLevel !== 'low' && currentUser) {
         setIsSafetyModalOpen(true); 
         if (sovereignIdentityRef.current) {
            const penalty = Math.floor(report.riskScore * -0.1);
            const penaltyAttestation = await createAttestation(
              sovereignIdentityRef.current,
              currentUser.did,
              'trust_delta',
              penalty
            );
            
            setCurrentUser(prev => {
              if(!prev) return null;
              const newAttestations = [...prev.safety.attestations, penaltyAttestation];
              const newScore = calculateTrustScore(newAttestations);
              
              let newLevel: TrustLevel = prev.safety.level;
              if (newScore < 30) newLevel = 'new';
              else if (newScore < 60 && prev.safety.level === 'trusted') newLevel = 'verified';

              return {
                ...prev,
                safety: { ...prev.safety, trustScore: newScore, level: newLevel, attestations: newAttestations }
              };
            });
         }
      }

    } catch (e) {
      securityAudit.error('RISK_SCAN_ERROR', e instanceof Error ? e : new Error(String(e)));
      handleSendMessage({ 
        id: generateNonce(), 
        userId: 'system', 
        content: 'Scan Failed: Neural Link Timeout.', 
        timestamp: new Date(), 
        type: 'alert' 
      });
    } finally {
      setIsScanning(false);
    }
  }, [activeRoomId, currentUser, handleSendMessage, messages]);

  const handleSimulateLevel = useCallback(async (level: TrustLevel) => {
    if (!currentUser || !sovereignIdentityRef.current) return;
    
    try {
      securityAudit.log('TRUST_LEVEL_CHANGE', { from: currentUser.safety.level, to: level });
      
      const targetScore = level === 'new' ? 30 : level === 'verified' ? 60 : 95;
      const current = calculateTrustScore(currentUser.safety.attestations);
      const delta = targetScore - current;
      
      const attestation = await createAttestation(
        sovereignIdentityRef.current, 
        currentUser.did, 
        'trust_delta', 
        delta
      );

      setCurrentUser(prev => {
        if(!prev) return null;
        const newAttestations = [...prev.safety.attestations, attestation];
        return {
          ...prev,
          safety: {
            ...prev.safety,
            level,
            trustScore: targetScore,
            attestations: newAttestations
          }
        };
      });
    } catch (error) {
      securityAudit.error('TRUST_LEVEL_CHANGE_ERROR', error instanceof Error ? error : new Error(String(error)));
    }
  }, [currentUser]);

  const getAllRoomIds = useCallback(() => {
    return WORKSPACES.flatMap(w => w.rooms.map(r => r.id));
  }, []);

  const handleSwitchRoom = useCallback((direction: 'next' | 'prev') => {
    const allRoomIds = getAllRoomIds();
    const currentIndex = allRoomIds.indexOf(activeRoomId);
    let newIndex: number;
    
    if (direction === 'next') {
      newIndex = (currentIndex + 1) % allRoomIds.length;
    } else {
      newIndex = currentIndex === 0 ? allRoomIds.length - 1 : currentIndex - 1;
    }
    
    handleRoomSwitch(allRoomIds[newIndex]);
  }, [activeRoomId, getAllRoomIds, handleRoomSwitch]);

  const toggleModule = (module: ModuleType) => {
    setActiveModules(prev => 
      prev.includes(module) 
        ? prev.filter(m => m !== module) 
        : [...prev, module]
    );
  };

  // Keyboard shortcuts
  const shortcuts = createAppShortcuts(
    {
      toggleSidebar: () => setIsSidebarOpen(prev => !prev),
      toggleSafetyModal: () => setIsSafetyModalOpen(prev => !prev),
      toggleCinematicMode: () => setIsCinematicMode(prev => !prev),
      focusChat: () => chatInputRef.current?.focus(),
      sendMessage: () => { /* Handled by ChatInterface */ },
      triggerScan: handleTriggerScan,
      purgeSession: handlePurgeSession,
      switchRoom: handleSwitchRoom
    },
    { isSidebarOpen, isSafetyModalOpen, isCinematicMode }
  );

  useKeyboardShortcuts({ 
    shortcuts, 
    enabled: bootPhase === 'READY' 
  });

  // Render phases
  if (bootPhase === 'BIOS') {
    return (
      <div className="h-screen w-screen bg-black text-nc-accent font-mono p-10 flex flex-col justify-end">
        <div className="mb-8">
          <TerminalIcon className="w-16 h-16 animate-pulse mb-4 text-nc-accent" />
          <h1 className="text-4xl font-bold mb-2">CANN.ON.AI_BIOS</h1>
          <p className="text-zinc-500">SYSTEM INITIALIZATION SEQUENCE</p>
        </div>
        <div className="space-y-1">
          {bootLog.map((line, i) => (
            <div key={i} className="text-sm border-l-2 border-nc-accent/50 pl-2 animate-slide-in-left">
              <span className="opacity-50 mr-2">[{new Date().toLocaleTimeString()}]</span>
              {line}
            </div>
          ))}
          <div className="h-4 w-4 bg-nc-accent animate-pulse mt-2" />
        </div>
      </div>
    );
  }

  if (bootPhase === 'AUTH' || bootPhase === 'HANDSHAKE') {
    return (
      <div className="h-screen w-screen bg-black flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(34,197,94,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(34,197,94,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
        <AuthMatrix onLogin={handleLogin} />
      </div>
    );
  }

  if (!currentUser) return null;

  return (
    <ErrorBoundary onReset={() => window.location.reload()}>
      <div className="flex h-screen overflow-hidden bg-transparent text-zinc-300 font-sans selection:bg-nc-accent selection:text-black relative">
        <MatrixRain messages={messages} enabled={isCinematicMode} />

        {showNetworkStatus && (
          <div className={`fixed top-4 right-4 z-[100] px-3 py-2 rounded-lg border flex items-center gap-2 text-xs font-mono transition-all ${
            networkStatus.online 
              ? 'bg-green-900/30 border-green-500/50 text-green-400' 
              : 'bg-red-900/30 border-red-500/50 text-red-400'
          }`}>
            {networkStatus.online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            <span>{networkStatus.online ? 'ONLINE' : 'OFFLINE'}</span>
            {networkStatus.effectiveType && (
              <span className="text-zinc-500">| {networkStatus.effectiveType.toUpperCase()}</span>
            )}
          </div>
        )}

        {isSafetyModalOpen && (
          <SafetyCenter 
            user={currentUser} 
            riskReports={riskReports}
            snapshots={snapshots}
            onClose={() => setIsSafetyModalOpen(false)} 
            onSimulateLevel={handleSimulateLevel}
          />
        )}

        {isKeyboardModalOpen && (
          <KeyboardShortcutsModal 
            shortcuts={shortcuts}
            onClose={() => setIsKeyboardModalOpen(false)}
          />
        )}

        <nav className="w-16 flex flex-col items-center py-4 bg-black/80 border-r border-nc-border z-30 shrink-0">
          {WORKSPACES.map(ws => (
            <button
              key={ws.id}
              onClick={() => {
                setActiveWorkspaceId(ws.id);
                handleRoomSwitch(ws.rooms[0].id);
              }}
              className={`w-10 h-10 mb-3 rounded-xl flex items-center justify-center transition-all duration-200 group relative ${
                activeWorkspaceId === ws.id ? 'bg-nc-accent text-black rounded-lg' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
            >
              <span className="font-mono font-bold text-lg">{ws.icon}</span>
              <div className="absolute left-14 bg-black px-2 py-1 rounded text-xs border border-nc-border opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none transition-opacity z-50">
                {ws.name}
              </div>
            </button>
          ))}
          <div className="mt-auto space-y-3 flex flex-col items-center">
            <button 
              onClick={() => setIsKeyboardModalOpen(true)}
              className="w-10 h-10 rounded-full flex items-center justify-center transition-all border bg-zinc-900/50 text-zinc-500 hover:text-nc-accent hover:bg-nc-accent/10 border-transparent hover:border-nc-accent"
              title="Keyboard Shortcuts (?)">
              <Keyboard className="w-5 h-5" />
            </button>
            
            <button 
              onClick={() => setIsSafetyModalOpen(true)}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${
                 riskReports.some(r => r.riskLevel === 'high' || r.riskLevel === 'critical') 
                 ? 'bg-red-900/50 text-red-500 border-red-500 animate-pulse' 
                 : 'bg-zinc-900/50 text-zinc-500 hover:text-nc-accent hover:bg-nc-accent/10 border-transparent hover:border-nc-accent'
              }`}
              title="Sovereign Identity Matrix">
              <Shield className="w-5 h-5" />
            </button>
            
            <button 
              onClick={handlePurgeSession}
              className="w-10 h-10 bg-zinc-900 rounded-full flex items-center justify-center text-red-500 hover:text-white hover:bg-red-600 transition-colors"
              title="DESTROY KEYS & WIPE (Ctrl+Shift+Del)">
              <Power className="w-5 h-5" />
            </button>
          </div>
        </nav>

        <aside className={`w-64 bg-nc-panel/70 flex flex-col border-r border-nc-border transition-all duration-300 absolute md:relative z-20 h-full ${
          isSidebarOpen ? 'translate-x-16 md:translate-x-0' : '-translate-x-full md:translate-x-0 ml-16 md:ml-0'
        }`}>
          <div className="h-14 border-b border-nc-border flex items-center px-4 justify-between shrink-0">
            <h1 className="font-mono font-bold text-sm tracking-wider uppercase text-white truncate">
              {activeWorkspace.name}_NODE
            </h1>
            <button className="md:hidden" onClick={() => setIsSidebarOpen(false)}>
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="px-2 py-2 text-xs font-mono text-zinc-600 font-bold uppercase tracking-wider">Rooms</div>
            {activeWorkspace.rooms.map(room => {
               const canEnter = hasRoomAccess(room, currentUser);
               return (
                <button
                  key={room.id}
                  onClick={() => handleRoomSwitch(room.id)}
                  className={`w-full text-left px-3 py-2 rounded font-mono text-sm transition-all group relative ${
                    activeRoomId === room.id 
                      ? 'bg-zinc-800/80 text-white border-l-2 border-nc-accent' 
                      : canEnter ? 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300 border-l-2 border-transparent' : 'text-zinc-700 opacity-60 cursor-not-allowed border-l-2 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate flex items-center gap-2">
                      {room.name}
                      {!canEnter && <Lock className="w-3 h-3" />}
                    </span>
                    <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                       {room.defaultModules.includes('voice') && <Radio className="w-3 h-3 text-nc-accent" />}
                       {room.defaultModules.includes('canvas') && <Palette className="w-3 h-3 text-yellow-500" />}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="h-16 bg-black/40 border-t border-nc-border flex items-center px-4 space-x-3 shrink-0">
            <div className="relative cursor-pointer" onClick={() => setIsSafetyModalOpen(true)}>
               <img src={currentUser.avatarUrl} alt="Me" className="w-9 h-9 rounded-md bg-zinc-800 border border-zinc-700 hover:border-nc-accent transition-all object-cover" />
               <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-black shadow-[0_0_5px_rgba(34,197,94,0.6)]"></div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-1">
                <div className="font-mono text-xs font-bold text-white truncate">{currentUser.username}</div>
                <Shield className="w-3 h-3 text-nc-accent" />
              </div>
              <div className="text-[9px] text-zinc-600 truncate font-mono uppercase" title={currentUser.did}>
                DID: {currentUser.did.substring(8, 20)}...
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0 bg-transparent relative h-full z-10">
          <header className="h-14 border-b border-nc-border flex items-center justify-between px-4 md:px-6 bg-nc-bg/70 sticky top-0 z-10 shrink-0">
            <div className="flex items-center space-x-4 min-w-0">
              <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="md:hidden text-zinc-400">
                 <Menu className="w-5 h-5" />
              </button>
              
              <div className="flex flex-col">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-white tracking-tight text-lg">#{activeRoom.name}</span>
                  {activeRoom.minTrustLevel !== 'new' && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border uppercase ${
                       isRoomLocked ? 'bg-red-900/20 text-red-500 border-red-500/50' : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    }`}>
                      {isRoomLocked ? 'LOCKED' : `REQ: ${activeRoom.minTrustLevel}`}
                    </span>
                  )}
                  {isScanning && <Loader2 className="w-4 h-4 text-nc-accent animate-spin ml-2" />}
                </div>
              </div>
            </div>

            {!isRoomLocked && (
              <div className="flex items-center space-x-1 bg-zinc-900/50 p-1 rounded-lg border border-nc-border">
                <button 
                  onClick={() => setIsCinematicMode(!isCinematicMode)} 
                  className={`p-2 rounded transition-all ${isCinematicMode ? 'bg-green-900/30 text-nc-accent shadow-sm shadow-green-900/20' : 'text-zinc-500 hover:text-zinc-300'}`}
                  title={isCinematicMode ? "Disable Cinematic Matrix (Ctrl+M)" : "Enable Cinematic Matrix (Ctrl+M)"}>
                  <MonitorPlay className="w-4 h-4" />
                </button>
                <div className="w-px h-4 bg-zinc-800 mx-1"></div>
                <button onClick={() => toggleModule('chat')} className={`p-2 rounded transition-all ${activeModules.includes('chat') ? 'bg-zinc-700 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}>
                  <MessageSquare className="w-4 h-4" />
                </button>
                <button onClick={() => toggleModule('voice')} className={`p-2 rounded transition-all ${activeModules.includes('voice') ? 'bg-nc-accent/20 text-nc-accent shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}>
                  <Radio className="w-4 h-4" />
                </button>
                <button onClick={() => toggleModule('canvas')} className={`p-2 rounded transition-all ${activeModules.includes('canvas') ? 'bg-yellow-500/20 text-yellow-500 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}>
                  <Palette className="w-4 h-4" />
                </button>
              </div>
            )}
          </header>

          {isRoomLocked ? (
            <div className="flex-1 flex flex-col items-center justify-center bg-black/50 p-8 text-center">
              <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center mb-6 border border-zinc-800">
                <Lock className="w-8 h-8 text-zinc-600" />
              </div>
              <h2 className="text-xl font-mono font-bold text-white mb-2">ACCESS RESTRICTED</h2>
              <p className="text-zinc-500 max-w-md font-mono text-sm mb-6">
                This node requires {activeRoom.minTrustLevel.toUpperCase()} clearance. 
              </p>
            </div>
          ) : (
            <div className="flex-1 flex overflow-hidden relative">
              {activeModules.includes('canvas') && (
                <div className="flex-1 min-w-[300px] border-r border-nc-border transition-all duration-300">
                    <ImageEditor />
                </div>
              )}
              {activeModules.includes('voice') && (
                <div className="flex-1 min-w-[300px] border-r border-nc-border bg-nc-bg/50 flex items-center justify-center relative overflow-hidden transition-all duration-300">
                  <div className="z-10 w-full h-full">
                    <LiveVoiceRoom />
                  </div>
                </div>
              )}
              {activeModules.includes('chat') && (
                <div className="flex-1 min-w-[320px] flex flex-col transition-all duration-300">
                  <ChatInterface 
                    messages={messages[activeRoomId] || []}
                    currentUser={currentUser}
                    permissions={permissions}
                    onSendMessage={handleSendMessage}
                    onTriggerScan={handleTriggerScan}
                    onSnapshot={handleSnapshotMessage}
                    isAiEnabled={activeRoom.name === 'recon-ai'}
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}
