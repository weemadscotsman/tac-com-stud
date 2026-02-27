
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Search, Zap, Globe, Command, AlertTriangle, Link as LinkIcon, Camera, Flame, CheckCircle2, FileText, X, AlertCircle, Loader2 } from 'lucide-react';
import { Message, User, UserPermissions, UserStatus } from '../types';
import { searchWithGemini, summarizeConversation } from '../services/geminiService';
import { sanitizeMessageContent, isSafeUrl } from '../services/securityService';

interface ChatInterfaceProps {
  messages: Message[];
  currentUser: User | null;
  permissions: UserPermissions;
  onSendMessage: (msg: Message) => void;
  onTriggerScan: () => void;
  onSnapshot: (msg: Message) => void;
  isAiEnabled?: boolean;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ 
  messages, 
  currentUser, 
  permissions,
  onSendMessage,
  onSnapshot,
  isAiEnabled = false
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'error' | 'success', message: string} | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Search & Summary State
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);

  useEffect(() => {
    // Only scroll if not searching to avoid jumping while browsing results
    if (!searchQuery) {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, searchQuery]);

  // Clear feedback after 4s
  useEffect(() => {
    if (feedback) {
      const t = setTimeout(() => setFeedback(null), 4000);
      return () => clearTimeout(t);
    }
  }, [feedback]);

  const validateContent = useCallback((text: string): boolean => {
    // Sanitize first
    const sanitized = sanitizeMessageContent(text);
    if (sanitized !== text.trim()) {
      setFeedback({ type: 'error', message: "Invalid characters detected in message." });
      return false;
    }

    if (!permissions.canPostLinks) {
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      if (urlRegex.test(text)) {
        setFeedback({ type: 'error', message: "TRUST_LEVEL_LOW: External links restricted." });
        return false;
      }
    }
    return true;
  }, [permissions.canPostLinks]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || !currentUser) return;

    if (!validateContent(inputValue)) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      userId: currentUser.id,
      content: sanitizeMessageContent(inputValue),
      timestamp: new Date(),
      type: 'text',
      verified: false // App.tsx will verify and sign
    };

    onSendMessage(userMsg);
    setInputValue('');

    if (isAiEnabled) {
      setIsThinking(true);
      try {
        const result = await searchWithGemini(userMsg.content);
        
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          userId: 'ai_agent',
          content: result.text,
          timestamp: new Date(),
          type: 'ai-response',
          groundingSources: result.sources
        };
        onSendMessage(aiMsg);
      } catch (err: any) {
        console.error(err);
        setFeedback({ type: 'error', message: err.message || "Neural link unstable." });
        onSendMessage({
          id: Date.now().toString(),
          userId: 'system',
          content: 'SYSTEM_ERROR: Neural Handshake Failed.',
          timestamp: new Date(),
          type: 'system'
        });
      } finally {
        setIsThinking(false);
      }
    }
  };

  const handleSummarize = async () => {
    setShowSummary(true);
    setSummaryText(null);
    setIsSummarizing(true);
    try {
      const text = await summarizeConversation(messages);
      setSummaryText(text);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || "Summary generation failed." });
      setShowSummary(false);
    } finally {
      setIsSummarizing(false);
    }
  };

  const getStatusColor = (status: UserStatus | undefined) => {
    switch(status) {
      case 'online': return 'bg-nc-accent shadow-[0_0_6px_rgba(34,197,94,0.6)]';
      case 'idle': return 'bg-yellow-500 shadow-[0_0_6px_rgba(234,179,8,0.6)]';
      case 'dnd': return 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.6)]';
      case 'offline': return 'bg-zinc-600';
      default: return 'bg-zinc-600';
    }
  };

  const renderTrustBadge = (msg: Message) => {
    if (msg.userId === 'system') return <Zap className="w-3 h-3 text-yellow-500" />;
    if (msg.userId === 'ai_agent') return <div className="w-3 h-3 bg-nc-accent rounded-sm" />;
    
    // Check verification status
    if (msg.verified) {
      return (
         <div className="flex items-center gap-1 bg-green-900/30 px-1 py-0.5 rounded border border-green-900/50" title="Cryptographically Verified">
            <CheckCircle2 className="w-3 h-3 text-nc-accent" />
            <span className="text-[9px] font-mono text-green-400">SIGNED</span>
         </div>
      );
    }
    return <div className="w-3 h-3 rounded-full border border-zinc-600" title="Unverified" />;
  };

  const filteredMessages = messages.filter(m => 
    searchQuery === '' || 
    m.content.toLowerCase().includes(searchQuery.toLowerCase()) || 
    m.userId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-nc-bg/70 relative">
      
      {/* HEADER BAR with TOOLS */}
      <div className="bg-black/80 border-b border-nc-border p-2 flex justify-between items-center z-20">
         <div className="flex items-center gap-2 px-2">
            <Flame className="w-3 h-3 text-orange-500 animate-pulse" />
            <span className="text-[10px] font-mono text-zinc-500 tracking-widest uppercase hidden md:inline">CANN.ON.AI // ENCRYPTED_MESH</span>
         </div>
         <div className="flex items-center gap-1">
            <button 
              onClick={() => { setShowSearch(!showSearch); setSearchQuery(''); }}
              className={`p-1.5 rounded hover:bg-zinc-800 transition-colors ${showSearch ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
              title="Search History"
            >
               <Search className="w-4 h-4" />
            </button>
            <button 
              onClick={handleSummarize}
              className="p-1.5 rounded hover:bg-zinc-800 transition-colors text-zinc-500 hover:text-nc-accent"
              title="Generate SITREP (Summary)"
            >
               <FileText className="w-4 h-4" />
            </button>
         </div>
      </div>

      {/* SEARCH BAR */}
      {showSearch && (
        <div className="bg-zinc-900/80 border-b border-nc-border p-2 animate-in slide-in-from-top-2">
          <div className="flex items-center bg-black border border-zinc-700 rounded px-2">
            <Search className="w-3 h-3 text-zinc-500 mr-2" />
            <input 
              className="bg-transparent border-none text-xs text-white p-2 w-full focus:outline-none font-mono"
              placeholder="FILTER_COMMS..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-zinc-500 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* FEEDBACK TOAST */}
      {feedback && (
        <div className={`absolute top-12 left-4 right-4 z-30 border p-3 rounded shadow-lg flex items-center space-x-3 animate-in slide-in-from-top-2 backdrop-blur-md ${
           feedback.type === 'error' ? 'bg-red-900/80 border-red-500 text-white' : 'bg-green-900/80 border-green-500 text-white'
        }`}>
          {feedback.type === 'error' ? <AlertCircle className="w-5 h-5 text-red-400" /> : <CheckCircle2 className="w-5 h-5 text-green-400" />}
          <span className="font-mono text-xs">{feedback.message}</span>
        </div>
      )}

      {/* SUMMARY MODAL */}
      {showSummary && (
        <div className="absolute inset-0 z-40 bg-black/90 backdrop-blur-sm flex items-center justify-center p-8 animate-in fade-in">
           <div className="bg-nc-panel border border-nc-border rounded-lg max-w-2xl w-full max-h-[80vh] flex flex-col shadow-2xl">
              <div className="flex justify-between items-center p-4 border-b border-nc-border bg-black/50">
                 <h3 className="text-sm font-mono font-bold text-white flex items-center gap-2">
                   <FileText className="w-4 h-4 text-nc-accent" /> TACTICAL SITREP
                 </h3>
                 <button onClick={() => setShowSummary(false)} className="text-zinc-500 hover:text-white"><X className="w-4 h-4" /></button>
              </div>
              <div className="p-6 overflow-y-auto font-mono text-sm leading-relaxed text-zinc-300">
                 {isSummarizing ? (
                    <div className="flex flex-col items-center justify-center py-12 space-y-4">
                       <Loader2 className="w-8 h-8 text-nc-accent animate-spin" />
                       <span className="text-xs text-zinc-500 animate-pulse">ANALYZING PACKET TRAFFIC...</span>
                    </div>
                 ) : (
                    <div className="whitespace-pre-wrap">{summaryText}</div>
                 )}
              </div>
           </div>
        </div>
      )}

      {/* MESSAGES AREA */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {filteredMessages.length === 0 && searchQuery && (
           <div className="text-center text-zinc-600 font-mono text-xs py-10">NO MATCHING PACKETS FOUND.</div>
        )}
        
        {filteredMessages.map((msg) => {
          // Status Logic
          let status: UserStatus = 'offline';
          if (msg.userId === currentUser?.id) status = currentUser.status;
          if (msg.userId === 'ai_agent') status = 'online';
          if (msg.userId === 'system') status = 'online';

          return (
            <div key={msg.id} className={`group flex space-x-4 relative ${msg.type === 'system' ? 'opacity-70' : ''}`}>
              
              {msg.type === 'system' ? (
                <div className="w-10 flex justify-center"><Zap className="w-4 h-4 text-yellow-500 mt-1" /></div>
              ) : msg.userId === 'ai_agent' ? (
                <div className="w-10 h-10 rounded-sm bg-nc-accent text-black flex items-center justify-center font-bold font-mono text-xs shadow-lg shadow-green-900/50">AI</div>
              ) : (
                <div className="relative">
                  <img src={currentUser?.avatarUrl || "https://picsum.photos/40/40"} className="w-10 h-10 rounded-lg grayscale group-hover:grayscale-0 transition-all object-cover" alt="User" />
                  {/* USER STATUS INDICATOR */}
                  {msg.userId !== 'system' && (
                    <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-black ${getStatusColor(status)}`} title={status.toUpperCase()}></div>
                  )}
                </div>
              )}
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-1">
                  <span className={`font-mono font-bold text-sm flex items-center gap-1 ${msg.userId === 'ai_agent' ? 'text-nc-accent' : 'text-white'}`}>
                    {msg.userId === currentUser?.id ? currentUser?.username : msg.userId}
                    {renderTrustBadge(msg)}
                  </span>
                  <span className="text-[10px] text-zinc-600">
                    {msg.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </span>
                </div>
                
                <div className="text-sm md:text-base leading-relaxed text-zinc-300 whitespace-pre-wrap">
                  {msg.isHidden ? (
                     <div className="italic text-zinc-600 flex items-center gap-2 border border-zinc-800 p-2 rounded bg-zinc-900/30">
                       <AlertTriangle className="w-4 h-4" />
                       Message hidden.
                     </div>
                  ) : (
                     msg.content
                  )}
                </div>

                {msg.groundingSources && msg.groundingSources.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {msg.groundingSources.map((source, idx) => (
                      isSafeUrl(source.uri) && (
                        <a key={idx} href={source.uri} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-1 bg-zinc-900 border border-zinc-700 px-2 py-1 rounded text-xs text-zinc-400 hover:text-nc-accent hover:border-nc-accent transition-colors">
                          <Globe className="w-3 h-3" />
                          <span className="max-w-[200px] truncate">{source.title}</span>
                        </a>
                      )
                    ))}
                  </div>
                )}
              </div>

              {/* Hover Actions */}
              {msg.type === 'text' && msg.userId !== 'system' && (
                <div className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 transition-opacity flex items-center space-x-1 bg-nc-bg pl-2">
                   <button onClick={() => onSnapshot(msg)} className="p-1.5 hover:bg-zinc-800 rounded text-zinc-500 hover:text-red-500 transition-colors" title="Snapshot Evidence">
                     <Camera className="w-4 h-4" />
                   </button>
                </div>
              )}

            </div>
          );
        })}
        
        {isThinking && (
          <div className="flex space-x-4 animate-pulse">
            <div className="w-10 h-10 bg-zinc-900 rounded-sm" />
            <div className="space-y-2">
              <div className="h-4 w-32 bg-zinc-900 rounded" />
              <div className="h-4 w-64 bg-zinc-900 rounded" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-nc-bg/90 border-t border-nc-border">
        <form 
          onSubmit={handleSend}
          className={`bg-zinc-900/50 border rounded-lg p-2 flex items-center space-x-2 transition-all ${
            feedback?.type === 'error' ? 'border-red-500/50' : isAiEnabled ? 'border-nc-accent/30 focus-within:border-nc-accent' : 'border-zinc-700 focus-within:border-zinc-500'
          }`}
        >
          <button type="button" className="p-2 text-zinc-500 hover:text-white rounded-md hover:bg-zinc-800 transition-colors">
            <Command className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={isAiEnabled ? "Search Tactical Database..." : "Broadcast encrypted packet..."}
            className="flex-1 bg-transparent text-white placeholder-zinc-600 focus:outline-none font-sans"
          />
          <div className="flex items-center space-x-1 border-l border-zinc-800 pl-2">
            <div className={`p-2 transition-colors ${permissions.canPostLinks ? 'text-zinc-500 hover:text-white cursor-pointer' : 'text-zinc-800 cursor-not-allowed'}`} title={permissions.canPostLinks ? "Attach Link" : "Links Locked"}>
              <LinkIcon className="w-4 h-4" />
            </div>
            {isAiEnabled && <Search className="w-4 h-4 text-nc-accent mr-2" />}
            <button type="submit" disabled={!inputValue.trim()} className="p-2 text-nc-accent hover:bg-nc-accent/10 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
