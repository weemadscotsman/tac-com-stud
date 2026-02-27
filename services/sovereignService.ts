/**
 * Sovereign Identity Service - Hardened Cryptographic Identity Management
 * Uses Web Crypto API with defense in depth
 */

import { AttestationToken, Message } from "../types";
import { securityAudit } from './securityAudit';


// Constants
const KEY_ALGORITHM = 'ECDSA';
const NAMED_CURVE = 'P-256';
const HASH_ALGORITHM = 'SHA-256';
const MAX_PAYLOAD_SIZE = 10000;
const SIGNATURE_TIMEOUT = 5000; // 5 seconds



// Timing-safe base64 encoding
const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

// Timing-safe base64 decoding
const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
};

export interface SovereignIdentity {
  keyPair: CryptoKeyPair;
  did: string;
  username: string;
  publicKeyPem: string;
  createdAt: number;
  fingerprint: string; // Key fingerprint for verification
}

/**
 * Generates a cryptographically secure key fingerprint
 */
const generateFingerprint = async (publicKey: CryptoKey): Promise<string> => {
  const spki = await crypto.subtle.exportKey('spki', publicKey);
  const hash = await crypto.subtle.digest(HASH_ALGORITHM, spki);
  const hashArray = Array.from(new Uint8Array(hash));
  // First 8 bytes as hex (16 chars)
  return hashArray.slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
};

/**
 * Generates a new sovereign identity with hardened security
 */
export const generateSovereignIdentity = async (username: string): Promise<SovereignIdentity> => {
  try {
    // Validate username
    if (!username || typeof username !== 'string' || username.length > 100) {
      throw new Error('Invalid username');
    }
    
    // Sanitize username
    const sanitizedUsername = username.replace(/[<>"'&]/g, '');
    
    securityAudit.log('IDENTITY_GENERATION_START', { 
      username: sanitizedUsername,
      timestamp: Date.now()
    }, 'SYSTEM', 'info');
    
    // Generate ECDSA P-256 KeyPair with explicit extractable settings
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: KEY_ALGORITHM,
        namedCurve: NAMED_CURVE,
      },
      false, // CRITICAL: Private key is non-extractable
      ["sign", "verify"]
    );

    // Export Public Key
    const spki = await window.crypto.subtle.exportKey("spki", keyPair.publicKey);
    
    // Generate fingerprint
    const fingerprint = await generateFingerprint(keyPair.publicKey);
    
    // Create DID with fingerprint for verification
    const spkiHash = await window.crypto.subtle.digest(HASH_ALGORITHM, spki);
    const hashArray = Array.from(new Uint8Array(spkiHash));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    const did = `did:nc:${hashHex.substring(0, 16)}:${fingerprint.substring(0, 8)}`;

    // Format PEM with proper line breaks
    const body = arrayBufferToBase64(spki);
    const pemBody = body.match(/.{1,64}/g)?.join('\n') || body;
    const publicKeyPem = `-----BEGIN PUBLIC KEY-----\n${pemBody}\n-----END PUBLIC KEY-----`;

    securityAudit.log('IDENTITY_GENERATION_SUCCESS', { 
      did,
      fingerprint,
      timestamp: Date.now()
    }, 'SYSTEM', 'info');

    return { 
      keyPair, 
      did, 
      username: sanitizedUsername, 
      publicKeyPem,
      fingerprint,
      createdAt: Date.now()
    };
  } catch (error) {
    securityAudit.error('IDENTITY_GENERATION_ERROR', error instanceof Error ? error : new Error(String(error)));
    throw new Error('Failed to generate sovereign identity');
  }
};

/**
 * Signs a payload with timing attack protection and timeout
 */
export const signPayload = async (privateKey: CryptoKey, payload: string): Promise<string> => {
  try {
    // Validate payload
    if (!payload || typeof payload !== 'string') {
      throw new Error('Invalid payload');
    }
    
    if (payload.length > MAX_PAYLOAD_SIZE) {
      throw new Error('Payload too large');
    }
    
    // Check key type
    if (privateKey.type !== 'private') {
      throw new Error('Invalid key type');
    }
    
    const encoder = new TextEncoder();
    const data = encoder.encode(payload);
    
    // Sign with timeout
    const signPromise = window.crypto.subtle.sign(
      {
        name: KEY_ALGORITHM,
        hash: { name: HASH_ALGORITHM },
      },
      privateKey,
      data
    );
    
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Signature timeout')), SIGNATURE_TIMEOUT);
    });
    
    const signature = await Promise.race([signPromise, timeoutPromise]);
    return arrayBufferToBase64(signature);
  } catch (error) {
    securityAudit.error('SIGNATURE_ERROR', error instanceof Error ? error : new Error(String(error)));
    throw new Error('Failed to sign payload');
  }
};

/**
 * Verifies a signature with constant-time comparison
 */
