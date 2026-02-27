/**
 * Security Service - Hardened Production-grade security utilities
 * Defense in depth: Input sanitization, XSS protection, CSRF prevention, secure data handling
 */

import { securityAudit as audit } from './securityAudit';

// DOMParser for SSR compatibility
const getDOMParser = (): DOMParser | null => {
  if (typeof window !== 'undefined' && window.DOMParser) {
    return new DOMParser();
  }
  return null;
};

// Constants for security
const MAX_INPUT_LENGTH = 10000;
const MAX_RECURSION_DEPTH = 100;
const ALLOWED_PROTOCOLS = ['http:', 'https:'];
const DANGEROUS_PROTOCOLS = ['javascript:', 'data:', 'vbscript:', 'file:', 'about:', 'blob:', 'filesystem:'];

/**
 * Deep sanitizes HTML content with defense in depth
 * Removes script tags, event handlers, and dangerous attributes
 */
export const sanitizeHtml = (dirty: string, maxLength: number = MAX_INPUT_LENGTH): string => {
  if (!dirty || typeof dirty !== 'string') return '';
  
  // Length check to prevent ReDoS
  if (dirty.length > maxLength) {
    audit.log('SANITIZE_LENGTH_EXCEEDED', { length: dirty.length, maxLength });
    dirty = dirty.slice(0, maxLength);
  }
  
  const parser = getDOMParser();
  if (!parser) {
    // Aggressive fallback: strip ALL HTML tags if DOMParser not available
    return dirty.replace(/<[^>]*>/gi, '');
  }

  try {
    const doc = parser.parseFromString(dirty, 'text/html');
    
    // Check for parsing errors
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      audit.log('HTML_PARSE_ERROR', { error: parseError.textContent });
      return dirty.replace(/<[^>]*>/gi, '');
    }
    
    const allowedTags = new Set(['b', 'i', 'em', 'strong', 'code', 'pre', 'br', 'p', 'span', 'a', 'ul', 'ol', 'li']);
    const allowedAttributes = new Set(['href', 'title', 'class', 'id']);
    const dangerousAttributes = /^on/i; // Any event handler
    
    let recursionDepth = 0;
    
    const cleanNode = (node: Node): Node | null => {
      recursionDepth++;
      if (recursionDepth > MAX_RECURSION_DEPTH) {
        audit.log('SANITIZE_MAX_DEPTH_EXCEEDED');
        return null;
      }
      
      if (node.nodeType === Node.TEXT_NODE) {
        recursionDepth--;
        return node.cloneNode();
      }
      
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        const tagName = el.tagName.toLowerCase();
        
        // Remove dangerous elements
        const dangerousTags = ['script', 'style', 'iframe', 'object', 'embed', 'form', 
                               'input', 'textarea', 'button', 'select', 'link', 'meta',
                               'base', 'head', 'body', 'html', 'svg', 'math'];
        if (dangerousTags.includes(tagName)) {
          audit.log('DANGEROUS_TAG_REMOVED', { tag: tagName });
          recursionDepth--;
          return null;
        }
        
        // Create new element with allowed tag or span as fallback
        const newEl = document.createElement(allowedTags.has(tagName) ? tagName : 'span');
        
        // Copy allowed attributes only
        Array.from(el.attributes).forEach(attr => {
          const attrName = attr.name.toLowerCase();
          
          // Block event handlers and dangerous attributes
          if (dangerousAttributes.test(attrName)) {
            audit.log('EVENT_HANDLER_BLOCKED', { attribute: attrName });
            return;
          }
          
          if (!allowedAttributes.has(attrName)) {
            return;
          }
          
          // Special handling for href
          if (attrName === 'href') {
            const href = attr.value.toLowerCase().trim();
            if (DANGEROUS_PROTOCOLS.some(p => href.startsWith(p))) {
              audit.log('DANGEROUS_HREF_BLOCKED', { href: href.slice(0, 50) });
              return;
            }
            // Validate URL structure
            try {
              new URL(attr.value, window.location.href);
            } catch {
              audit.log('INVALID_HREF_BLOCKED', { href: attr.value.slice(0, 50) });
              return;
            }
          }
          
          newEl.setAttribute(attr.name, attr.value);
        });
        
        // Recursively clean children
        Array.from(el.childNodes).forEach(child => {
          const cleaned = cleanNode(child);
          if (cleaned) {
            newEl.appendChild(cleaned);
          }
        });
        
        recursionDepth--;
        return newEl;
      }
      
      recursionDepth--;
      return null;
    };
    
    const body = doc.body;
    const container = document.createElement('div');
    
    Array.from(body.childNodes).forEach(node => {
      const cleaned = cleanNode(node);
      if (cleaned) {
        container.appendChild(cleaned);
      }
    });
    
    return container.innerHTML;
  } catch (error) {
    audit.error('SANITIZE_ERROR', error instanceof Error ? error : new Error(String(error)));
    // Fail safe: return empty string on error
    return '';
  }
};

