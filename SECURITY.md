# Security Documentation

## Overview

CANN.ON.AI implements defense-in-depth security with multiple layers of protection.

## Security Architecture

### 1. Sovereign Identity

Each user gets a cryptographically secure identity:

```
┌─────────────────────────────────────────────────────────────┐
│                    BROWSER SECURE ENCLAVE                    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Private Key (CryptoKey) - NON-EXTRACTABLE          │   │
│  │  - Stored in browser's secure storage               │   │
│  │  - Cannot be exported or accessed by JavaScript     │   │
│  └─────────────────────────────────────────────────────┘   │
│                            │                                 │
│                            ▼                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Public Key (exportable)                            │   │
│  │  - Shared with other users                          │   │
│  │  - Used to verify signatures                        │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 2. Message Signing Flow

```
User Types Message
       │
       ▼
Sanitize Input ──► Sign (Private Key) ──► Broadcast
       │                                      │
       │                                      ▼
       │                              Verify (Public Key)
       │                                      │
       └──────────────► Display ◄─────────────┘
```

### 3. Trust Score System

Attestation-based trust calculation:

| Level | Score | Capabilities |
|-------|-------|--------------|
| new | 0-29 | Public chat only |
| verified | 30-59 | Links, voice access |
| trusted | 60-89 | DMs, private rooms, uploads |
| admin | 90-100 | Full access |

## Security Measures

### Input Validation

All user inputs are validated:

```typescript
// Maximum message length
const MAX_MESSAGE_LENGTH = 4000;

// Allowed file types
const ALLOWED_FILE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

// Maximum file size
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
```

### XSS Prevention

Multiple layers of XSS protection:

1. **Input Sanitization**: All HTML tags stripped/escaped
2. **Content Security Policy**: Strict CSP headers
3. **Output Encoding**: HTML entities escaped
4. **URL Validation**: Only http/https URLs allowed

### Rate Limiting

API endpoints are rate-limited:

| Feature | Limit | Window |
|---------|-------|--------|
| Search | 10 | 60s |
| Image Edit | 5 | 60s |
| Risk Analysis | 5 | 60s |

### Cryptographic Operations

All crypto uses Web Crypto API:

- **Algorithm**: ECDSA with P-256 curve
- **Hash**: SHA-256
- **Key Storage**: Non-extractable CryptoKey objects
- **Random**: crypto.getRandomValues()

## Security Headers

Required headers for production:

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://esm.sh; ...
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

## Audit Logging

Security events are logged:

- Identity generation
- Authentication attempts
- Message signing/verification
- Trust level changes
- Risk analysis triggers
- Session purges

## Threat Model

### Mitigated Threats

| Threat | Mitigation |
|--------|------------|
| XSS | CSP, input sanitization, output encoding |
| CSRF | SameSite cookies (when implemented) |
| Clickjacking | X-Frame-Options: DENY |
| MITM | HTTPS, HSTS |
| Key Extraction | Non-extractable CryptoKey |
| Replay Attacks | Nonce in attestations |
| Prompt Injection | Delimiters, system instructions |

### Accepted Risks

| Risk | Reason |
|------|--------|
| Client-side trust scores | Serverless architecture |
| No persistence | Ephemeral design choice |
| Browser storage limits | Technical limitation |

## Incident Response

### If Compromised

1. **Immediate**: Click "DESTROY KEYS & WIPE" button
2. **Session**: Clears all data from browser
3. **Identity**: New identity generated on next login
4. **Audit**: Check browser console for security logs

### Reporting Issues

Security issues should be logged via:
- Browser console audit logs
- Application error boundaries
- User feedback

## Best Practices

### For Users

1. Use strong, unique usernames
2. Verify message signatures before trusting
3. Report suspicious messages via Snapshot
4. Purge session when done

### For Developers

1. Never log private keys
2. Always sanitize user input
3. Use crypto.randomUUID() for IDs
4. Validate all external data
5. Check security audit logs regularly

## Compliance Notes

This application:
- Does not store personal data persistently
- Uses ephemeral session storage
- Implements cryptographic privacy controls
- Provides audit trails for security events

## Security Checklist

Before production deployment:

- [ ] GEMINI_API_KEY set and secured
- [ ] HTTPS enforced
- [ ] Security headers configured
- [ ] Console logs disabled in production
- [ ] Error boundaries active
- [ ] Rate limiting enabled
- [ ] CSP headers tested
- [ ] Audit logging verified
