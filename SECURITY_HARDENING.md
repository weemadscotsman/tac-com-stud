# CANN.ON.AI - Security Hardening Summary

## Overview
This document summarizes the comprehensive security hardening applied to the CANN.ON.AI platform.

## Security Layers Implemented

### 1. Input Validation & Sanitization

#### HTML Sanitization (`services/securityService.ts`)
- **Defense in depth**: Recursive node cleaning with max recursion depth (100)
- **Strict allowlist**: Only specific tags and attributes permitted
- **Dangerous element blocking**: script, style, iframe, object, embed, form, input, etc.
- **Event handler blocking**: All `on*` attributes removed
- **URL validation**: javascript:, data:, vbscript: protocols blocked
- **Length limits**: Prevents ReDoS attacks (max 10,000 chars)
- **Parse error detection**: Falls back to aggressive stripping on errors

#### Message Content Sanitization
- **Multi-layer defense**:
  1. Length validation (max 4,000 chars)
  2. Control character removal (null bytes, etc.)
  3. Dangerous pattern detection (script tags, event handlers)
  4. Unicode normalization (prevents homograph attacks)
- **Pattern detection**:
  - `<script>` tags
  - `javascript:` protocol
  - `on*` event handlers
  - `data:text/html`
  - `<iframe>`, `<object>`, `<embed>`
  - CSS expressions

#### URL Validation
- **Strict protocol whitelist**: Only http:, https: allowed
- **Dangerous protocol blacklist**: javascript, data, vbscript, file, about, blob, filesystem
- **Private IP blocking**: localhost, 127.x, 10.x, 172.16-31.x, 192.168.x (production only)
- **Protocol-relative URL detection**: Logs for monitoring

### 2. Cryptographic Hardening

#### Key Generation (`services/sovereignService.ts`)
- **Algorithm**: ECDSA P-256
- **Non-extractable private keys**: Stored in browser's secure enclave
- **Key fingerprinting**: SHA-256 hash for verification
- **DID format**: `did:nc:<hash>:<fingerprint>`

#### Signature Operations
- **Timing attack protection**: Constant-time operations where possible
- **Timeout protection**: 5-second timeout on sign/verify operations
- **Payload size limits**: Max 10,000 characters
- **Key type validation**: Ensures correct key usage

#### Message Verification
- **Timestamp validation**: 
  - Rejects messages older than 24 hours
  - Rejects messages from future (> 1 minute)
- **Signature format validation**: Strict base64 decoding
- **Replay protection**: Timestamp + nonce

#### Attestation Security
- **30-day expiration**: Automatic rejection of old attestations
- **Payload integrity**: All fields included in signature
- **Issuer validation**: Cryptographic verification required

### 3. Rate Limiting & Abuse Prevention

#### Enhanced Rate Limiter
- **Sliding window**: Tracks calls within time window
- **Burst protection**: Limits rapid successive calls
- **Status reporting**: Provides remaining calls and reset time
```typescript
new RateLimiter(maxCalls: 10, windowMs: 60000, burstLimit: 3)
```

#### Trust Score Calculation
- **Issuer spam prevention**: Penalizes excessive attestations from single issuer
- **Age decay**: Older attestations weighted less (30-day half-life)
- **Maximum attestations**: Limited to 1,000 per calculation
- **90-day cutoff**: Ignores attestations older than 90 days

### 4. Secure Storage

#### AES-GCM Encryption
- **256-bit keys**: Generated per session
- **Session-only keys**: Stored in sessionStorage (cleared on tab close)
- **IV per encryption**: 12-byte random IV
- **Fallback obfuscation**: If encryption fails

#### Storage Safety
- **Size limits**: 5MB maximum per item
- **Key prefixing**: Prevents collisions
- **Error handling**: Graceful degradation

### 5. Audit & Intrusion Detection

#### Security Audit System (`services/securityAudit.ts`)
- **Event categorization**: AUTH, ACCESS, DATA, SYSTEM, SECURITY
- **Severity levels**: info, warning, error, critical
- **Session tracking**: Per-session event correlation
- **Buffer management**: Last 1,000 events in memory

#### Anomaly Detection Rules
1. **Rapid Authentication Failures**: ≥5 failures in 60 seconds
2. **Unusual Data Access**: ≥10 exports in 5 minutes
3. **XSS Attempt Detection**: Dangerous pattern in events
4. **Rate Limit Abuse**: ≥10 rate limit hits in 60 seconds

