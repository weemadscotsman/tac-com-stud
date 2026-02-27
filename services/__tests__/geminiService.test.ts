/**
 * Gemini AI Service Tests
 * Tests AI integration with rate limiting and error handling
 */

import {
  searchWithGemini,
  editImageWithGemini,
  summarizeConversation,
  analyzeConversationRisk,
  base64ToUint8Array,
  arrayBufferToBase64,
  decodeAudioData,
  createPcmBlob,
  getGeminiClient
} from '../geminiService';
import { GoogleGenAI } from '@google/genai';
import { Message } from '../../types';

// Mock GoogleGenAI
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateContent: jest.fn().mockResolvedValue({
        text: 'Test response',
        candidates: [{
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: 'https://example.com', title: 'Example' } }
            ]
          }
        }]
      })
    },
    live: {
      connect: jest.fn().mockResolvedValue({
        sendRealtimeInput: jest.fn()
      })
    }
  })),
  Type: {
    OBJECT: 'object',
    NUMBER: 'number',
    STRING: 'string',
    ARRAY: 'array'
  },
  Modality: {
    AUDIO: 'audio'
  }
}));

// Mock configService
jest.mock('../configService', () => ({
  config: {
    geminiApiKey: 'test-api-key',
    security: {
      maxFileSize: 10 * 1024 * 1024,
      allowedFileTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
    }
  },
  requireFeature: jest.fn()
}));

// Mock securityService
jest.mock('../securityService', () => ({
  RateLimiter: jest.fn().mockImplementation(() => ({
    canCall: jest.fn().mockReturnValue(true),
    getRemainingTime: jest.fn().mockReturnValue(0)
  })),
  sanitizeMessageContent: jest.fn((content: string) => content.trim()),
  securityAudit: {
    log: jest.fn(),
    error: jest.fn()
  }
}));

