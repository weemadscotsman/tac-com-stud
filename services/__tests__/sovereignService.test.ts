/**
 * Sovereign Identity Service Tests
 * Tests cryptographic identity generation and operations
 */

import {
  generateSovereignIdentity,
  signPayload,
  verifySignature,
  importPublicKey,
  verifyMessage,
  createAttestation,
  calculateTrustScore,
  isValidDid,
  clearIdentity,
  SovereignIdentity
} from '../sovereignService';

// Mock Web Crypto API
const mockCryptoKeyPair = {
  publicKey: { type: 'public' } as CryptoKey,
  privateKey: { type: 'private' } as CryptoKey
};

const mockExportedKey = new Uint8Array([1, 2, 3, 4, 5]);
const mockSignature = new Uint8Array([6, 7, 8, 9, 10]);
const mockHash = new Uint8Array(Array(32).fill(0).map((_, i) => i));

// Setup global mocks
Object.defineProperty(global, 'crypto', {
  value: {
    subtle: {
      generateKey: jest.fn().mockResolvedValue(mockCryptoKeyPair),
      exportKey: jest.fn().mockResolvedValue(mockExportedKey.buffer),
      digest: jest.fn().mockResolvedValue(mockHash.buffer),
      sign: jest.fn().mockResolvedValue(mockSignature.buffer),
      verify: jest.fn().mockResolvedValue(true),
      importKey: jest.fn().mockResolvedValue({ type: 'public' } as CryptoKey)
    },
    getRandomValues: jest.fn((arr: Uint8Array) => {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = Math.floor(Math.random() * 256);
      }
      return arr;
    }),
    randomUUID: jest.fn().mockReturnValue('test-uuid-123')
  }
});

// Mock securityAudit
jest.mock('../securityService', () => ({
  securityAudit: {
    log: jest.fn(),
    error: jest.fn()
  }
}));

