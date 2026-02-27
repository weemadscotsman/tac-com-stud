/**
 * Security Service Tests
 */

import {
  sanitizeHtml,
  escapeHtml,
  sanitizeMessageContent,
  isSafeUrl,
  RateLimiter,
  validateFileType,
  validateFileSize,
  generateNonce,
  secureStorage
} from '../securityService';

// Mock DOMParser for Node environment
class MockDOMParser {
  parseFromString(html: string, type: string): Document {
    const div = document.createElement('div');
    div.innerHTML = html;
    return {
      body: div
    } as unknown as Document;
  }
}

// Mock document for Node environment
(global as any).document = {
  createElement: (tag: string) => ({
    innerHTML: '',
    textContent: '',
    appendChild: function(child: any) { this.innerHTML += child.textContent || ''; },
    getElementsByTagName: () => [],
    childNodes: []
  }),
  createTextNode: (text: string) => ({ textContent: text })
};

(global as any).DOMParser = MockDOMParser;
(global as any).Node = {
  TEXT_NODE: 3,
  ELEMENT_NODE: 1
};

// Mock localStorage
const localStorageMock: Record<string, string> = {};
(global as any).localStorage = {
  getItem: (key: string) => localStorageMock[key] || null,
  setItem: (key: string, value: string) => { localStorageMock[key] = value; },
  removeItem: (key: string) => { delete localStorageMock[key]; },
  clear: () => { Object.keys(localStorageMock).forEach(k => delete localStorageMock[k]); }
};

// Mock crypto
let cryptoCounter = 0;
(global as any).crypto = {
  getRandomValues: (arr: Uint8Array) => {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = (cryptoCounter++) % 256;
    }
    return arr;
  },
  randomUUID: () => `test-uuid-${cryptoCounter++}`
};

// Mock window
(global as any).window = {
  location: { href: 'https://example.com' }
};

// Mock process
(global as any).process = {
  env: { NODE_ENV: 'test' }
};

describe('Security Service', () => {
  describe('escapeHtml', () => {
    it('should escape HTML special characters', () => {
      const input = '<script>alert("XSS")</script>';
      const result = escapeHtml(input);
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;');
    });

    it('should handle empty strings', () => {
      expect(escapeHtml('')).toBe('');
    });

    it('should handle non-string inputs', () => {
      expect(escapeHtml(null as any)).toBe('');
      expect(escapeHtml(undefined as any)).toBe('');
    });
  });

  describe('sanitizeMessageContent', () => {
    it('should trim and limit length', () => {
      const longString = 'a'.repeat(5000);
      const result = sanitizeMessageContent(longString);
      expect(result.length).toBeLessThanOrEqual(4000);
    });

    it('should remove control characters', () => {
      const input = 'Hello\x00World\x01';
      const result = sanitizeMessageContent(input);
      expect(result).not.toContain('\x00');
      expect(result).not.toContain('\x01');
    });

    it('should preserve newlines and tabs', () => {
      const input = 'Line1\nLine2\tTabbed';
      const result = sanitizeMessageContent(input);
      expect(result).toContain('\n');
      expect(result).toContain('\t');
    });

    it('should trim whitespace', () => {
      expect(sanitizeMessageContent('  hello  ')).toBe('hello');
    });
  });

  describe('isSafeUrl', () => {
    it('should allow http/https URLs', () => {
      expect(isSafeUrl('https://example.com')).toBe(true);
      expect(isSafeUrl('http://example.com')).toBe(true);
    });

    it('should block javascript: URLs', () => {
      expect(isSafeUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeUrl('JAVASCRIPT:alert(1)')).toBe(false);
    });

    it('should block data: URLs', () => {
      expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    });

    it('should block vbscript: URLs', () => {
      expect(isSafeUrl('vbscript:msgbox(1)')).toBe(false);
    });

    it('should handle invalid URLs gracefully', () => {
      expect(isSafeUrl('not a url')).toBe(true); // Relative URLs are allowed
    });

    it('should handle empty/null inputs', () => {
      expect(isSafeUrl('')).toBe(false);
      expect(isSafeUrl(null as any)).toBe(false);
    });
  });

  describe('RateLimiter', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should allow calls under the limit', () => {
      const limiter = new RateLimiter(3, 60000);
      expect(limiter.canCall()).toBe(true);
      expect(limiter.canCall()).toBe(true);
      expect(limiter.canCall()).toBe(true);
    });

    it('should block calls over the limit', () => {
      const limiter = new RateLimiter(2, 60000);
      limiter.canCall();
      limiter.canCall();
      expect(limiter.canCall()).toBe(false);
    });

    it('should reset after window expires', () => {
      const limiter = new RateLimiter(1, 1000);
      limiter.canCall();
      expect(limiter.canCall()).toBe(false);
      
      jest.advanceTimersByTime(1001);
      expect(limiter.canCall()).toBe(true);
    });

    it('should return remaining time when blocked', () => {
      const limiter = new RateLimiter(1, 5000);
      limiter.canCall();
      const remaining = limiter.getRemainingTime();
      expect(remaining).toBeGreaterThan(0);
      expect(remaining).toBeLessThanOrEqual(5000);
    });
  });

  describe('validateFileType', () => {
    it('should validate allowed MIME types', () => {
      const file = { type: 'image/png', name: 'test.png' } as File;
      expect(validateFileType(file, ['image/png', 'image/jpeg'])).toBe(true);
    });

    it('should reject disallowed MIME types', () => {
      const file = { type: 'application/exe', name: 'test.exe' } as File;
      expect(validateFileType(file, ['image/png'])).toBe(false);
    });

    it('should validate by extension as fallback', () => {
      const file = { type: '', name: 'test.png' } as File;
      expect(validateFileType(file, ['image/png'])).toBe(true);
    });

    it('should handle missing file', () => {
      expect(validateFileType(null as any, ['image/png'])).toBe(false);
    });
  });

  describe('validateFileSize', () => {
    it('should validate files under limit', () => {
      const file = { size: 1024 } as File;
      expect(validateFileSize(file, 2048)).toBe(true);
    });

    it('should reject files over limit', () => {
      const file = { size: 3000 } as File;
      expect(validateFileSize(file, 2048)).toBe(false);
    });

    it('should handle missing file', () => {
      expect(validateFileSize(null as any, 1024)).toBe(false);
    });
  });

  describe('generateNonce', () => {
    it('should generate a 32-character hex string', () => {
      const nonce = generateNonce();
      expect(nonce.length).toBe(32);
      expect(/^[0-9a-f]+$/i.test(nonce)).toBe(true);
    });

    it('should generate unique values', () => {
      const nonce1 = generateNonce();
      const nonce2 = generateNonce();
      expect(nonce1).not.toBe(nonce2);
    });
  });

  describe('secureStorage', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('should store and retrieve values', () => {
      secureStorage.set('test', 'value');
      expect(secureStorage.get('test')).toBe('value');
    });

    it('should return null for missing keys', () => {
      expect(secureStorage.get('nonexistent')).toBeNull();
    });

    it('should remove values', () => {
      secureStorage.set('test', 'value');
      secureStorage.remove('test');
      expect(secureStorage.get('test')).toBeNull();
    });

    it('should clear all secure values', () => {
      secureStorage.set('test1', 'value1');
      secureStorage.set('test2', 'value2');
      secureStorage.clear();
      expect(secureStorage.get('test1')).toBeNull();
      expect(secureStorage.get('test2')).toBeNull();
    });
  });
});

// Run tests
console.log('Running Security Service Tests...');
