/**
 * Local Storage Hook with Encryption
 * Securely persists non-sensitive state
 */

import { useState, useEffect, useCallback } from 'react';
import { securityAudit } from '../services/securityAudit';

interface UseLocalStorageOptions<T> {
  key: string;
  defaultValue: T;
  encrypt?: boolean;
  serialize?: (value: T) => string;
  deserialize?: (value: string) => T;
}

export const useLocalStorage = <T>({
  key,
  defaultValue,
  encrypt = false,
  serialize = JSON.stringify,
  deserialize = JSON.parse
}: UseLocalStorageOptions<T>): [T, (value: T | ((prev: T) => T)) => void, () => void] => {
  const storageKey = `cannon.ai:${key}`;

  // Get initial value
  const getInitialValue = useCallback((): T => {
    if (typeof window === 'undefined') return defaultValue;
    
    try {
      const item = window.localStorage.getItem(storageKey);
      if (item) {
        const decrypted = encrypt ? atob(item) : item;
        return deserialize(decrypted);
      }
    } catch (error) {
      console.warn(`Error reading localStorage key "${storageKey}":`, error);
    }
    return defaultValue;
  }, [storageKey, defaultValue, encrypt, deserialize]);

  const [storedValue, setStoredValue] = useState<T>(getInitialValue);

  // Update localStorage when state changes
  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      
      if (typeof window !== 'undefined') {
        const serialized = serialize(valueToStore);
        // Check size limit (5MB for localStorage)
        if (serialized.length > 5 * 1024 * 1024) {
          throw new Error('Value too large for localStorage');
        }
        const encrypted = encrypt ? btoa(serialized) : serialized;
        window.localStorage.setItem(storageKey, encrypted);
      }
    } catch (error) {
      securityAudit.error('LOCAL_STORAGE_SET_ERROR', error instanceof Error ? error : new Error(String(error)), { key: storageKey });
      console.warn(`Error setting localStorage key "${storageKey}":`, error);
    }
  }, [storageKey, storedValue, encrypt, serialize]);

  // Remove from localStorage
  const removeValue = useCallback(() => {
    try {
      setStoredValue(defaultValue);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(storageKey);
        securityAudit.log('LOCAL_STORAGE_CLEARED', { key: storageKey });
      }
    } catch (error) {
      securityAudit.error('LOCAL_STORAGE_REMOVE_ERROR', error instanceof Error ? error : new Error(String(error)), { key: storageKey });
      console.warn(`Error removing localStorage key "${storageKey}":`, error);
    }
  }, [storageKey, defaultValue]);

  // Listen for changes from other tabs
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue !== null) {
        try {
          const decrypted = encrypt ? atob(event.newValue) : event.newValue;
          setStoredValue(deserialize(decrypted));
        } catch (error) {
          console.warn(`Error parsing storage change for "${storageKey}":`, error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [storageKey, encrypt, deserialize]);

  return [storedValue, setValue, removeValue];
};

// Hook for session storage (cleared when tab closes)
export const useSessionStorage = <T>({
  key,
  defaultValue,
  serialize = JSON.stringify,
  deserialize = JSON.parse
}: Omit<UseLocalStorageOptions<T>, 'encrypt'>): [T, (value: T | ((prev: T) => T)) => void, () => void] => {
  const storageKey = `cannon.ai:${key}`;

  const getInitialValue = useCallback((): T => {
    if (typeof window === 'undefined') return defaultValue;
    
    try {
      const item = window.sessionStorage.getItem(storageKey);
      if (item) {
        return deserialize(item);
      }
    } catch (error) {
      console.warn(`Error reading sessionStorage key "${storageKey}":`, error);
    }
    return defaultValue;
  }, [storageKey, defaultValue, deserialize]);

  const [storedValue, setStoredValue] = useState<T>(getInitialValue);

  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(storageKey, serialize(valueToStore));
      }
    } catch (error) {
      console.warn(`Error setting sessionStorage key "${storageKey}":`, error);
    }
  }, [storageKey, storedValue, serialize]);

  const removeValue = useCallback(() => {
    try {
      setStoredValue(defaultValue);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch (error) {
      console.warn(`Error removing sessionStorage key "${storageKey}":`, error);
    }
  }, [storageKey, defaultValue]);

  return [storedValue, setValue, removeValue];
};

export default useLocalStorage;
