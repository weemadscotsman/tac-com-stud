/**
 * Configuration Service - Environment validation and secure config management
 */

export interface AppConfig {
  geminiApiKey: string;
  environment: 'development' | 'production' | 'test';
  version: string;
  features: {
    enableVoice: boolean;
    enableImageEdit: boolean;
    enableAiChat: boolean;
    enableRiskAnalysis: boolean;
  };
  security: {
    maxMessageLength: number;
    maxFileSize: number;
    allowedFileTypes: string[];
    rateLimitRequests: number;
    rateLimitWindowMs: number;
  };
}



/**
 * Validates required environment variables
 */
const validateEnv = (): { valid: boolean; errors: string[]; warnings: string[] } => {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check for API key
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    warnings.push('GEMINI_API_KEY not set - AI features will be disabled');
  } else if (apiKey.length < 10) {
    errors.push('GEMINI_API_KEY appears to be invalid (too short)');
  }

  // Check for production requirements
  if (process.env.NODE_ENV === 'production') {
    if (!apiKey) {
      errors.push('GEMINI_API_KEY is required in production');
    }
    
    // Warn about security headers
    warnings.push('Ensure Content-Security-Policy headers are configured on your server');
  }

  return { valid: errors.length === 0, errors, warnings };
};

/**
 * Gets configuration with validation
 */
export const getConfig = (): AppConfig => {
  const validation = validateEnv();
  
  if (!validation.valid) {
    console.error('Configuration errors:', validation.errors);
    // In production, we might want to throw here
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Invalid configuration: ${validation.errors.join(', ')}`);
    }
  }

  if (validation.warnings.length > 0) {
    console.warn('Configuration warnings:', validation.warnings);
  }

  return {
    geminiApiKey: process.env.GEMINI_API_KEY || process.env.API_KEY || '',
    environment: (process.env.NODE_ENV as AppConfig['environment']) || 'development',
    version: process.env.npm_package_version || '0.0.0',
    features: {
      enableVoice: process.env.DISABLE_VOICE !== 'true',
      enableImageEdit: process.env.DISABLE_IMAGE_EDIT !== 'true',
      enableAiChat: process.env.DISABLE_AI_CHAT !== 'true' && !!(process.env.GEMINI_API_KEY || process.env.API_KEY),
      enableRiskAnalysis: process.env.DISABLE_RISK_ANALYSIS !== 'true' && !!(process.env.GEMINI_API_KEY || process.env.API_KEY),
    },
    security: {
      maxMessageLength: parseInt(process.env.MAX_MESSAGE_LENGTH || '4000', 10),
      maxFileSize: parseInt(process.env.MAX_FILE_SIZE || `${10 * 1024 * 1024}`, 10),
      allowedFileTypes: (process.env.ALLOWED_FILE_TYPES || 'image/png,image/jpeg,image/gif,image/webp').split(','),
      rateLimitRequests: parseInt(process.env.RATE_LIMIT_REQUESTS || '10', 10),
      rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    }
  };
};

/**
 * Check if a feature is enabled
 */
export const isFeatureEnabled = (feature: keyof AppConfig['features']): boolean => {
  return getConfig().features[feature];
};

/**
 * Assert that a feature is enabled, throw if not
 */
export const requireFeature = (feature: keyof AppConfig['features']): void => {
  if (!isFeatureEnabled(feature)) {
    throw new Error(`Feature '${feature}' is not enabled`);
  }
};

// Export singleton config
export const config = getConfig();
