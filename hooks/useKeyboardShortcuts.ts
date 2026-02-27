/**
 * Keyboard Shortcuts Hook
 * Provides tactical keyboard navigation for CANN.ON.AI
 */

import { useEffect, useCallback, useRef } from 'react';

export interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  meta?: boolean;
  description: string;
  action: () => void;
  preventDefault?: boolean;
}

export interface UseKeyboardShortcutsOptions {
  shortcuts: ShortcutConfig[];
  enabled?: boolean;
  target?: HTMLElement | Window | null;
}

export const useKeyboardShortcuts = ({
  shortcuts,
  enabled = true,
  target = typeof window !== 'undefined' ? window : null
}: UseKeyboardShortcutsOptions) => {
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (!enabled) return;

    for (const shortcut of shortcutsRef.current) {
      const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
      const ctrlMatch = !!shortcut.ctrl === event.ctrlKey;
      const altMatch = !!shortcut.alt === event.altKey;
      const shiftMatch = !!shortcut.shift === event.shiftKey;
      const metaMatch = !!shortcut.meta === event.metaKey;

      if (keyMatch && ctrlMatch && altMatch && shiftMatch && metaMatch) {
        if (shortcut.preventDefault !== false) {
          event.preventDefault();
        }
        shortcut.action();
        break;
      }
    }
  }, [enabled]);

  useEffect(() => {
    if (!target || !enabled) return;

    target.addEventListener('keydown', handleKeyDown as EventListener);
    
    return () => {
      target.removeEventListener('keydown', handleKeyDown as EventListener);
    };
  }, [target, enabled, handleKeyDown]);
};

// Predefined shortcuts for the app
export const createAppShortcuts = (
  actions: {
    toggleSidebar: () => void;
    toggleSafetyModal: () => void;
    toggleCinematicMode: () => void;
    focusChat: () => void;
    sendMessage: () => void;
    triggerScan: () => void;
    purgeSession: () => void;
    switchRoom: (direction: 'next' | 'prev') => void;
  },
  currentState: {
    isSidebarOpen: boolean;
    isSafetyModalOpen: boolean;
    isCinematicMode: boolean;
  }
): ShortcutConfig[] => [
  {
    key: 'b',
    ctrl: true,
    description: 'Toggle sidebar',
    action: actions.toggleSidebar,
  },
  {
    key: 's',
    ctrl: true,
    description: 'Open Safety Center',
    action: actions.toggleSafetyModal,
  },
  {
    key: 'm',
    ctrl: true,
    description: 'Toggle Matrix cinematic mode',
    action: actions.toggleCinematicMode,
  },
  {
    key: '/',
    description: 'Focus chat input',
    action: actions.focusChat,
  },
  {
    key: 'Enter',
    ctrl: true,
    description: 'Send message',
    action: actions.sendMessage,
  },
  {
    key: 'r',
    ctrl: true,
    shift: true,
    description: 'Trigger risk scan',
    action: actions.triggerScan,
  },
  {
    key: 'Delete',
    ctrl: true,
    shift: true,
    description: 'Emergency purge session',
    action: actions.purgeSession,
    preventDefault: true,
  },
  {
    key: 'ArrowUp',
    alt: true,
    description: 'Previous room',
    action: () => actions.switchRoom('prev'),
  },
  {
    key: 'ArrowDown',
    alt: true,
    description: 'Next room',
    action: () => actions.switchRoom('next'),
  },
  {
    key: '1',
    alt: true,
    description: 'Switch to room 1',
    action: () => actions.switchRoom('prev'),
  },
  {
    key: '2',
    alt: true,
    description: 'Switch to room 2',
    action: () => actions.switchRoom('next'),
  },
  {
    key: 'Escape',
    description: 'Close modals / Clear focus',
    action: () => {
      if (currentState.isSafetyModalOpen) {
        actions.toggleSafetyModal();
      }
    },
  },
  {
    key: '?',
    shift: true,
    description: 'Show keyboard shortcuts help',
    action: () => {
      // This will be handled by the help modal
      console.log('Keyboard shortcuts help requested');
    },
  },
];

// Hook for individual shortcut
export const useShortcut = (
  key: string,
  action: () => void,
  options: {
    ctrl?: boolean;
    alt?: boolean;
    shift?: boolean;
    meta?: boolean;
    enabled?: boolean;
    preventDefault?: boolean;
  } = {}
) => {
  const {
    ctrl = false,
    alt = false,
    shift = false,
    meta = false,
    enabled = true,
    preventDefault = true
  } = options;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const keyMatch = event.key.toLowerCase() === key.toLowerCase();
      const ctrlMatch = ctrl === event.ctrlKey;
      const altMatch = alt === event.altKey;
      const shiftMatch = shift === event.shiftKey;
      const metaMatch = meta === event.metaKey;

      if (keyMatch && ctrlMatch && altMatch && shiftMatch && metaMatch) {
        if (preventDefault) {
          event.preventDefault();
        }
        action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [key, action, ctrl, alt, shift, meta, enabled, preventDefault]);
};

export default useKeyboardShortcuts;