describe('Gemini Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('searchWithGemini', () => {
    it('should search and return results with sources', async () => {
      const result = await searchWithGemini('test query');
      
      expect(result).toHaveProperty('text');
      expect(result).toHaveProperty('sources');
      expect(Array.isArray(result.sources)).toBe(true);
    });

    it('should throw error if API key not configured', async () => {
      const { config } = require('../configService');
      config.geminiApiKey = '';
      
      await expect(searchWithGemini('query')).rejects.toThrow('GEMINI_API_KEY not configured');
    });

    it('should throw error for empty query after sanitization', async () => {
      const { sanitizeMessageContent } = require('../securityService');
      sanitizeMessageContent.mockReturnValueOnce('');
      
      await expect(searchWithGemini('   ')).rejects.toThrow('Invalid query');
    });

    it('should handle rate limiting', async () => {
      const { RateLimiter } = require('../securityService');
      RateLimiter.mockImplementationOnce(() => ({
        canCall: jest.fn().mockReturnValue(false),
        getRemainingTime: jest.fn().mockReturnValue(5000)
      }));
      
      await expect(searchWithGemini('query')).rejects.toContain('Rate limit exceeded');
    });
  });

  describe('editImageWithGemini', () => {
    const validBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    
    it('should process image and return result', async () => {
      const { GoogleGenAI } = require('@google/genai');
      GoogleGenAI.mockImplementationOnce(() => ({
        models: {
          generateContent: jest.fn().mockResolvedValue({
            candidates: [{
              content: {
                parts: [
                  { inlineData: { data: validBase64 } },
                  { text: 'Image processed' }
                ]
              }
            }]
          })
        }
      }));
      
      const result = await editImageWithGemini(validBase64, 'image/png', 'enhance');
      
      expect(result).toHaveProperty('generatedImageUri');
      expect(result).toHaveProperty('textResponse');
    });

    it('should validate file size', async () => {
      const largeBase64 = 'A'.repeat(20 * 1024 * 1024); // ~15MB when decoded
      
      await expect(editImageWithGemini(largeBase64, 'image/png', 'prompt'))
        .rejects.toThrow('Image too large');
    });

    it('should validate mime type', async () => {
      await expect(editImageWithGemini(validBase64, 'application/exe', 'prompt'))
        .rejects.toThrow('Invalid file type');
    });

    it('should sanitize prompt', async () => {
      const { sanitizeMessageContent } = require('../securityService');
      sanitizeMessageContent.mockReturnValueOnce('');
      
      await expect(editImageWithGemini(validBase64, 'image/png', '   '))
        .rejects.toThrow('Invalid prompt');
    });
  });

  describe('summarizeConversation', () => {
    it('should summarize messages', async () => {
      const messages: Message[] = [
        {
          id: '1',
          userId: 'user1',
          content: 'Hello there',
          timestamp: new Date(),
          type: 'text'
        },
        {
          id: '2',
          userId: 'user2',
          content: 'How are you?',
          timestamp: new Date(),
          type: 'text'
        }
      ];
      
      const result = await summarizeConversation(messages);
      
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should return default message for empty transcript', async () => {
      const result = await summarizeConversation([]);
      
      expect(result).toBe('No traffic to summarize.');
    });

    it('should filter non-text messages', async () => {
      const messages: Message[] = [
        {
          id: '1',
          userId: 'system',
          content: 'System message',
          timestamp: new Date(),
          type: 'system'
        },
        {
          id: '2',
          userId: 'user1',
          content: 'User message',
          timestamp: new Date(),
          type: 'text'
        }
      ];
      
      await summarizeConversation(messages);
      
      const { GoogleGenAI } = require('@google/genai');
      const mockInstance = GoogleGenAI.mock.results[0].value;
      expect(mockInstance.models.generateContent).toHaveBeenCalled();
    });
  });

  describe('analyzeConversationRisk', () => {
    it('should analyze and return risk report', async () => {
      const { GoogleGenAI } = require('@google/genai');
      GoogleGenAI.mockImplementationOnce(() => ({
        models: {
          generateContent: jest.fn().mockResolvedValue({
            text: JSON.stringify({
              yss: 0.2,
              ms: 0.1,
              is: 0.0,
              es: 0.0,
              pis: 0.1,
              summary: 'Low risk conversation',
              signals: [],
              recommendedAction: 'none'
            })
          })
        }
      }));
      
      const messages: Message[] = [
        {
          id: '1',
          userId: 'user1',
          content: 'Hello',
          timestamp: new Date(),
          type: 'text'
        }
      ];
      
      const report = await analyzeConversationRisk(messages, 'room1');
      
      expect(report).toHaveProperty('id');
      expect(report).toHaveProperty('riskScore');
      expect(report).toHaveProperty('riskLevel');
      expect(report).toHaveProperty('scoreBreakdown');
      expect(report).toHaveProperty('signals');
      expect(report).toHaveProperty('summary');
      expect(report).toHaveProperty('recommendedAction');
      expect(report).toHaveProperty('status');
    });

    it('should calculate risk level based on score', async () => {
      const testCases = [
        { yss: 0.9, ms: 0.9, is: 0.9, es: 0.9, pis: 0.9, expected: 'critical' },
        { yss: 0.5, ms: 0.5, is: 0.5, es: 0.5, pis: 0.5, expected: 'high' },
        { yss: 0.3, ms: 0.3, is: 0.3, es: 0.3, pis: 0.3, expected: 'medium' },
        { yss: 0.1, ms: 0.1, is: 0.1, es: 0.1, pis: 0.1, expected: 'low' }
      ];
      
      for (const testCase of testCases) {
        const { GoogleGenAI } = require('@google/genai');
        GoogleGenAI.mockImplementationOnce(() => ({
          models: {
            generateContent: jest.fn().mockResolvedValue({
              text: JSON.stringify({
                ...testCase,
                summary: 'Test',
                signals: [],
                recommendedAction: 'none'
              })
            })
          }
        }));
        
        const messages: Message[] = [{
          id: '1',
          userId: 'user1',
          content: 'Test',
          timestamp: new Date(),
          type: 'text'
        }];
        
        const report = await analyzeConversationRisk(messages, 'room1');
        expect(report.riskLevel).toBe(testCase.expected);
      }
    });

    it('should return safe fallback on error', async () => {
      const { GoogleGenAI } = require('@google/genai');
      GoogleGenAI.mockImplementationOnce(() => ({
        models: {
          generateContent: jest.fn().mockRejectedValue(new Error('API Error'))
        }
      }));
      
      const messages: Message[] = [{
        id: '1',
        userId: 'user1',
        content: 'Test',
        timestamp: new Date(),
        type: 'text'
      }];
      
      const report = await analyzeConversationRisk(messages, 'room1');
      
      expect(report.riskScore).toBe(0);
      expect(report.riskLevel).toBe('low');
      expect(report.status).toBe('resolved');
    });
  });

  describe('base64ToUint8Array', () => {
    it('should convert base64 to Uint8Array', () => {
      const base64 = 'SGVsbG8gV29ybGQ='; // "Hello World"
      const result = base64ToUint8Array(base64);
      
      expect(result).toBeInstanceOf(Uint8Array);
      expect(result.length).toBe(11);
      
      // Verify content
      const decoded = new TextDecoder().decode(result);
      expect(decoded).toBe('Hello World');
    });

    it('should handle empty string', () => {
      const result = base64ToUint8Array('');
      expect(result).toBeInstanceOf(Uint8Array);
      expect(result.length).toBe(0);
    });
  });

  describe('arrayBufferToBase64', () => {
    it('should convert ArrayBuffer to base64', () => {
      const text = 'Hello World';
      const encoder = new TextEncoder();
      const buffer = encoder.encode(text).buffer;
      
      const result = arrayBufferToBase64(buffer);
      
      expect(typeof result).toBe('string');
      expect(result).toBe('SGVsbG8gV29ybGQ=');
    });

    it('should handle empty buffer', () => {
      const result = arrayBufferToBase64(new ArrayBuffer(0));
      expect(result).toBe('');
    });
  });

  describe('decodeAudioData', () => {
    it('should decode PCM data to AudioBuffer', async () => {
      // Create mock AudioContext
      const mockAudioBuffer = {
        getChannelData: jest.fn().mockReturnValue(new Float32Array(100))
      };
      const mockAudioContext = {
        createBuffer: jest.fn().mockReturnValue(mockAudioBuffer),
        currentTime: 0,
        destination: {}
      } as unknown as AudioContext;
      
      // Create Int16 PCM data
      const pcmData = new Int16Array([0, 16384, -16384, 32767, -32768]);
      const uint8Data = new Uint8Array(pcmData.buffer);
      
      const result = await decodeAudioData(uint8Data, mockAudioContext, 24000, 1);
      
      expect(mockAudioContext.createBuffer).toHaveBeenCalledWith(1, 5, 24000);
      expect(result).toBe(mockAudioBuffer);
    });
  });

  describe('createPcmBlob', () => {
    it('should convert Float32Array to PCM blob', () => {
      const floatData = new Float32Array([0, 0.5, -0.5, 1, -1]);
      
      const result = createPcmBlob(floatData);
      
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('mimeType', 'audio/pcm;rate=16000');
      expect(typeof result.data).toBe('string');
    });

    it('should clamp values to prevent overflow', () => {
      const floatData = new Float32Array([2, -2, 1.5, -1.5]); // Values outside [-1, 1]
      
      const result = createPcmBlob(floatData);
      
      // Should not throw and should return valid base64
      expect(typeof result.data).toBe('string');
      expect(result.data.length).toBeGreaterThan(0);
    });
  });

  describe('getGeminiClient', () => {
    it('should return GoogleGenAI instance', () => {
      const client = getGeminiClient();
      
      expect(client).toBeDefined();
      expect(GoogleGenAI).toHaveBeenCalledWith({ apiKey: 'test-api-key' });
    });

    it('should throw if feature disabled', () => {
      const { requireFeature } = require('../configService');
      requireFeature.mockImplementationOnce(() => {
        throw new Error('Feature disabled');
      });
      
      expect(() => getGeminiClient()).toThrow('Feature disabled');
    });
  });
});

// Run tests
console.log('Running Gemini Service Tests...');
