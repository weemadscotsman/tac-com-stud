import React, { useState, useRef, useCallback } from 'react';
import { Upload, Wand2, ArrowRight, Image as ImageIcon, Loader2, AlertCircle } from 'lucide-react';
import { editImageWithGemini } from '../services/geminiService';
import { validateFileType, validateFileSize, sanitizeMessageContent } from '../services/securityService';
import { config } from '../services/configService';

export const ImageEditor: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/png');
  const [prompt, setPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [resultText, setResultText] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    // Validate file type
    if (!validateFileType(file, config.security.allowedFileTypes)) {
      setError(`Invalid file type. Allowed: ${config.security.allowedFileTypes.join(', ')}`);
      return;
    }

    // Validate file size
    if (!validateFileSize(file, config.security.maxFileSize)) {
      setError(`File too large. Maximum size: ${config.security.maxFileSize / 1024 / 1024}MB`);
      return;
    }

    setMimeType(file.type);
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage(reader.result as string);
      setResultImage(null);
      setResultText(null);
    };
    reader.onerror = () => {
      setError('Failed to read file. Please try again.');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleProcess = async () => {
    if (!selectedImage || !prompt || isProcessing) return;
    
    setIsProcessing(true);
    setResultImage(null);
    setResultText(null);
    setError(null);

    try {
      // Sanitize prompt
      const sanitizedPrompt = sanitizeMessageContent(prompt);
      if (!sanitizedPrompt) {
        setError('Invalid prompt');
        setIsProcessing(false);
        return;
      }

      // Remove Data URL prefix to get raw base64
      const base64Data = selectedImage.split(',')[1];
      const { generatedImageUri, textResponse } = await editImageWithGemini(base64Data, mimeType, sanitizedPrompt);
      
      if (generatedImageUri) setResultImage(generatedImageUri);
      if (textResponse) setResultText(textResponse);
      
    } catch (err: any) {
      setError(err.message || "Error processing image.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-nc-bg p-6 overflow-y-auto">
      <div className="mb-8 border-b border-nc-border pb-4">
        <h2 className="text-2xl font-mono font-bold text-white mb-1 flex items-center gap-2">
          <Wand2 className="w-6 h-6 text-nc-accent" />
          CANN.ON_VISUAL_LAB
        </h2>
        <p className="text-zinc-500 text-sm font-mono">GEMINI-2.0-FLASH-IMAGE // TACTICAL_EDIT</p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-3 bg-red-900/30 border border-red-500/50 rounded flex items-center gap-2 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 flex-1">
        {/* Input Column */}
        <div className="flex flex-col gap-4">
          <div 
            onClick={() => fileInputRef.current?.click()}
            className={`flex-1 min-h-[300px] border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer transition-colors ${
              selectedImage ? 'border-nc-accent/50 bg-nc-panel' : 'border-zinc-700 hover:border-zinc-500 hover:bg-zinc-900'
            }`}
          >
            {selectedImage ? (
              <img src={selectedImage} alt="Source" className="max-h-[400px] w-auto object-contain p-2" />
            ) : (
              <div className="text-center p-6">
                <Upload className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
                <p className="text-zinc-400 font-mono">DROP INTEL MATERIAL</p>
                <p className="text-zinc-600 text-xs mt-2">PNG / JPEG supported</p>
              </div>
            )}
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileSelect} 
              className="hidden" 
              accept="image/*"
            />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="COMMAND: e.g., 'Enhance resolution', 'Remove targets'"
              className="flex-1 bg-zinc-900 border border-zinc-700 text-white p-4 font-mono text-sm rounded-sm focus:outline-none focus:border-nc-accent"
            />
            <button
              onClick={handleProcess}
              disabled={!selectedImage || !prompt || isProcessing}
              className={`px-6 flex items-center justify-center font-bold font-mono rounded-sm transition-all ${
                !selectedImage || !prompt || isProcessing 
                  ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed' 
                  : 'bg-nc-accent text-black hover:bg-green-400'
              }`}
            >
              {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Output Column */}
        <div className="flex flex-col gap-4">
          <div className="flex-1 min-h-[300px] bg-zinc-900/50 border border-zinc-800 rounded-lg flex flex-col items-center justify-center relative overflow-hidden">
             {resultImage ? (
               <img src={resultImage} alt="Result" className="max-h-[400px] w-auto object-contain p-2" />
             ) : (
               <div className="text-center p-6 opacity-30">
                 <ImageIcon className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
                 <p className="font-mono text-zinc-500">AWAITING SYNTHESIS...</p>
               </div>
             )}
             {isProcessing && (
               <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                 <div className="font-mono text-nc-accent animate-pulse">PROCESSING DATA_STREAM...</div>
               </div>
             )}
          </div>
          
          {/* Text Feedback Console */}
          <div className="h-32 bg-black border border-zinc-800 p-4 font-mono text-xs overflow-y-auto text-zinc-400">
            <span className="text-nc-accent">$</span> SYSTEM_LOG:
            {resultText && (
              <div className="mt-2 text-white">
                {`> ${resultText}`}
              </div>
            )}
             {!resultImage && !resultText && !isProcessing && (
              <div className="mt-2 text-zinc-600">Idle. Waiting for input vector.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};