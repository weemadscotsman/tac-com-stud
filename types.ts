

export type UserStatus = 'online' | 'idle' | 'dnd' | 'offline';

export type TrustLevel = 'new' | 'verified' | 'trusted' | 'admin';

export interface UserPermissions {
  canPostLinks: boolean;
  canUploadFiles: boolean;
  canDm: boolean;
  canJoinPrivateRooms: boolean;
  canUseVoice: boolean;
}

// --- SOVEREIGN IDENTITY TYPES ---

export interface AttestationToken {
  id: string;
  issuerDid: string;
  subjectDid: string;
  type: 'trust_genesis' | 'trust_delta' | 'participation' | 'risk_signal';
  value: number; // Delta or absolute score
  timestamp: number;
  nonce: string; // Anti-replay jitter
  signature: string;
}

export interface SafetyProfile {
  trustScore: number; // 0-100 (Derived from attestations)
  level: TrustLevel;
  isIdentityVerified: boolean;
  accountAgeDays: number;
  flags: number;
  attestations: AttestationToken[]; // The cryptographic ledger of trust
}

export interface User {
  id: string;
  did: string; // Decentralized Identity (Public Key Hash)
  username: string;
  avatarUrl: string;
  status: UserStatus;
  safety: SafetyProfile;
  publicKey?: string; // PEM encoded public key for verification
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface Message {
  id: string;
  userId: string;
  authorDid?: string; // The signing identity
  content: string;
  timestamp: Date;
  type: 'text' | 'system' | 'ai-response' | 'alert';
  groundingSources?: GroundingSource[];
  isHidden?: boolean; 
  signature?: string; // Cryptographic signature of content + timestamp
  verified?: boolean; // Client-side verification status
}

export interface Snapshot {
  id: string;
  originalMessageId: string;
  contentHash: string; 
  encryptedContent: string;
  timestamp: Date;
  reason: string;
  reporterId: string;
  reporterDid?: string;
  reporterSignature?: string; // Integrity signature from reporter
  signature?: string;
}

export type ModuleType = 'chat' | 'voice' | 'canvas' | 'notes';

export interface Room {
  id: string;
  name: string;
  description: string;
  defaultModules: ModuleType[];
  minTrustLevel: TrustLevel; 
}

export interface Workspace {
  id: string;
  name: string;
  icon: string;
  rooms: Room[];
}

export enum GeminiModel {
  SEARCH = 'gemini-3-flash-preview',
  IMAGE_EDIT = 'gemini-2.5-flash-image',
  LIVE_AUDIO = 'gemini-2.5-flash-native-audio-preview-12-2025'
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskSignal {
  type: 'pattern_match' | 'keyword' | 'behavior' | 'escalation';
  description: string;
  confidence: number; 
}

export interface RiskScoreBreakdown {
  yss: number; 
  ms: number;  
  is: number;  
  es: number;  
  pis: number; 
}

export interface RiskReport {
  id: string;
  timestamp: Date;
  targetUserId: string | 'room'; 
  roomId: string;
  riskScore: number; 
  riskLevel: RiskLevel;
  scoreBreakdown: RiskScoreBreakdown;
  signals: RiskSignal[];
  summary: string;
  recommendedAction: 'monitor' | 'review' | 'restrict' | 'none';
  status: 'active' | 'resolved' | 'dismissed';
}