# CANN.ON.AI - Project Summary

## Overview
A production-grade, secure tactical communication platform with AI integration.

## Architecture

### Frontend Stack
- **Framework**: React 19.2.4 with TypeScript 5.8.2
- **Build Tool**: Vite 6.2.0
- **Styling**: Tailwind CSS (via CDN) + Custom CSS
- **Icons**: Lucide React
- **AI Integration**: Google Gemini API (@google/genai)

### Security Features
1. **Sovereign Identity Management**
   - ECDSA P-256 key pairs generated in browser
   - Non-extractable private keys (Web Crypto API)
   - DIDs derived from public key hashes
   - Cryptographic message signing

2. **Input Sanitization**
   - XSS protection via HTML escaping
   - URL validation (blocks javascript:, data: protocols)
   - File type and size validation
   - Rate limiting on API calls

3. **Content Security**
   - Strict CSP headers
   - X-Frame-Options: DENY
   - X-Content-Type-Options: nosniff
   - Referrer-Policy: strict-origin-when-cross-origin

### Core Features

#### 1. Authentication & Identity
- OAuth simulation (Google, GitHub, LinkedIn)
- Cryptographic identity generation
- Trust-based access control (4 levels: new, verified, trusted, admin)

#### 2. Communication
- Real-time chat with message signing
- Voice communication with Gemini AI
- Image synthesis and editing
- AI-powered grounded search

#### 3. Risk Analysis
- 5-factor safety scoring:
  - Youth Style Signal (YSS)
  - Manipulation Signal (MS)
  - Isolation Signal (IS)
  - Escalation Signal (ES)
  - Power Imbalance Signal (PIS)

#### 4. Keyboard Shortcuts
| Shortcut | Action |
|----------|--------|
| Ctrl+B | Toggle sidebar |
| Ctrl+S | Open Safety Center |
| Ctrl+M | Toggle Matrix mode |
| Ctrl+/ | Focus chat input |
| Ctrl+Enter | Send message |
| Ctrl+Shift+R | Trigger risk scan |
| Ctrl+Shift+Del | Emergency purge |
| Alt+↑/↓ | Switch rooms |
| Shift+? | Show shortcuts help |
| Esc | Close modals |

### Project Structure
```
CANN.ON.AI/
├── components/           # React components
│   ├── AuthMatrix.tsx       # Authentication UI
│   ├── ChatInterface.tsx    # Chat functionality
│   ├── ErrorBoundary.tsx    # Error handling
│   ├── ImageEditor.tsx      # Image editing
│   ├── KeyboardShortcutsModal.tsx
│   ├── LiveVoiceRoom.tsx    # Voice communication
│   ├── MatrixRain.tsx       # Visual effects
│   └── SafetyCenter.tsx     # Security dashboard
├── hooks/                # Custom React hooks
│   ├── useDebounce.ts
│   ├── useKeyboardShortcuts.ts
│   ├── useLocalStorage.ts
│   ├── useNetworkStatus.ts
│   └── usePerformanceMonitor.ts
├── services/             # Business logic
│   ├── __tests__/        # Test suite
│   ├── configService.ts
│   ├── geminiService.ts
│   ├── securityService.ts
│   └── sovereignService.ts
├── utils/                # Utilities
│   └── retry.ts          # Retry logic
├── public/               # Static assets
│   ├── _headers          # Security headers
│   ├── _redirects        # SPA routing
│   ├── manifest.json     # PWA manifest
│   └── sw.js             # Service worker
├── App.tsx               # Main application
├── index.css             # Global styles
├── index.html            # HTML entry
├── index.tsx             # React entry
├── types.ts              # TypeScript definitions
├── package.json          # Dependencies
├── vite.config.ts        # Build configuration
├── tsconfig.json         # TypeScript config
├── jest.config.js        # Test configuration
└── README.md             # Documentation
```

### Build Output
```
dist/
├── index.html                 # 6.08 kB (gzip: 2.15 kB)
├── manifest.json              # PWA manifest
├── _headers                   # Security headers
├── _redirects                 # SPA redirects
├── sw.js                      # Service worker
└── assets/
    ├── css/index-xxx.css      # 5.86 kB (gzip: 1.99 kB)
    ├── vendor-react-xxx.js    # 3.63 kB (gzip: 1.35 kB)
    ├── vendor-icons-xxx.js    # 19.47 kB (gzip: 7.38 kB)
    ├── vendor-ai-xxx.js       # 248.32 kB (gzip: 47.33 kB)
    └── index-xxx.js           # 257.44 kB (gzip: 79.78 kB)
```

### Performance Optimizations
1. **Code Splitting**
   - Vendor chunks separated (React, Icons, AI)
   - Lazy loading for heavy components

2. **Caching Strategy**
   - Static assets cached for 1 year
   - Service worker for offline capability

3. **Runtime Optimizations**
   - Matrix rain throttled to 30 FPS
   - Word pool updates debounced (2s)
   - Canvas HiDPI scaling

### Testing
- Jest test framework configured
- Test suites for:
  - Security service
  - Sovereign identity service
  - Gemini AI service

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

### Scripts
```bash
npm run dev          # Development server
npm run build        # Production build
npm run preview      # Preview production build
npm run lint         # TypeScript type check
npm run typecheck    # TypeScript type check
npm test             # Run tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage
```

### Browser Support
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

Requires Web Crypto API support.

### Security Considerations
1. **Client-Side Security**
   - Private keys are non-extractable
   - All sensitive operations use Web Crypto API
   - No sensitive data in localStorage
   - Session data cleared on purge

2. **Production Checklist**
   - [ ] Set GEMINI_API_KEY in environment
   - [ ] Set NODE_ENV=production
   - [ ] Configure security headers
   - [ ] Enable HTTPS
   - [ ] Set up CSP headers
   - [ ] Configure rate limiting at edge

### Deployment

#### Netlify
1. Connect GitHub repository
2. Build command: `npm run build`
3. Publish directory: `dist`

#### Vercel
1. Connect GitHub repository
2. Framework preset: Vite
3. Build command: `npm run build`
4. Output directory: `dist`

#### Self-Hosted (Nginx)
See DEPLOYMENT.md for complete Nginx configuration.

### Version
Current version: **2.0.0**

### License
MIT License

---

**CANN.ON.AI** // Secure. Intelligent. Decentralized.