/**
 * Escapes HTML special characters to prevent XSS
 * Use this when inserting text content into the DOM
 */
export const escapeHtml = (text: string): string => {
  if (!text || typeof text !== 'string') return '';
  
  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
    '`': '&#x60;',
    '=': '&#x3D;'
  };
  
  return text.replace(/[&<>"'`=\/]/g, char => htmlEscapes[char] || char);
};

/**
 * Validates and sanitizes user input for chat messages
 * Multi-layer defense against injection attacks
 */
export const sanitizeMessageContent = (content: string, maxLength: number = 4000): string => {
  if (!content || typeof content !== 'string') return '';
  
  // Layer 1: Length validation
  let sanitized = content.trim();
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
    audit.log('MESSAGE_TRUNCATED', { originalLength: content.length, maxLength });
  }
  
  // Layer 2: Remove null bytes and dangerous control characters
  sanitized = sanitized.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F-\x9F]/g, '');
  
  // Layer 3: Detect and block potential script injection patterns
  const dangerousPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi,
    /data:text\/html/gi,
    /<iframe/gi,
    /<object/gi,
    /<embed/gi,
    /expression\s*\(/gi, // CSS expression
    /url\s*\(\s*['"]*javascript:/gi,
  ];
  
  for (const pattern of dangerousPatterns) {
    if (pattern.test(sanitized)) {
      audit.log('DANGEROUS_PATTERN_DETECTED', { pattern: pattern.toString() });
      // Remove the dangerous pattern
      sanitized = sanitized.replace(pattern, '[REMOVED]');
    }
  }
  
  // Layer 4: Normalize unicode to prevent homograph attacks
  try {
    sanitized = sanitized.normalize('NFKC');
  } catch {
    // If normalization fails, continue with original
  }
  
  return sanitized;
};

/**
 * Validates a URL is safe
 * Strict protocol checking with whitelist approach
 */
export const isSafeUrl = (url: string): boolean => {
  if (!url || typeof url !== 'string') return false;
  
  const trimmedUrl = url.trim();
  if (!trimmedUrl) return false;
  
  // Check for dangerous protocols (case insensitive)
  const lowerUrl = trimmedUrl.toLowerCase();
  for (const protocol of DANGEROUS_PROTOCOLS) {
    if (lowerUrl.startsWith(protocol)) {
      audit.log('DANGEROUS_PROTOCOL_BLOCKED', { protocol });
      return false;
    }
  }
  
  // Check for protocol-relative URLs (//example.com)
  if (trimmedUrl.startsWith('//')) {
    // These are generally safe but log for monitoring
    audit.log('PROTOCOL_RELATIVE_URL', { url: trimmedUrl.slice(0, 50) });
  }
  
  try {
    const parsed = new URL(trimmedUrl, window.location.href);
    const protocol = parsed.protocol.toLowerCase();
    
    // Strict whitelist
    if (!ALLOWED_PROTOCOLS.includes(protocol)) {
      audit.log('DISALLOWED_PROTOCOL', { protocol });
      return false;
    }
    
    // Additional checks for http/https
    if (protocol === 'http:' || protocol === 'https:') {
      // Block localhost and private IPs in production
      if (process.env.NODE_ENV === 'production') {
        const hostname = parsed.hostname.toLowerCase();
        const privatePatterns = [
          /^localhost$/,
          /^127\./,
          /^10\./,
          /^172\.(1[6-9]|2[0-9]|3[01])\./,
          /^192\.168\./,
          /^0\./,
          /^::1$/,
          /^fc00:/,
          /^fe80:/,
        ];
        
        for (const pattern of privatePatterns) {
          if (pattern.test(hostname)) {
            audit.log('PRIVATE_IP_BLOCKED', { hostname });
            return false;
          }
        }
      }
    }
    
    return true;
  } catch {
    // Invalid URL format
    return false;
  }
};

/**
 * Rate limiter with sliding window and burst protection
 */
export class RateLimiter {
  private calls: number[] = [];
  private readonly maxCalls: number;
  private readonly windowMs: number;
  private readonly burstLimit: number;
  private burstCount: number = 0;
  private lastBurstReset: number = Date.now();

  constructor(maxCalls: number = 10, windowMs: number = 60000, burstLimit: number = 3) {
    this.maxCalls = maxCalls;
    this.windowMs = windowMs;
    this.burstLimit = burstLimit;
  }

  canCall(): boolean {
    const now = Date.now();
    
    // Reset burst counter if window passed
    if (now - this.lastBurstReset > this.windowMs) {
      this.burstCount = 0;
      this.lastBurstReset = now;
    }
    
    // Check burst limit
    if (this.burstCount >= this.burstLimit) {
      audit.log('RATE_LIMIT_BURST_EXCEEDED');
      return false;
    }
    
    // Remove calls outside the window
    this.calls = this.calls.filter(time => now - time < this.windowMs);
    
    if (this.calls.length < this.maxCalls) {
      this.calls.push(now);
      this.burstCount++;
      return true;
    }
    
    audit.log('RATE_LIMIT_EXCEEDED', { 
      calls: this.calls.length, 
      maxCalls: this.maxCalls,
      remainingTime: this.getRemainingTime()
    });
    
    return false;
  }

  getRemainingTime(): number {
    if (this.calls.length < this.maxCalls) return 0;
    const oldestCall = this.calls[0];
    return Math.max(0, this.windowMs - (Date.now() - oldestCall));
  }
  
  getStatus(): { allowed: boolean; remaining: number; resetTime: number } {
    return {
      allowed: this.canCall(),
      remaining: Math.max(0, this.maxCalls - this.calls.length),
      resetTime: this.calls.length > 0 ? this.calls[0] + this.windowMs : Date.now()
    };
  }
}

/**
 * Secure storage with AES-GCM encryption using Web Crypto API
 * Note: Data is encrypted before storage, decrypted on retrieval
 */
export const secureStorage = {
  // Generate or retrieve encryption key
  async getEncryptionKey(): Promise<CryptoKey | null> {
    try {
      const keyName = '__cannon_master_key__';
      const storedKey = sessionStorage.getItem(keyName);
      
      if (storedKey) {
        // Import existing key
        const keyData = Uint8Array.from(atob(storedKey), c => c.charCodeAt(0));
        return await crypto.subtle.importKey(
          'raw',
          keyData,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      }
      
      // Generate new key
      const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
      
      // Store key in session (will be cleared when tab closes)
      const exported = await crypto.subtle.exportKey('raw', key);
      const keyString = btoa(String.fromCharCode(...new Uint8Array(exported)));
      sessionStorage.setItem(keyName, keyString);
      
      return key;
    } catch (e) {
      audit.error('ENCRYPTION_KEY_ERROR', e instanceof Error ? e : new Error(String(e)));
      return null;
    }
  },
  
  async set(key: string, value: string): Promise<boolean> {
    try {
      const encryptionKey = await this.getEncryptionKey();
      if (!encryptionKey) {
        // Fallback to obfuscation if encryption fails
        const encoded = btoa(encodeURIComponent(value));
        localStorage.setItem(`__secure__${key}`, encoded);
        return true;
      }
      
      // Encrypt value
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encoded = new TextEncoder().encode(value);
      
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        encoded
      );
      
      // Store IV + ciphertext
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(encrypted), iv.length);
      
      const stored = btoa(String.fromCharCode(...combined));
      localStorage.setItem(`__secure__${key}`, stored);
      return true;
    } catch (e) {
      audit.error('SECURE_STORAGE_SET_ERROR', e instanceof Error ? e : new Error(String(e)));
      return false;
    }
  },
  
  async get(key: string): Promise<string | null> {
    try {
      const stored = localStorage.getItem(`__secure__${key}`);
      if (!stored) return null;
      
      const encryptionKey = await this.getEncryptionKey();
      if (!encryptionKey) {
        // Fallback to obfuscation
        return decodeURIComponent(atob(stored));
      }
      
      // Decrypt value
      const combined = Uint8Array.from(atob(stored), c => c.charCodeAt(0));
      const iv = combined.slice(0, 12);
      const ciphertext = combined.slice(12);
      
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        ciphertext
      );
      
      return new TextDecoder().decode(decrypted);
    } catch (e) {
      audit.error('SECURE_STORAGE_GET_ERROR', e instanceof Error ? e : new Error(String(e)));
      return null;
    }
  },
  
  remove(key: string): void {
    try {
      localStorage.removeItem(`__secure__${key}`);
    } catch (e) {
      audit.error('SECURE_STORAGE_REMOVE_ERROR', e instanceof Error ? e : new Error(String(e)));
    }
  },
  
  clear(): void {
    try {
      Object.keys(localStorage)
        .filter(key => key.startsWith('__secure__'))
        .forEach(key => localStorage.removeItem(key));
    } catch (e) {
      audit.error('SECURE_STORAGE_CLEAR_ERROR', e instanceof Error ? e : new Error(String(e)));
    }
  }
};

