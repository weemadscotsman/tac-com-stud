# CANN.ON.AI // TACTICAL_LINK

<div align="center">

![Version](https://img.shields.io/badge/version-2.0.0-green)
![React](https://img.shields.io/badge/react-19.2.4-blue)
![TypeScript](https://img.shields.io/badge/typescript-5.8.2-blue)
![License](https://img.shields.io/badge/license-MIT-yellow)

**Secure Tactical Communication Platform with AI Integration**

</div>

## Overview

CANN.ON.AI is a production-grade, secure communication platform featuring:

- 🔐 **Sovereign Identity Management** - Cryptographic identity using Web Crypto API
- 🛡️ **End-to-End Message Signing** - All messages cryptographically signed
- 🤖 **AI-Powered Risk Analysis** - Real-time conversation risk assessment
- 🎯 **Trust-Based Access Control** - Dynamic permissions based on trust scores
- 🎙️ **Real-time Voice Communication** - Native audio with Gemini AI
- 🎨 **Image Synthesis & Editing** - AI-powered visual manipulation
- ⌨️ **Keyboard Shortcuts** - Full keyboard navigation support
- 📱 **Offline Capability** - Service worker for offline access
- ♿ **Accessibility** - WCAG compliant interface

## Quick Start

### Prerequisites

- Node.js >= 18.0.0
- Google Gemini API Key ([Get one here](https://makersuite.google.com/app/apikey))

### Installation

```bash
# Clone repository
git clone <repository-url>
cd TAC\ COM\ STUD

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local and add your GEMINI_API_KEY

# Start development server
npm run dev
```

### Build for Production

```bash
npm run build
npm run preview
```

## Architecture

```
CANN.ON.AI/
├── components/          # React components
│   ├── AuthMatrix.tsx      # Authentication UI
│   ├── ChatInterface.tsx   # Chat functionality
│   ├── ErrorBoundary.tsx   # Error handling
│   ├── ImageEditor.tsx     # Image editing
│   ├── KeyboardShortcutsModal.tsx
│   ├── LiveVoiceRoom.tsx   # Voice communication
│   ├── MatrixRain.tsx      # Visual effects
│   └── SafetyCenter.tsx    # Security dashboard
├── hooks/               # Custom React hooks
│   ├── useKeyboardShortcuts.ts
│   ├── useLocalStorage.ts
│   └── useNetworkStatus.ts
├── services/            # Business logic
│   ├── __tests__/       # Test suite
│   ├── configService.ts
│   ├── geminiService.ts
│   ├── securityService.ts
│   └── sovereignService.ts
├── public/              # Static assets
│   ├── _headers         # Security headers
│   ├── _redirects       # SPA routing
│   └── sw.js            # Service worker
├── App.tsx              # Main application
├── index.css            # Global styles
└── types.ts             # TypeScript definitions
```

## Features

### 🔐 Sovereign Identity

Each user gets a cryptographically secure identity:

- **ECDSA P-256 Key Pairs** generated in browser
- **Non-extractable private keys** stored in secure enclave
- **DID (Decentralized Identifier)** derived from public key
- **Attestation-based trust scoring**

```typescript
// Identity is generated on login
const identity = await generateSovereignIdentity(username);
// Returns: { keyPair, did, username, publicKeyPem, createdAt }
```

### 🛡️ Security Features

- **Input Sanitization** - XSS protection via HTML escaping
- **URL Validation** - Blocks javascript: and data: protocols
- **Rate Limiting** - Prevents API abuse
- **Content Security Policy** - Strict CSP headers
- **Message Signing** - Cryptographic verification of all messages

### 🤖 AI Integration

Powered by Google Gemini:

- **Grounded Search** - Real-time web search with citations
- **Image Generation** - Edit and synthesize images
- **Risk Analysis** - 5-factor safety scoring:
  - Youth Style Signal (YSS)
  - Manipulation Signal (MS)
  - Isolation Signal (IS)
  - Escalation Signal (ES)
  - Power Imbalance Signal (PIS)
- **Voice AI** - Real-time audio conversation

### ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + B` | Toggle sidebar |
| `Ctrl + S` | Open Safety Center |
| `Ctrl + M` | Toggle Matrix mode |
| `Ctrl + /` | Focus chat input |
| `Ctrl + Enter` | Send message |
| `Ctrl + Shift + R` | Trigger risk scan |
| `Ctrl + Shift + Del` | Emergency purge |
| `Alt + ↑/↓` | Switch rooms |
| `Shift + ?` | Show shortcuts help |
| `Esc` | Close modals |

## Configuration

### Environment Variables

```bash
# Required
GEMINI_API_KEY=your_api_key_here

# Optional Feature Flags
DISABLE_VOICE=false
DISABLE_IMAGE_EDIT=false
DISABLE_AI_CHAT=false
DISABLE_RISK_ANALYSIS=false

# Optional Security Settings
MAX_MESSAGE_LENGTH=4000
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/png,image/jpeg,image/gif,image/webp
RATE_LIMIT_REQUESTS=10
RATE_LIMIT_WINDOW_MS=60000
```

### Trust Levels

| Level | Score | Permissions |
|-------|-------|-------------|
| `new` | 0-29 | Public chat only |
| `verified` | 30-59 | + Links, Voice access |
| `trusted` | 60-89 | + DMs, Private rooms, File uploads |
| `admin` | 90-100 | Full access |

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test suites
npm run test:security
npm run test:sovereign
npm run test:gemini

# Watch mode
npm run test:watch
```

## Deployment

### Netlify

1. Connect GitHub repository
2. Build command: `npm run build`
3. Publish directory: `dist`

### Vercel

1. Connect GitHub repository
2. Framework preset: Vite
3. Build command: `npm run build`
4. Output directory: `dist`

### Self-Hosted (Nginx)

See [DEPLOYMENT.md](DEPLOYMENT.md) for complete Nginx configuration.

## Security Considerations

### Client-Side Security

- Private keys are **non-extractable** - cannot be stolen via XSS
- All sensitive operations use Web Crypto API
- No sensitive data in localStorage
- Session data cleared on purge

### Production Checklist

- [ ] Set `GEMINI_API_KEY` in environment
- [ ] Set `NODE_ENV=production`
- [ ] Configure security headers (see `public/_headers`)
- [ ] Enable HTTPS
- [ ] Set up CSP headers
- [ ] Configure rate limiting at edge

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

Requires Web Crypto API support.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new features
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues or questions:
1. Check browser console for security audit logs
2. Review [DEPLOYMENT.md](DEPLOYMENT.md)
3. Open an issue on GitHub

---

<div align="center">

**CANN.ON.AI** // Secure. Intelligent. Decentralized.

</div>
