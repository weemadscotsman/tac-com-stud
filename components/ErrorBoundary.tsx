/**
 * Error Boundary Component - Production-grade error handling
 * Catches React rendering errors and prevents app crashes
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Terminal, Power } from 'lucide-react';
import { securityAudit } from '../services/securityService';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorCount: number;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    errorCount: 0
  };

  private readonly maxRetries = 3;

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState(prev => ({
      errorInfo,
      errorCount: prev.errorCount + 1
    }));

    // Log to security audit
    securityAudit.error('REACT_RENDER_ERROR', error, {
      componentStack: errorInfo.componentStack,
      errorCount: this.state.errorCount + 1
    });

    // In production, send to error tracking service
    if (process.env.NODE_ENV === 'production') {
      // Send to error tracking service (Sentry, etc.)
    }
  }

  private handleReset = () => {
    this.props.onReset?.();
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
  };

  private handlePurge = () => {
    // Clear all session data
    sessionStorage.clear();
    localStorage.clear();
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      // If custom fallback provided, use it
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isCritical = this.state.errorCount >= this.maxRetries;

      return (
        <div className="min-h-screen bg-black text-zinc-300 font-mono flex items-center justify-center p-4">
          <div className="w-full max-w-2xl border border-red-900/50 bg-zinc-950 rounded-lg overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="bg-red-950/30 border-b border-red-900/50 p-4 flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-red-500" />
              <div>
                <h1 className="text-red-400 font-bold text-lg">
                  {isCritical ? 'CRITICAL SYSTEM FAILURE' : 'SYSTEM EXCEPTION'}
                </h1>
                <p className="text-red-600/70 text-xs">
                  ERROR_COUNT: {this.state.errorCount} / {this.maxRetries}
                </p>
              </div>
            </div>

            {/* Error Details */}
            <div className="p-6 space-y-4">
              <div className="bg-black/50 border border-zinc-800 rounded p-4">
                <div className="flex items-center gap-2 text-zinc-500 text-xs mb-2">
                  <Terminal className="w-3 h-3" />
                  <span>ERROR_DETAILS</span>
                </div>
                <p className="text-red-400 font-mono text-sm break-all">
                  {this.state.error?.message || 'Unknown error occurred'}
                </p>
                {this.state.error?.stack && process.env.NODE_ENV !== 'production' && (
                  <pre className="mt-4 text-xs text-zinc-600 overflow-x-auto whitespace-pre-wrap">
                    {this.state.error.stack}
                  </pre>
                )}
              </div>

              {/* Component Stack */}
              {this.state.errorInfo?.componentStack && process.env.NODE_ENV !== 'production' && (
                <div className="bg-black/50 border border-zinc-800 rounded p-4">
                  <div className="text-zinc-500 text-xs mb-2">COMPONENT_STACK</div>
                  <pre className="text-xs text-zinc-600 overflow-x-auto whitespace-pre-wrap">
                    {this.state.errorInfo.componentStack}
                  </pre>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                {!isCritical ? (
                  <button
                    onClick={this.handleReset}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retry Connection</span>
                  </button>
                ) : (
                  <button
                    onClick={this.handlePurge}
                    className="flex items-center gap-2 px-4 py-2 bg-red-900/50 hover:bg-red-900 text-red-200 rounded transition-colors border border-red-700"
                  >
                    <Power className="w-4 h-4" />
                    <span>Emergency Purge & Reload</span>
                  </button>
                )}
              </div>

              {/* Recovery Instructions */}
              <div className="text-xs text-zinc-600 pt-4 border-t border-zinc-800">
                <p className="mb-1">RECOVERY_OPTIONS:</p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  <li>Try refreshing the page (F5)</li>
                  <li>Clear browser cache and cookies</li>
                  <li>Use Emergency Purge if errors persist</li>
                  <li>Contact system administrator if issue continues</li>
                </ul>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-zinc-950 border-t border-zinc-800 p-3 text-center">
              <p className="text-zinc-700 text-xs">
                CANN.ON.AI // SECURE_ENCLAVE // {new Date().toISOString()}
              </p>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Async Error Boundary - For handling errors in async operations
 */
export const withErrorHandler = <T extends (...args: any[]) => Promise<any>>(
  fn: T,
  errorHandler?: (error: Error) => void
): T => {
  return (async (...args: Parameters<T>): Promise<ReturnType<T>> => {
    try {
      return await fn(...args);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      securityAudit.error('ASYNC_OPERATION_ERROR', err, { args });
      errorHandler?.(err);
      throw err;
    }
  }) as T;
};

/**
 * Hook for handling errors in functional components
 */
export const useErrorHandler = () => {
  return React.useCallback((error: unknown, context?: string) => {
    const err = error instanceof Error ? error : new Error(String(error));
    securityAudit.error(context || 'COMPONENT_ERROR', err);
    
    // Re-throw for error boundary to catch
    throw err;
  }, []);
};