#### Log Sanitization
- **Sensitive field redaction**: password, token, secret, key, privateKey, signature
- **String truncation**: Max 1,000 characters
- **No stack traces in production**: Prevents information leakage

### 6. Service Worker Security

#### Request Validation
- **Same-origin only**: Rejects cross-origin cache requests
- **Method restriction**: Only GET requests cached
- **Sensitive path blocking**: /api/, /admin/, /.env, /config
- **Response validation**: Checks content-type and headers

#### Cache Security
- **Integrity checks**: Validates cached responses
- **Size limits**: Prevents cache poisoning
- **No-cache for SW**: Service worker always fetched fresh

### 7. Content Security Policy

#### Strict CSP Headers
```
default-src 'self'
script-src 'self' 'unsafe-inline' https://esm.sh
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com
font-src 'self' https://fonts.gstatic.com
img-src 'self' data: blob: https:
connect-src 'self' https://generativelanguage.googleapis.com wss:
media-src 'self' blob:
frame-ancestors 'none'
base-uri 'self'
form-action 'self'
upgrade-insecure-requests
block-all-mixed-content
```

#### Additional Security Headers
- **X-Frame-Options**: DENY (prevents clickjacking)
- **X-Content-Type-Options**: nosniff (prevents MIME sniffing)
- **X-XSS-Protection**: 1; mode=block
- **Referrer-Policy**: strict-origin-when-cross-origin
- **Strict-Transport-Security**: max-age=31536000; includeSubDomains; preload
- **Permissions-Policy**: Restricts browser features

### 8. Error Handling & Information Leakage Prevention

#### Safe Error Messages
- **Generic messages**: No internal details exposed
- **Error logging**: Detailed errors only in audit log
- **Stack trace removal**: No stacks in production console

#### Fail-Safe Defaults
- **Sanitization errors**: Return empty string
- **Verification errors**: Return false
- **Storage errors**: Graceful degradation

## Security Checklist

### Input Validation
- [x] HTML sanitization with allowlist
- [x] URL protocol validation
- [x] File type validation
- [x] File size limits
- [x] Unicode normalization
- [x] Length limits on all inputs

### Cryptography
- [x] Non-extractable private keys
- [x] Timing attack protections
- [x] Operation timeouts
- [x] Timestamp validation
- [x] Signature format validation
- [x] Key fingerprinting

### Session & Storage
- [x] Session-scoped encryption keys
- [x] AES-GCM encryption
- [x] Secure storage wrapper
- [x] Storage size limits
- [x] Automatic key rotation

### Monitoring
- [x] Comprehensive audit logging
- [x] Anomaly detection
- [x] Security event categorization
- [x] Intrusion detection rules
- [x] Log sanitization

### Network & Transport
- [x] Strict CSP headers
- [x] HTTPS enforcement (HSTS)
- [x] Secure service worker
- [x] Same-origin cache enforcement
- [x] Request validation

### Build & Deployment
- [x] TypeScript strict mode
- [x] No console logs in production
- [x] Minification and obfuscation
- [x] Source map exclusion in production
- [x] Dependency auditing

## Attack Mitigations

| Attack Vector | Mitigation |
|--------------|------------|
| XSS | HTML sanitization, CSP, event handler blocking |
| CSRF | SameSite cookies (when implemented), origin validation |
| Clickjacking | X-Frame-Options: DENY |
| MIME sniffing | X-Content-Type-Options: nosniff |
| Man-in-the-Middle | HTTPS, HSTS, certificate pinning (recommended) |
| Replay attacks | Timestamp validation, nonces |
| Timing attacks | Constant-time comparison, operation timeouts |
| DoS | Rate limiting, input size limits, recursion depth limits |
| Data exfiltration | Private IP blocking, strict CSP |
| Cache poisoning | Response validation, integrity checks |

## Recommendations for Production

1. **Implement backend validation**: Client-side security can be bypassed
2. **Add CAPTCHA**: For authentication attempts
3. **Implement IP blocking**: For repeated violations
4. **Add Web Application Firewall (WAF)**: For additional filtering
5. **Regular security audits**: Penetration testing and code reviews
6. **Dependency monitoring**: Automated vulnerability scanning
7. **Incident response plan**: Documented procedures for security events

## Security Contacts

For security issues, please follow responsible disclosure practices.

---

**Last Updated**: 2026-02-11  
**Version**: 2.0.0-hardened  
**Classification**: Security Hardening Complete
