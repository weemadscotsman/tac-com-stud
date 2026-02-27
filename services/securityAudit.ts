/**
 * Security Audit & Intrusion Detection System
 * Comprehensive logging with anomaly detection
 */

// Event types for categorization
type EventType = 
  | 'AUTH' | 'AUTH_SUCCESS' | 'AUTH_FAILURE' | 'AUTH_LOCKOUT'
  | 'ACCESS' | 'ACCESS_DENIED' | 'ACCESS_GRANTED'
  | 'DATA' | 'DATA_EXPORT' | 'DATA_DELETE'
  | 'SYSTEM' | 'SYSTEM_ERROR' | 'SYSTEM_CONFIG'
  | 'SECURITY' | 'SECURITY_ALERT' | 'SECURITY_VIOLATION';

interface AuditEvent {
  id: string;
  timestamp: number;
  type: EventType;
  event: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  details?: Record<string, unknown>;
  sessionId?: string;
  userAgent: string;
}

interface AnomalyRule {
  name: string;
  condition: (events: AuditEvent[]) => boolean;
  severity: 'warning' | 'error' | 'critical';
  action?: () => void;
}

// In-memory event buffer (last 1000 events)
const EVENT_BUFFER: AuditEvent[] = [];
const MAX_BUFFER_SIZE = 1000;

/**
 * Generate event ID
 */
const generateEventId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Get or create session ID
 */
const getSessionId = (): string => {
  let sessionId = sessionStorage.getItem('__cannon_session_id');
  if (!sessionId) {
    sessionId = generateEventId();
    sessionStorage.setItem('__cannon_session_id', sessionId);
  }
  return sessionId;
};

/**
 * Sanitize details to prevent log injection
 */
const sanitizeDetails = (details?: Record<string, unknown>): Record<string, unknown> | undefined => {
  if (!details) return undefined;
  
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    // Remove sensitive fields
    if (['password', 'token', 'secret', 'key', 'privateKey', 'signature'].includes(key)) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'string') {
      // Truncate long strings
      sanitized[key] = value.length > 1000 ? value.slice(0, 1000) + '...[truncated]' : value;
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

/**
 * Anomaly detection rules
 */
const anomalyRules: AnomalyRule[] = [
  {
    name: 'Rapid Authentication Failures',
    condition: (events) => {
      const recent = events.filter(e => 
        e.type === 'AUTH_FAILURE' && 
        Date.now() - e.timestamp < 60000
      );
      return recent.length >= 5;
    },
    severity: 'error',
    action: () => {
      console.warn('[SECURITY] Multiple auth failures detected - potential brute force');
    }
  },
  {
    name: 'Unusual Data Access Pattern',
    condition: (events) => {
      const recent = events.filter(e => 
        e.type === 'DATA_EXPORT' && 
        Date.now() - e.timestamp < 300000
      );
      return recent.length >= 10;
    },
    severity: 'warning',
    action: () => {
      console.warn('[SECURITY] Unusual data export pattern detected');
    }
  },
  {
    name: 'XSS Attempt Detected',
    condition: (events) => {
      return events.some(e => 
        e.event.includes('DANGEROUS_PATTERN') ||
        e.event.includes('XSS_ATTEMPT')
      );
    },
    severity: 'critical',
    action: () => {
      console.error('[SECURITY] XSS attack pattern detected!');
    }
  },
  {
    name: 'Rate Limit Abuse',
    condition: (events) => {
      const recent = events.filter(e => 
        e.event.includes('RATE_LIMIT') && 
        Date.now() - e.timestamp < 60000
      );
      return recent.length >= 10;
    },
    severity: 'error',
    action: () => {
      console.warn('[SECURITY] Rate limit abuse detected');
    }
  }
];

/**
 * Check for anomalies
 */
const checkAnomalies = (event: AuditEvent): void => {
  for (const rule of anomalyRules) {
    if (rule.condition([...EVENT_BUFFER, event])) {
      // Log the anomaly
      const anomalyEvent: AuditEvent = {
        id: generateEventId(),
        timestamp: Date.now(),
        type: 'SECURITY_ALERT',
        event: `ANOMALY: ${rule.name}`,
        severity: rule.severity,
        details: { triggeredBy: event.id },
        sessionId: event.sessionId,
        userAgent: event.userAgent
      };
      
      EVENT_BUFFER.push(anomalyEvent);
      
      // Execute action
      rule.action?.();
      
      // In production, send to security monitoring service
      if (process.env.NODE_ENV === 'production') {
        // sendToSecurityService(anomalyEvent);
      }
    }
  }
};

/**
 * Send to remote logging service
 */
const sendToRemote = async (_event: AuditEvent): Promise<void> => {
  try {
    // await fetch('/api/security/log', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(_event)
    // });
  } catch {
    // Fail silently
  }
};

/**
 * Main audit logger
 */
const log = (event: string, details?: Record<string, unknown>, type: EventType = 'SYSTEM', severity: AuditEvent['severity'] = 'info'): void => {
  const auditEvent: AuditEvent = {
    id: generateEventId(),
    timestamp: Date.now(),
    type,
    event,
    severity,
    details: sanitizeDetails(details),
    sessionId: getSessionId(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown'
  };
  
  // Add to buffer
  EVENT_BUFFER.push(auditEvent);
  if (EVENT_BUFFER.length > MAX_BUFFER_SIZE) {
    EVENT_BUFFER.shift();
  }
  
  // Check for anomalies
  checkAnomalies(auditEvent);
  
  // Console logging with appropriate level
  const logMessage = `[SECURITY_AUDIT] ${auditEvent.event}`;
  switch (severity) {
    case 'critical':
      console.error(logMessage, auditEvent);
      break;
    case 'error':
      console.error(logMessage, auditEvent);
      break;
    case 'warning':
      console.warn(logMessage, auditEvent);
      break;
    default:
      if (process.env.NODE_ENV !== 'production') {
        console.log(logMessage, auditEvent);
      }
  }
  
  // In production, send to secure logging service
  if (process.env.NODE_ENV === 'production') {
    sendToRemote(auditEvent);
  }
};

/**
 * Main audit logger object
 */
export const securityAudit = {
  log,
  
  error: (event: string, error: Error, details?: Record<string, unknown>): void => {
    log(event, { 
      error: error.message, 
      stack: error.stack,
      ...details 
    }, 'SYSTEM_ERROR', 'error');
  },
  
  auth: (event: string, details?: Record<string, unknown>, success: boolean = true): void => {
    log(event, details, success ? 'AUTH_SUCCESS' : 'AUTH_FAILURE', success ? 'info' : 'warning');
  },
  
  access: (event: string, details?: Record<string, unknown>, granted: boolean = true): void => {
    log(event, details, granted ? 'ACCESS_GRANTED' : 'ACCESS_DENIED', granted ? 'info' : 'warning');
  },
  
  security: (event: string, details?: Record<string, unknown>, severity: AuditEvent['severity'] = 'warning'): void => {
    log(event, details, 'SECURITY_VIOLATION', severity);
  },
  
  // Get recent events for debugging
  getRecentEvents: (count: number = 100): AuditEvent[] => {
    return EVENT_BUFFER.slice(-count);
  },
  
  // Get events by type
  getEventsByType: (type: EventType): AuditEvent[] => {
    return EVENT_BUFFER.filter(e => e.type === type);
  },
  
  // Clear buffer (for testing)
  clearBuffer: (): void => {
    EVENT_BUFFER.length = 0;
  },
  
  // Export for analysis
  exportEvents: (): string => {
    return JSON.stringify(EVENT_BUFFER, null, 2);
  }
};

export default securityAudit;
