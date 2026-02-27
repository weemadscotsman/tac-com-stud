# CANN.ON.AI Production Deployment Guide

## Security Checklist

Before deploying to production, ensure:

- [ ] `GEMINI_API_KEY` is set in environment variables
- [ ] `NODE_ENV` is set to `production`
- [ ] Security headers are configured (see `public/_headers`)
- [ ] HTTPS is enforced
- [ ] Console logs are disabled in production (handled by Vite config)

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

```bash
# Required
GEMINI_API_KEY=your_api_key_here

# Optional - Feature flags
DISABLE_VOICE=false
DISABLE_IMAGE_EDIT=false
DISABLE_AI_CHAT=false
DISABLE_RISK_ANALYSIS=false
```

## Build

```bash
# Install dependencies
npm install

# Build for production
npm run build

# Preview production build locally
npm run preview
```

## Deployment Options

### Netlify

1. Connect your GitHub repository
2. Build command: `npm run build`
3. Publish directory: `dist`
4. The `public/_headers` and `public/_redirects` files will be automatically used

### Vercel

1. Connect your GitHub repository
2. Framework preset: Vite
3. Build command: `npm run build`
4. Output directory: `dist`
5. Add environment variables in dashboard

### Cloudflare Pages

1. Connect your GitHub repository
2. Build command: `npm run build`
3. Build output directory: `dist`
4. Configure security headers in `_headers` file

### Self-Hosted (Nginx)

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    root /var/www/cannon/dist;
    index index.html;
    
    # Security Headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://esm.sh; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://generativelanguage.googleapis.com wss:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
    
    # HSTS (uncomment after confirming HTTPS works)
    # add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    
    # SPA routing
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

## Security Features Implemented

### 1. Cryptographic Identity
- ECDSA P-256 key pairs generated in browser
- Private keys are non-extractable (stored in secure enclave)
- All messages cryptographically signed
- DIDs derived from public key hashes

### 2. Input Sanitization
- All user input sanitized before processing
- XSS protection via HTML escaping
- URL validation for external links
- File type and size validation

### 3. Rate Limiting
- API calls rate-limited per feature
- Configurable limits via environment variables

### 4. Error Handling
- React Error Boundaries prevent crashes
- Security audit logging
- Graceful degradation when services unavailable

### 5. Content Security Policy
- Strict CSP headers prevent XSS
- Frame options prevent clickjacking
- Referrer policy protects privacy

## Monitoring

Check browser console for security audit logs:
- `[SECURITY_AUDIT]` - Security events
- Errors are logged with context for debugging

## Troubleshooting

### API Key Issues
- Ensure `GEMINI_API_KEY` is set correctly
- Check that the key has access to required models

### Build Errors
- Ensure Node.js version >= 18
- Clear `node_modules` and reinstall: `rm -rf node_modules && npm install`

### Runtime Errors
- Check browser console for security audit logs
- Verify all environment variables are set

## Support

For issues or questions, check:
1. Browser console for error messages
2. Security audit logs
3. Environment variable configuration