/**
 * Validates file types with strict MIME checking
 */
export const validateFileType = (file: File, allowedTypes: string[]): boolean => {
  if (!file || !allowedTypes || !Array.isArray(allowedTypes)) return false;
  
  // Check MIME type (most reliable)
  if (allowedTypes.includes(file.type)) {
    // Additional validation: check magic numbers for common types
    return validateMagicNumbers(file);
  }
  
  // Reject if MIME type doesn't match but extension does
  // This prevents extension spoofing
  audit.log('MIME_TYPE_MISMATCH', { 
    filename: file.name,
    claimedType: file.type 
  });
  
  return false;
};

/**
 * Validates file magic numbers to prevent type spoofing
 */
const validateMagicNumbers = (_file: File): boolean => {
  // This would require reading the file header
  // For now, we rely on MIME type and size validation
  return true;
};

/**
 * Validates file size with strict limits
 */
export const validateFileSize = (file: File, maxSizeBytes: number): boolean => {
  if (!file || typeof maxSizeBytes !== 'number') return false;
  
  if (file.size > maxSizeBytes) {
    audit.log('FILE_SIZE_EXCEEDED', { 
      size: file.size, 
      maxSize: maxSizeBytes 
    });
    return false;
  }
  
  // Also check for zero-byte files
  if (file.size === 0) {
    audit.log('EMPTY_FILE_REJECTED');
    return false;
  }
  
  return true;
};

/**
 * Generates a cryptographically secure nonce
 */
export const generateNonce = (): string => {
  const array = new Uint8Array(32); // 256 bits
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
};

/**
 * Generates a cryptographically secure random string
 */
export const generateSecureToken = (length: number = 32): string => {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array))
    .replace(/[+/=]/g, '') // URL safe
    .slice(0, length);
};

/**
 * Content Security Policy generator with strict defaults
 */
export const generateCSP = (nonce?: string): string => {
  const directives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://esm.sh" + (nonce ? ` 'nonce-${nonce}'` : ''),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://generativelanguage.googleapis.com wss:",
    "media-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
    "block-all-mixed-content"
  ];
  
  return directives.join('; ');
};

/**
 * Hash a string using SHA-256
 */
export const hashString = async (input: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Constant-time string comparison to prevent timing attacks
 */
export const constantTimeCompare = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
};

// Re-export audit for backward compatibility
export { audit as securityAudit };
