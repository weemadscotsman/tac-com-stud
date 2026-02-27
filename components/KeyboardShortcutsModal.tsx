/**
 * Keyboard Shortcuts Modal
 * Displays available keyboard shortcuts
 */

import React from 'react';
import { X, Command, CornerDownLeft, ArrowUp, ArrowDown, Delete } from 'lucide-react';
import { ShortcutConfig } from '../hooks/useKeyboardShortcuts';

interface KeyboardShortcutsModalProps {
  shortcuts: ShortcutConfig[];
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ 
  shortcuts, 
  onClose 
}) => {
  const formatKey = (shortcut: ShortcutConfig): string => {
    const parts: string[] = [];
    if (shortcut.ctrl) parts.push('Ctrl');
    if (shortcut.alt) parts.push('Alt');
    if (shortcut.shift) parts.push('Shift');
    if (shortcut.meta) parts.push('Cmd');
    
    // Special key formatting
    let key = shortcut.key;
    if (key === 'Enter') key = '↵';
    if (key === 'Escape') key = 'Esc';
    if (key === 'Delete') key = 'Del';
    if (key === 'ArrowUp') key = '↑';
    if (key === 'ArrowDown') key = '↓';
    if (key === '/') key = '/';
    if (key === '?') key = '?';
    
    parts.push(key);
    return parts.join(' + ');
  };

  const getIcon = (key: string) => {
    switch (key.toLowerCase()) {
      case 'enter': return <CornerDownLeft className="w-4 h-4" />;
      case 'arrowup': return <ArrowUp className="w-4 h-4" />;
      case 'arrowdown': return <ArrowDown className="w-4 h-4" />;
      case 'delete': return <Delete className="w-4 h-4" />;
      default: return <Command className="w-4 h-4" />;
    }
  };

  // Group shortcuts by category
  const categories = [
    { name: 'Navigation', filter: (shortcut: ShortcutConfig) => shortcut.description.includes('room') || shortcut.description.includes('sidebar') },
    { name: 'Interface', filter: (shortcut: ShortcutConfig) => shortcut.description.includes('Modal') || shortcut.description.includes('mode') || shortcut.description.includes('focus') },
    { name: 'Actions', filter: (shortcut: ShortcutConfig) => shortcut.description.includes('message') || shortcut.description.includes('scan') || shortcut.description.includes('purge') },
    { name: 'Other', filter: (_shortcut: ShortcutConfig) => true }
  ];

  return (
    <div className="absolute inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-2xl bg-nc-panel border border-nc-border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="h-16 bg-zinc-900 border-b border-nc-border flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center space-x-3">
            <Command className="w-6 h-6 text-nc-accent" />
            <h2 className="text-xl font-mono font-bold text-white tracking-tight">KEYBOARD_SHORTCUTS</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-zinc-500 hover:text-white transition-colors p-2 hover:bg-zinc-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {categories.map((category) => {
              const categoryShortcuts = shortcuts.filter(category.filter).slice(0, 6);
              if (categoryShortcuts.length === 0) return null;
              
              return (
                <div key={category.name} className="space-y-3">
                  <h3 className="text-xs font-mono font-bold text-zinc-500 uppercase tracking-wider border-b border-zinc-800 pb-2">
                    {category.name}
                  </h3>
                  <div className="space-y-2">
                    {categoryShortcuts.map((shortcut, i) => (
                      <div 
                        key={i} 
                        className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg border border-zinc-800/50 hover:border-zinc-700 transition-colors"
                      >
                        <span className="text-sm text-zinc-300">{shortcut.description}</span>
                        <kbd className="flex items-center gap-1 px-2 py-1 bg-zinc-800 rounded text-xs font-mono text-nc-accent border border-zinc-700">
                          {getIcon(shortcut.key)}
                          <span>{formatKey(shortcut)}</span>
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tips */}
          <div className="mt-8 p-4 bg-nc-accent/5 border border-nc-accent/20 rounded-lg">
            <h4 className="text-sm font-mono font-bold text-nc-accent mb-2">PRO TIPS</h4>
            <ul className="text-xs text-zinc-400 space-y-1 font-mono">
              <li>• Press <kbd className="px-1 bg-zinc-800 rounded">?</kbd> anytime to open this help</li>
              <li>• Use <kbd className="px-1 bg-zinc-800 rounded">Alt + ↑/↓</kbd> to quickly switch rooms</li>
              <li>• <kbd className="px-1 bg-zinc-800 rounded">Ctrl + /</kbd> focuses the chat input instantly</li>
              <li>• Emergency purge (Ctrl+Shift+Del) clears all session data immediately</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="h-12 bg-zinc-950 border-t border-nc-border flex items-center justify-center px-6">
          <p className="text-xs text-zinc-600 font-mono">
            Press <kbd className="px-1 bg-zinc-800 rounded mx-1">Esc</kbd> to close
          </p>
        </div>
      </div>
    </div>
  );
};

export default KeyboardShortcutsModal;
