import React, { useEffect, useRef, useState, useCallback } from 'react';
import { LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Activity, Radio, XCircle, AlertCircle } from 'lucide-react';
import { getGeminiClient, createPcmBlob, decodeAudioData, base64ToUint8Array } from '../services/geminiService';
import { securityAudit } from '../services/securityService';

export const LiveVoiceRoom: React.FC = () => {

  const [isMuted, setIsMuted] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [volume, setVolume] = useState(0); // For visualization

  // Refs for Audio Contexts and Stream Management
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const [error, setError] = useState<string | null>(null);

  const cleanup = useCallback(() => {
    // Stop mic stream
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    
    // Close audio contexts
    if (inputAudioContextRef.current?.state !== 'closed') {
      inputAudioContextRef.current?.close().catch(() => {});
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current?.state !== 'closed') {
      outputAudioContextRef.current?.close().catch(() => {});
      outputAudioContextRef.current = null;
    }
    
    // Stop all playing sources
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch {}
    });
    sourcesRef.current.clear();
    
    // Reset state refs
    sessionPromiseRef.current = null;
    nextStartTimeRef.current = 0;
    processorRef.current = null;
    sourceNodeRef.current = null;
    

    setStatus('idle');
  }, []);

  const startSession = useCallback(async () => {
    try {
      setError(null);
      setStatus('connecting');
      securityAudit.log('VOICE_SESSION_START');
      const ai = getGeminiClient();

      // Initialize Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Connect to Live API
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: "You are 'Nexus', a helpful, concise AI integrated into a Cyberpunk communication node called NoCords. Keep responses cool, brief, and technical.",
        },
        callbacks: {
          onopen: () => {
            securityAudit.log('VOICE_SESSION_CONNECTED');
            setStatus('connected');


            // Setup Mic Stream
            if (!inputAudioContextRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(stream);
            sourceNodeRef.current = source;

            // ScriptProcessor for raw PCM access (bufferSize: 4096)
            const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              if (isMutedRef.current) return; // Use ref to avoid stale closure

              const inputData = e.inputBuffer.getChannelData(0);
              
              // Visualization data
              let sum = 0;
              for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
              setVolume(Math.sqrt(sum / inputData.length) * 100);

              const pcmBlob = createPcmBlob(inputData);
              
              sessionPromiseRef.current?.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(processor);
            processor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (!outputAudioContextRef.current) return;

            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
              const ctx = outputAudioContextRef.current;
              // Ensure nextStartTime is at least current time to avoid drift/gaps
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioData = base64ToUint8Array(base64Audio);
              const audioBuffer = await decodeAudioData(audioData, ctx, 24000, 1);
              
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              
              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
              });

              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }
            
            // Handle Interruption
            if (message.serverContent?.interrupted) {
               console.log("Interrupted");
               sourcesRef.current.forEach(src => src.stop());
               sourcesRef.current.clear();
               nextStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            securityAudit.log('VOICE_SESSION_CLOSED');
            cleanup();
          },
          onerror: (err) => {
            securityAudit.error('VOICE_SESSION_ERROR', err instanceof Error ? err : new Error(String(err)));
            setError('Voice session error. Please try again.');
            setStatus('error');
            cleanup();
          }
        }
      });
    } catch (e: any) {
      securityAudit.error('VOICE_SESSION_START_ERROR', e instanceof Error ? e : new Error(String(e)));
      setError(e.message || 'Failed to start voice session');
      setStatus('error');
    }
  }, [cleanup, isMuted]);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  // Use ref for mute state to avoid stale closure in onaudioprocess
  const isMutedRef = useRef(isMuted);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  return (
    <div className="flex flex-col items-center justify-center h-full p-8 bg-nc-bg text-nc-fg">
      <div className={`relative flex items-center justify-center w-64 h-64 rounded-full border-4 transition-all duration-500 ${
        status === 'connected' ? 'border-nc-accent shadow-[0_0_50px_rgba(34,197,94,0.3)]' : 'border-zinc-800'
      }`}>
        {/* Animated Inner Circle based on Volume */}
        {status === 'connected' && (
           <div 
             className="absolute bg-nc-accent rounded-full opacity-20 transition-all duration-75"
             style={{ 
               width: `${100 + volume * 2}%`, 
               height: `${100 + volume * 2}%` 
             }}
           />
        )}
        
        <div className="z-10 flex flex-col items-center space-y-4">
          <Activity className={`w-16 h-16 ${status === 'connected' ? 'text-nc-accent' : 'text-zinc-600'}`} />
          <span className="font-mono text-sm tracking-widest uppercase">
            {status === 'idle' ? 'VOICE LINK READY' : status}
          </span>
        </div>
      </div>

      <div className="flex space-x-6 mt-12">
        {status === 'idle' || status === 'error' ? (
          <button 
            onClick={startSession}
            className="flex items-center space-x-2 px-8 py-4 bg-nc-accent text-black font-bold font-mono rounded-sm hover:bg-green-400 transition-colors uppercase tracking-widest"
          >
            <Radio className="w-5 h-5" />
            <span>Connect Node</span>
          </button>
        ) : (
          <>
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className={`p-6 rounded-full border-2 transition-colors ${
                isMuted ? 'bg-red-500/20 border-red-500 text-red-500' : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
            <button 
              onClick={cleanup}
              className="p-6 rounded-full border-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
            >
              <XCircle className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="mt-4 p-3 bg-red-900/30 border border-red-500/50 rounded flex items-center gap-2 text-red-400 text-sm max-w-md">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-8 text-center max-w-md">
        <p className="text-zinc-500 text-xs font-mono">
          MODEL: gemini-2.0-flash-exp // LATENCY: LOW
        </p>
      </div>
    </div>
  );
};