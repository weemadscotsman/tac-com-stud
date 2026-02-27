import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    
    // Validate required environment variables in production
    if (mode === 'production') {
        if (!env.GEMINI_API_KEY) {
            console.warn('⚠️  WARNING: GEMINI_API_KEY not set. AI features will be disabled.');
        }
    }
    
    return {
      server: {
        port: 3000,
        host: 'localhost',
        strictPort: true,
        headers: {
          // Security headers for development
          'X-Frame-Options': 'DENY',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
        }
      },
      preview: {
        port: 4173,
        host: 'localhost',
        strictPort: true,
      },
      plugins: [
        react(),
        {
          name: 'html-transform',
          transformIndexHtml(html) {
            // Inject version into HTML
            return html.replace(
              '<title>CANN.ON.AI // TACTICAL_LINK</title>',
              `<title>CANN.ON.AI // TACTICAL_LINK v${env.npm_package_version || '2.0.0'}</title>`
            );
          }
        }
      ],
      define: {
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
        'process.env.NODE_ENV': JSON.stringify(mode),
        'process.env.VITE_APP_VERSION': JSON.stringify(env.npm_package_version || '2.0.0'),
        'process.env.API_KEY': JSON.stringify(env.API_KEY || ''),
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        target: 'es2020',
        outDir: 'dist',
        sourcemap: mode !== 'production',
        minify: 'terser',
        terserOptions: {
          compress: {
            drop_console: mode === 'production',
            drop_debugger: true,
            pure_funcs: mode === 'production' ? ['console.log', 'console.info', 'console.debug'] : [],
          },
          mangle: {
            safari10: true,
          },
          format: {
            comments: mode !== 'production',
          }
        },
        rollupOptions: {
          output: {
            manualChunks: {
              'vendor-react': ['react', 'react-dom'],
              'vendor-icons': ['lucide-react'],
              'vendor-ai': ['@google/genai'],
            },
            entryFileNames: 'assets/[name]-[hash].js',
            chunkFileNames: 'assets/[name]-[hash].js',
            assetFileNames: (assetInfo) => {
              const name = assetInfo.name || '';
              if (/\.(png|jpe?g|gif|svg|webp|ico)$/i.test(name)) {
                return 'assets/images/[name]-[hash][extname]';
              }
              if (/\.css$/i.test(name)) {
                return 'assets/css/[name]-[hash][extname]';
              }
              return 'assets/[name]-[hash][extname]';
            },
          },
        },
        // Ensure service worker is copied to dist
        copyPublicDir: true,
      },
      optimizeDeps: {
        include: ['react', 'react-dom', 'lucide-react', '@google/genai'],
        exclude: ['@google/genai/dist/web'],
      },
      css: {
        devSourcemap: mode !== 'production',
      },
      esbuild: {
        logOverride: { 'this-is-undefined-in-esm': 'silent' }
      }
    };
});
