export type LanguageCode = 'en' | 'hi' | 'or';
export type AppTab = 'home' | 'read' | 'cash' | 'emergency' | 'remember' | 'settings';
export type ReadMode = 'text' | 'medicine';
export type TextScale = 'normal' | 'large' | 'xlarge';

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export interface EmergencyRecipientStatus {
  contactId: string;
  name: string;
  phone: string;
  status: 'simulated' | 'prepared' | 'sent' | 'failed';
  detail: string;
  timestamp: string;
}

export interface GeoCoords {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  scheduledAt: string; // ISO string
  category: 'medicine' | 'appointment' | 'personal';
  completed: boolean;
  notified?: boolean;
  createdAt: string;
}

export interface VoiceNoteMeta {
  id: string;
  title: string;
  durationSec: number;
  createdAt: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AppSettings {
  language: LanguageCode;
  demoMode: boolean;
  textScale: TextScale;
  highContrast: boolean;
  speechRate: number;
  autoSpeak: boolean;
}

export interface MedicineHints {
  strengths: string[];
  possibleExpiry: string | null;
  expiryIsPast: boolean | null;
  confirmationRequired: boolean;
}

export interface ReadScanResult {
  mode: ReadMode;
  source: 'camera' | 'upload' | 'practice';
  lines: string[];
  rawText: string;
  medicine?: MedicineHints;
  scannedAt: string;
}

export interface CashScanResult {
  source: 'camera' | 'upload' | 'practice';
  method: 'model' | 'ocr-fallback' | 'practice';
  accepted: boolean;
  denomination: '10' | '20' | '50' | '100' | '200' | '500' | 'other' | null;
  topProbability: number | null;
  margin: number | null;
  reason: string;
  scannedAt: string;
  rawText?: string;
}

export type VoiceAction =
  | { type: 'navigate'; tab: AppTab }
  | { type: 'read_mode'; mode: ReadMode }
  | { type: 'repeat' }
  | { type: 'stop' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'unknown'; transcript: string };
