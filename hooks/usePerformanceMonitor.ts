/**
 * Performance Monitor Hook
 * Tracks render performance and memory usage
 */

import { useEffect, useRef, useCallback } from 'react';

interface PerformanceMetrics {
  fps: number;
  memoryUsage?: number;
  renderTime: number;
}

export const usePerformanceMonitor = (enabled: boolean = false) => {
  const metricsRef = useRef<PerformanceMetrics>({ fps: 0, renderTime: 0 });
  const frameCountRef = useRef(0);
  const lastTimeRef = useRef(performance.now());
  const rafRef = useRef<number | null>(null);

  const measureFPS = useCallback(() => {
    const now = performance.now();
    frameCountRef.current++;

    if (now - lastTimeRef.current >= 1000) {
      metricsRef.current.fps = frameCountRef.current;
      frameCountRef.current = 0;
      lastTimeRef.current = now;

      // Get memory info if available
      if ('memory' in performance) {
        const mem = (performance as any).memory;
        metricsRef.current.memoryUsage = mem.usedJSHeapSize / 1024 / 1024;
      }

      if (enabled) {
        console.log('[Performance]', {
          fps: metricsRef.current.fps,
          memory: metricsRef.current.memoryUsage?.toFixed(2) + ' MB',
        });
      }
    }

    rafRef.current = window.requestAnimationFrame(measureFPS);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    rafRef.current = window.requestAnimationFrame(measureFPS);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [enabled, measureFPS]);

  const measureRenderTime = useCallback(<T extends (...args: any[]) => any>(
    fn: T,
    label: string
  ): T => {
    return ((...args: Parameters<T>): ReturnType<T> => {
      const start = performance.now();
      const result = fn(...args);
      const end = performance.now();
      metricsRef.current.renderTime = end - start;
      
      if (enabled && metricsRef.current.renderTime > 16) {
        console.warn(`[Performance] Slow render detected: ${label} took ${metricsRef.current.renderTime.toFixed(2)}ms`);
      }
      
      return result;
    }) as T;
  }, [enabled]);

  return {
    metrics: metricsRef.current,
    measureRenderTime,
  };
};

export default usePerformanceMonitor;