describe('Sovereign Identity Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateSovereignIdentity', () => {
    it('should generate a sovereign identity with required fields', async () => {
      const identity = await generateSovereignIdentity('testuser');
      
      expect(identity).toHaveProperty('keyPair');
      expect(identity).toHaveProperty('did');
      expect(identity).toHaveProperty('username', 'testuser');
      expect(identity).toHaveProperty('publicKeyPem');
      expect(identity).toHaveProperty('createdAt');
      
      expect(identity.did).toMatch(/^did:nc:/);
      expect(identity.publicKeyPem).toContain('BEGIN PUBLIC KEY');
      expect(identity.publicKeyPem).toContain('END PUBLIC KEY');
    });

    it('should generate unique DIDs for different users', async () => {
      const identity1 = await generateSovereignIdentity('user1');
      const identity2 = await generateSovereignIdentity('user2');
      
      expect(identity1.did).not.toBe(identity2.did);
    });

    it('should throw error if crypto operations fail', async () => {
      (crypto.subtle.generateKey as jest.Mock).mockRejectedValueOnce(new Error('Crypto error'));
      
      await expect(generateSovereignIdentity('testuser')).rejects.toThrow('Failed to generate sovereign identity');
    });
  });

  describe('signPayload', () => {
    it('should sign payload and return base64 string', async () => {
      const signature = await signPayload(mockCryptoKeyPair.privateKey, 'test payload');
      
      expect(typeof signature).toBe('string');
      expect(signature.length).toBeGreaterThan(0);
      expect(crypto.subtle.sign).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'ECDSA', hash: { name: 'SHA-256' } }),
        mockCryptoKeyPair.privateKey,
        expect.any(Uint8Array)
      );
    });

    it('should throw error if signing fails', async () => {
      (crypto.subtle.sign as jest.Mock).mockRejectedValueOnce(new Error('Sign error'));
      
      await expect(signPayload(mockCryptoKeyPair.privateKey, 'test')).rejects.toThrow('Failed to sign payload');
    });
  });

  describe('verifySignature', () => {
    it('should verify valid signature', async () => {
      const isValid = await verifySignature(
        mockCryptoKeyPair.publicKey,
        btoa(String.fromCharCode(...mockSignature)),
        'test payload'
      );
      
      expect(isValid).toBe(true);
    });

    it('should return false for invalid signature', async () => {
      (crypto.subtle.verify as jest.Mock).mockResolvedValueOnce(false);
      
      const isValid = await verifySignature(
        mockCryptoKeyPair.publicKey,
        'invalid-signature',
        'test payload'
      );
      
      expect(isValid).toBe(false);
    });

    it('should return false on verification error', async () => {
      (crypto.subtle.verify as jest.Mock).mockRejectedValueOnce(new Error('Verify error'));
      
      const isValid = await verifySignature(
        mockCryptoKeyPair.publicKey,
        'signature',
        'payload'
      );
      
      expect(isValid).toBe(false);
    });
  });

  describe('importPublicKey', () => {
    it('should import valid PEM public key', async () => {
      const validPem = '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----';
      
      const key = await importPublicKey(validPem);
      
      expect(key).toBeDefined();
      expect(crypto.subtle.importKey).toHaveBeenCalled();
    });

    it('should throw error for invalid PEM format', async () => {
      const invalidPem = 'invalid-key-data';
      
      await expect(importPublicKey(invalidPem)).rejects.toThrow('Invalid Public Key Format');
    });

    it('should throw error for missing headers', async () => {
      const missingHeader = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA';
      
      await expect(importPublicKey(missingHeader)).rejects.toThrow('Invalid PEM format: missing headers');
    });
  });

  describe('verifyMessage', () => {
    it('should return false for message without signature', async () => {
      const message = {
        id: '1',
        userId: 'user1',
        content: 'test',
        timestamp: new Date(),
        type: 'text' as const
      };
      
      const isValid = await verifyMessage(message, 'pem-key');
      expect(isValid).toBe(false);
    });

    it('should verify message with valid signature', async () => {
      const message = {
        id: '1',
        userId: 'user1',
        content: 'test',
        timestamp: new Date(),
        type: 'text' as const,
        signature: btoa(String.fromCharCode(...mockSignature))
      };
      
      const isValid = await verifyMessage(message, '-----BEGIN PUBLIC KEY-----\nMIIB\n-----END PUBLIC KEY-----');
      expect(typeof isValid).toBe('boolean');
    });
  });

  describe('createAttestation', () => {
    it('should create attestation with all required fields', async () => {
      const identity: SovereignIdentity = {
        keyPair: mockCryptoKeyPair,
        did: 'did:nc:1234567890abcdef',
        username: 'testuser',
        publicKeyPem: '-----BEGIN PUBLIC KEY-----\nMIIB\n-----END PUBLIC KEY-----',
        createdAt: Date.now()
      };
      
      const attestation = await createAttestation(identity, 'did:nc:subject', 'trust_delta', 10);
      
      expect(attestation).toHaveProperty('id');
      expect(attestation).toHaveProperty('issuerDid', identity.did);
      expect(attestation).toHaveProperty('subjectDid', 'did:nc:subject');
      expect(attestation).toHaveProperty('type', 'trust_delta');
      expect(attestation).toHaveProperty('value', 10);
      expect(attestation).toHaveProperty('timestamp');
      expect(attestation).toHaveProperty('nonce');
      expect(attestation).toHaveProperty('signature');
    });

    it('should create unique attestations', async () => {
      const identity: SovereignIdentity = {
        keyPair: mockCryptoKeyPair,
        did: 'did:nc:1234567890abcdef',
        username: 'testuser',
        publicKeyPem: '-----BEGIN PUBLIC KEY-----\nMIIB\n-----END PUBLIC KEY-----',
        createdAt: Date.now()
      };
      
      const attestation1 = await createAttestation(identity, 'did:nc:subject', 'trust_genesis', 30);
      const attestation2 = await createAttestation(identity, 'did:nc:subject', 'trust_genesis', 30);
      
      expect(attestation1.id).not.toBe(attestation2.id);
      expect(attestation1.nonce).not.toBe(attestation2.nonce);
    });
  });

  describe('calculateTrustScore', () => {
    it('should return 0 for empty attestations', () => {
      expect(calculateTrustScore([])).toBe(0);
    });

    it('should calculate score from genesis attestation', () => {
      const attestations = [{
        id: '1',
        issuerDid: 'did:nc:issuer',
        subjectDid: 'did:nc:subject',
        type: 'trust_genesis' as const,
        value: 30,
        timestamp: Date.now(),
        nonce: 'nonce1',
        signature: 'sig1'
      }];
      
      expect(calculateTrustScore(attestations)).toBe(30);
    });

    it('should apply type weighting correctly', () => {
      const now = Date.now();
      const attestations = [
        {
          id: '1',
          issuerDid: 'did:nc:issuer',
          subjectDid: 'did:nc:subject',
          type: 'trust_genesis' as const,
          value: 30,
          timestamp: now,
          nonce: 'nonce1',
          signature: 'sig1'
        },
        {
          id: '2',
          issuerDid: 'did:nc:issuer',
          subjectDid: 'did:nc:subject',
          type: 'trust_delta' as const,
          value: 20,
          timestamp: now,
          nonce: 'nonce2',
          signature: 'sig2'
        }
      ];
      
      const score = calculateTrustScore(attestations);
      expect(score).toBeGreaterThan(30);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('should apply age decay to old attestations', () => {
      const oldTimestamp = Date.now() - (40 * 24 * 60 * 60 * 1000); // 40 days ago
      const attestations = [{
        id: '1',
        issuerDid: 'did:nc:issuer',
        subjectDid: 'did:nc:subject',
        type: 'trust_delta' as const,
        value: 50,
        timestamp: oldTimestamp,
        nonce: 'nonce1',
        signature: 'sig1'
      }];
      
      const score = calculateTrustScore(attestations);
      // Should be reduced due to age decay
      expect(score).toBeLessThan(50);
    });

    it('should clamp score to 0-100 range', () => {
      const attestations = [
        {
          id: '1',
          issuerDid: 'did:nc:issuer',
          subjectDid: 'did:nc:subject',
          type: 'trust_genesis' as const,
          value: 150,
          timestamp: Date.now(),
          nonce: 'nonce1',
          signature: 'sig1'
        }
      ];
      
      expect(calculateTrustScore(attestations)).toBe(100);
    });
  });

  describe('isValidDid', () => {
    it('should validate correct DID format', () => {
      expect(isValidDid('did:nc:1234567890abcdef')).toBe(true);
    });

    it('should reject invalid DID formats', () => {
      expect(isValidDid('')).toBe(false);
      expect(isValidDid('not-a-did')).toBe(false);
      expect(isValidDid('did:other:123')).toBe(false);
      expect(isValidDid('did:nc:short')).toBe(false);
      expect(isValidDid(null as any)).toBe(false);
      expect(isValidDid(123 as any)).toBe(false);
    });

    it('should validate DID length', () => {
      // did:nc: + 16 hex chars = 23 chars total
      expect(isValidDid('did:nc:1234567890abcdef')).toBe(true);
      expect(isValidDid('did:nc:1234567890abcde')).toBe(false); // Too short
      expect(isValidDid('did:nc:1234567890abcdef0')).toBe(false); // Too long
    });
  });

  describe('clearIdentity', () => {
    it('should handle null identity gracefully', () => {
      expect(() => clearIdentity(null)).not.toThrow();
    });

    it('should log identity clearance', () => {
      const identity: SovereignIdentity = {
        keyPair: mockCryptoKeyPair,
        did: 'did:nc:1234567890abcdef',
        username: 'testuser',
        publicKeyPem: 'pem',
        createdAt: Date.now()
      };
      
      const { securityAudit } = require('../securityService');
      clearIdentity(identity);
      
      expect(securityAudit.log).toHaveBeenCalledWith('IDENTITY_CLEARED', { did: identity.did });
    });
  });
});

// Run tests
console.log('Running Sovereign Identity Service Tests...');
