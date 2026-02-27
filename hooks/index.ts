/**
 * Custom Hooks Index
 * Export all custom hooks for CANN.ON.AI
 */

export { useKeyboardShortcuts, useShortcut, createAppShortcuts } from './useKeyboardShortcuts';
export type { ShortcutConfig, UseKeyboardShortcutsOptions } from './useKeyboardShortcuts';

export { useLocalStorage, useSessionStorage } from './useLocalStorage';

export { useNetworkStatus } from './useNetworkStatus';

export { usePerformanceMonitor } from './usePerformanceMonitor';

export { useDebounce, useDebouncedCallback } from './useDebounce';

// Re-export for convenience
export { default } from './useKeyboardShortcuts';