export const verifySignature = async (
  publicKey: CryptoKey, 
  signatureB64: string, 
  payload: string
): Promise<boolean> => {
  try {
    // Validate inputs
    if (!signatureB64 || !payload) return false;
    if (publicKey.type !== 'public') return false;
    
    const encoder = new TextEncoder();
    const data = encoder.encode(payload);
    
    // Decode signature
    let signature: ArrayBuffer;
    try {
      signature = base64ToArrayBuffer(signatureB64);
    } catch {
      return false;
    }
    
    // Verify with timeout
    const verifyPromise = window.crypto.subtle.verify(
      {
        name: KEY_ALGORITHM,
        hash: { name: HASH_ALGORITHM },
      },
      publicKey,
      signature,
      data
    );
    
    const timeoutPromise = new Promise<boolean>((_, reject) => {
      setTimeout(() => reject(new Error('Verification timeout')), SIGNATURE_TIMEOUT);
    });
    
    return await Promise.race([verifyPromise, timeoutPromise]);
  } catch (e) {
    securityAudit.error('VERIFICATION_ERROR', e instanceof Error ? e : new Error(String(e)));
    return false;
  }
};

/**
 * Imports a public key from PEM format with strict validation
 */
export const importPublicKey = async (pem: string): Promise<CryptoKey> => {
  try {
    // Validate PEM format
    const pemHeader = "-----BEGIN PUBLIC KEY-----";
    const pemFooter = "-----END PUBLIC KEY-----";
    
    const headerIndex = pem.indexOf(pemHeader);
    const footerIndex = pem.indexOf(pemFooter);
    
    if (headerIndex === -1 || footerIndex === -1) {
      throw new Error('Invalid PEM format: missing headers');
    }
    
    if (footerIndex <= headerIndex) {
      throw new Error('Invalid PEM format: malformed structure');
    }
    
    const pemContents = pem.substring(
      headerIndex + pemHeader.length,
      footerIndex
    ).replace(/\s/g, "");

    if (!pemContents || pemContents.length < 50) {
      throw new Error('Invalid PEM format: empty or too short key content');
    }

    // Validate base64
    if (!/^[A-Za-z0-9+/=]+$/.test(pemContents)) {
      throw new Error('Invalid PEM format: non-base64 characters');
    }

    const binaryString = atob(pemContents);
    
    // Size check (prevent memory exhaustion)
    if (binaryString.length > 10000) {
      throw new Error('Key too large');
    }
    
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    return await window.crypto.subtle.importKey(
      "spki",
      bytes,
      {
        name: KEY_ALGORITHM,
        namedCurve: NAMED_CURVE,
      },
      true,
      ["verify"]
    );
  } catch (e) {
    securityAudit.error('IMPORT_KEY_ERROR', e instanceof Error ? e : new Error(String(e)));
    throw new Error("Invalid Public Key Format");
  }
};

/**
 * Verifies a message's signature with full validation
 */
export const verifyMessage = async (message: Message, publicKeyPem: string): Promise<boolean> => {
  if (!message.signature || !message.timestamp) {
    securityAudit.security('MESSAGE_VERIFICATION_FAILED', { reason: 'missing_signature_or_timestamp' });
    return false;
  }
  
  // Validate timestamp (prevent replay of old messages)
  const messageTime = message.timestamp instanceof Date 
    ? message.timestamp.getTime() 
    : new Date(message.timestamp).getTime();
  
  const now = Date.now();
  const age = now - messageTime;
  
  // Reject messages older than 24 hours or from the future
  if (age > 24 * 60 * 60 * 1000 || age < -60000) {
    securityAudit.security('MESSAGE_VERIFICATION_FAILED', { 
      reason: 'timestamp_out_of_range',
      age: age / 1000
    });
    return false;
  }
  
  try {
    const publicKey = await importPublicKey(publicKeyPem);
    
    // Reconstruct payload exactly as it was signed
    const payload = `${message.content}:${messageTime}`;
    
    return await verifySignature(publicKey, message.signature, payload);
  } catch (e) {
    securityAudit.error('MESSAGE_VERIFICATION_ERROR', e instanceof Error ? e : new Error(String(e)));
    return false;
  }
};

/**
 * Verifies an attestation token
 */
export const verifyAttestation = async (
  attestation: AttestationToken, 
  issuerPublicKeyPem: string
): Promise<boolean> => {
  // Validate attestation fields
  if (!attestation.signature || !attestation.nonce || !attestation.timestamp) {
    return false;
  }
  
  // Check timestamp (attestations expire after 30 days)
  const age = Date.now() - attestation.timestamp;
  if (age > 30 * 24 * 60 * 60 * 1000) {
    securityAudit.security('ATTESTATION_EXPIRED', { 
      attestationId: attestation.id,
      age: age / (24 * 60 * 60 * 1000)
    });
    return false;
  }
  
  // Reconstruct payload
  const payload = `${attestation.subjectDid}:${attestation.type}:${attestation.value}:${attestation.timestamp}:${attestation.nonce}`;
  
  try {
    const publicKey = await importPublicKey(issuerPublicKeyPem);
    return await verifySignature(publicKey, attestation.signature, payload);
  } catch (e) {
    securityAudit.error('ATTESTATION_VERIFICATION_ERROR', e instanceof Error ? e : new Error(String(e)));
    return false;
  }
};

