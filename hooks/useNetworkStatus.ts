/**
 * Network Status Hook
 * Monitors online/offline status and connection quality
 */

import { useState, useEffect, useCallback } from 'react';

interface NetworkStatus {
  online: boolean;
  since: Date | null;
  downlink: number | null;
  effectiveType: '4g' | '3g' | '2g' | 'slow-2g' | null;
  rtt: number | null;
  saveData: boolean;
}

export const useNetworkStatus = (): NetworkStatus => {
  const [status, setStatus] = useState<NetworkStatus>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    since: typeof navigator !== 'undefined' ? new Date() : null,
    downlink: null,
    effectiveType: null,
    rtt: null,
    saveData: false
  });

  const updateNetworkInfo = useCallback(() => {
    const connection = (navigator as any).connection || 
                      (navigator as any).mozConnection || 
                      (navigator as any).webkitConnection;

    setStatus(prev => ({
      ...prev,
      downlink: connection?.downlink || null,
      effectiveType: connection?.effectiveType || null,
      rtt: connection?.rtt || null,
      saveData: connection?.saveData || false
    }));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setStatus(prev => ({
        ...prev,
        online: true,
        since: new Date()
      }));
    };

    const handleOffline = () => {
      setStatus(prev => ({
        ...prev,
        online: false,
        since: new Date()
      }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Monitor connection quality
    const connection = (navigator as any).connection || 
                      (navigator as any).mozConnection || 
                      (navigator as any).webkitConnection;

    if (connection) {
      connection.addEventListener('change', updateNetworkInfo);
      updateNetworkInfo();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (connection) {
        connection.removeEventListener('change', updateNetworkInfo);
      }
    };
  }, [updateNetworkInfo]);

  return status;
};

export default useNetworkStatus;