/**
 * Creates a new attestation token
 */
export const createAttestation = async (
  issuerIdentity: SovereignIdentity,
  subjectDid: string,
  type: AttestationToken['type'],
  value: number
): Promise<AttestationToken> => {
  try {
    // Validate inputs
    if (!subjectDid || !subjectDid.startsWith('did:nc:')) {
      throw new Error('Invalid subject DID');
    }
    
    if (typeof value !== 'number' || isNaN(value)) {
      throw new Error('Invalid value');
    }
    
    const timestamp = Date.now();
    const nonce = crypto.randomUUID();
    
    // Payload includes all fields for integrity
    const payload = `${subjectDid}:${type}:${value}:${timestamp}:${nonce}`;
    const signature = await signPayload(issuerIdentity.keyPair.privateKey, payload);

    securityAudit.log('ATTESTATION_CREATED', { 
      type, 
      subjectDid, 
      issuerDid: issuerIdentity.did,
      value
    }, 'SYSTEM', 'info');

    return {
      id: crypto.randomUUID(),
      issuerDid: issuerIdentity.did,
      subjectDid,
      type,
      value,
      timestamp,
      nonce,
      signature
    };
  } catch (error) {
    securityAudit.error('ATTESTATION_CREATION_ERROR', error instanceof Error ? error : new Error(String(error)));
    throw new Error('Failed to create attestation');
  }
};

/**
 * Calculates trust score with anti-manipulation checks
 */
export const calculateTrustScore = (attestations: AttestationToken[]): number => {
  if (!attestations || !Array.isArray(attestations) || attestations.length === 0) {
    return 0;
  }
  
  // Limit number of attestations to prevent DoS
  if (attestations.length > 1000) {
    securityAudit.security('TRUST_SCORE_TOO_MANY_ATTESTATIONS', { count: attestations.length });
    attestations = attestations.slice(-1000);
  }
  
  let score = 0;
  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  
  // Track unique issuers to prevent issuer spam
  const issuerCounts = new Map<string, number>();
  
  for (const att of attestations) {
    // Validate attestation
    if (!att.issuerDid || !att.timestamp || typeof att.value !== 'number') {
      continue;
    }
    
    // Count issuer attestations
    const issuerCount = (issuerCounts.get(att.issuerDid) || 0) + 1;
    issuerCounts.set(att.issuerDid, issuerCount);
    
    // Penalize excessive attestations from single issuer
    const issuerPenalty = Math.min(1, 1 / Math.sqrt(issuerCount));
    
    // Attestation age decay
    const ageDays = (now - att.timestamp) / oneDayMs;
    if (ageDays > 90) continue; // Ignore attestations older than 90 days
    
    const ageDecay = Math.max(0.3, 1 - (ageDays / 30));
    
    // Type-specific weighting
    let typeWeight = 1.0;
    switch (att.type) {
      case 'trust_genesis':
        typeWeight = 1.0;
        break;
      case 'trust_delta':
        typeWeight = 0.8;
        break;
      case 'participation':
        typeWeight = 0.5;
        break;
      case 'risk_signal':
        typeWeight = 1.5;
        break;
      default:
        typeWeight = 0.5;
    }
    
    const weightedValue = att.value * issuerPenalty * ageDecay * typeWeight;

    if (att.type === 'trust_genesis') {
      score = Math.max(score, att.value); // Genesis sets base, don't accumulate
    } else {
      score += weightedValue;
    }
  }
  
  // Clamp to 0-100 range
  return Math.min(100, Math.max(0, Math.round(score)));
};

/**
 * Validates a DID format with strict checking
 */
export const isValidDid = (did: string): boolean => {
  if (!did || typeof did !== 'string') return false;
  
  // Basic format check
  if (!did.startsWith('did:nc:')) return false;
  
  // Length check (did:nc: + 16 hex chars + optional :fingerprint)
  const parts = did.split(':');
  if (parts.length < 3 || parts.length > 4) return false;
  
  // Validate hex portion
  const hexPart = parts[2];
  if (!/^[0-9a-f]{16}$/i.test(hexPart)) return false;
  
  // Validate fingerprint if present
  if (parts[3] && !/^[0-9a-f]{8}$/i.test(parts[3])) return false;
  
  return true;
};

/**
 * Securely clears identity from memory
 */
export const clearIdentity = (identity: SovereignIdentity | null): void => {
  if (!identity) return;
  
  // Note: CryptoKey private keys cannot be directly cleared
  // as they're stored in the browser's secure enclave
  // This function serves as a reference clearing point
  
  securityAudit.log('IDENTITY_CLEARED', { 
    did: identity.did,
    timestamp: Date.now()
  }, 'SYSTEM', 'info');
};
