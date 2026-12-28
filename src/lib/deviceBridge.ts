import type {
  AppSettings,
  CashScanResult,
  EmergencyRecipientStatus,
  GeoCoords,
  LanguageCode,
  ReadMode,
  ReadScanResult,
  ReminderItem,
  TrustedContact,
  VoiceNoteMeta,
} from './types';
import {
  extractMedicineHints,
  formatEmergencySms,
  PRACTICE_CASH_SAMPLE_RESULT,
  PRACTICE_MEDICINE_SAMPLE_TEXT,
  splitReadableLines,
} from './scanRules';

const STORAGE_KEYS = {
  settings: 'netra_saathi.settings.v2',
  contacts: 'netra_saathi.contacts.v1',
  reminders: 'netra_saathi.reminders.v1',
  voiceNotes: 'netra_saathi.voice_notes_meta.v1',
} as const;

const AUDIO_DB_NAME = 'netra_saathi_audio';
const AUDIO_STORE_NAME = 'notes';

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  demoMode: true,
  textScale: 'normal',
  highContrast: true,
  speechRate: 0.95,
  autoSpeak: false,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

// Local persistence (mirrors Android LocalStore.java)
export function loadSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {}) };
}

export function saveSettings(settings: AppSettings): void {
  writeJson(STORAGE_KEYS.settings, settings);
}

export function loadContacts(): TrustedContact[] {
  return readJson<TrustedContact[]>(STORAGE_KEYS.contacts, []);
}

export function saveContacts(contacts: TrustedContact[]): void {
  writeJson(STORAGE_KEYS.contacts, contacts);
}

export function loadReminders(): ReminderItem[] {
  return readJson<ReminderItem[]>(STORAGE_KEYS.reminders, []);
}

export function saveReminders(reminders: ReminderItem[]): void {
  writeJson(STORAGE_KEYS.reminders, reminders);
}

export function loadVoiceNoteMeta(): VoiceNoteMeta[] {
  return readJson<VoiceNoteMeta[]>(STORAGE_KEYS.voiceNotes, []);
}

export function saveVoiceNoteMeta(notes: VoiceNoteMeta[]): void {
  writeJson(STORAGE_KEYS.voiceNotes, notes);
}

// IndexedDB storage for offline private voice recordings (mirrors app-private AAC files)
function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open audio database'));
  });
}

export async function saveVoiceBlob(id: string, blob: Blob): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save recording'));
  });
}

export async function getVoiceBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteVoiceBlob(id: string): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore delete failures if DB unavailable
  }
}

// Speech Synthesis (TTS) with honest voice-availability check
const LANG_LOCALE_MAP: Record<LanguageCode, string[]> = {
  en: ['en-IN', 'en-GB', 'en-US', 'en'],
  hi: ['hi-IN', 'hi'],
  or: ['or-IN', 'or', 'hi-IN'],
};

export interface SpeechSupportInfo {
  supported: boolean;
  hasMatchingVoice: boolean;
  voiceName: string | null;
}

export function getSpeechSupport(lang: LanguageCode): SpeechSupportInfo {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, hasMatchingVoice: false, voiceName: null };
  }
  const voices = window.speechSynthesis.getVoices();
  const preferred = LANG_LOCALE_MAP[lang];
  for (const code of preferred) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()));
    if (match) {
      const isExactOrPreferred =
        lang !== 'or' || match.lang.toLowerCase().startsWith('or');
      return {
        supported: true,
        hasMatchingVoice: isExactOrPreferred,
        voiceName: match.name,
      };
    }
  }
  return {
    supported: true,
    hasMatchingVoice: false,
    voiceName: null,
  };
}

export function speakText(
  text: string,
  lang: LanguageCode,
  rate = 0.95,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const preferred = LANG_LOCALE_MAP[lang];
    let selectedVoice: SpeechSynthesisVoice | undefined;
    for (const code of preferred) {
      selectedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()));
      if (selectedVoice) break;
    }
    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
    } else {
      utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'or' ? 'or-IN' : 'en-IN';
    }
    utterance.rate = Math.min(1.5, Math.max(0.6, rate));
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function pauseSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// Browser SpeechRecognition support
type SpeechRecognitionCtor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult:
    | ((event: {
        results: ArrayLike<{ 0: { transcript: string }; isFinal?: boolean }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, SpeechRecognitionCtor | undefined>;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// Location helper for live emergency alerts (never called in Demo Mode)
export function getCurrentLocation(timeoutMs = 8000): Promise<GeoCoords | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: new Date(pos.timestamp).toISOString(),
        });
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 }
    );
  });
}

// Emergency dispatch bridge (mirrors MainActivity.java SMS + dialer contract)
export async function dispatchEmergencyAlert(
  contacts: TrustedContact[],
  demoMode: boolean
): Promise<{ coords: GeoCoords | null; results: EmergencyRecipientStatus[]; smsBody: string }> {
  const now = new Date().toISOString();

  if (demoMode) {
    const smsBody = formatEmergencySms(contacts[0]?.name || 'Trusted Contact', null, true);
    const results: EmergencyRecipientStatus[] = contacts.map((contact) => ({
      contactId: contact.id,
      name: contact.name,
      phone: contact.phone,
      status: 'simulated',
      detail: 'Simulated alert only. No location request, SMS, or phone call was triggered.',
      timestamp: now,
    }));
    return { coords: null, results, smsBody };
  }

  const coords = await getCurrentLocation(8000);
  const smsBody = formatEmergencySms(contacts[0]?.name || 'Trusted Contact', coords, false);

  // Check if running inside native Android WebView bridge
  const nativeBridge = (window as unknown as {
    NetraSaathiNative?: {
      sendEmergencySms?: (phone: string, body: string) => Promise<{ ok: boolean; detail: string }>;
    };
  }).NetraSaathiNative;

  const results: EmergencyRecipientStatus[] = [];
  for (const contact of contacts) {
    if (nativeBridge?.sendEmergencySms) {
      try {
        const res = await nativeBridge.sendEmergencySms(contact.phone, smsBody);
        results.push({
          contactId: contact.id,
          name: contact.name,
          phone: contact.phone,
          status: res.ok ? 'sent' : 'failed',
          detail: res.detail,
          timestamp: new Date().toISOString(),
        });
      } catch {
        results.push({
          contactId: contact.id,
          name: contact.name,
          phone: contact.phone,
          status: 'failed',
          detail: 'Device messaging bridge returned an error.',
          timestamp: new Date().toISOString(),
        });
      }
    } else {
      results.push({
        contactId: contact.id,
        name: contact.name,
        phone: contact.phone,
        status: 'prepared',
        detail: 'Ready to send via your device SMS app (web browsers cannot send background SMS silently).',
        timestamp: new Date().toISOString(),
      });
    }
  }

  return { coords, results, smsBody };
}

export function buildSmsHref(phones: string[], body: string): string {
  const cleaned = phones.map((p) => p.replace(/[^\d+]/g, '')).filter(Boolean).join(',');
  return `sms:${cleaned}?body=${encodeURIComponent(body)}`;
}

export function buildTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

// Notification helper for reminders
export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  return await Notification.requestPermission();
}

export function showLocalNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}

// Practice sample generators (clearly labelled, offline, zero network)
export function getPracticeReadResult(mode: ReadMode): ReadScanResult {
  if (mode === 'medicine') {
    const rawText = PRACTICE_MEDICINE_SAMPLE_TEXT;
    return {
      mode: 'medicine',
      source: 'practice',
      rawText,
      lines: splitReadableLines(rawText),
      medicine: extractMedicineHints(rawText),
      scannedAt: new Date().toISOString(),
    };
  }
  const rawText = [
    'PRACTICE SAMPLE — PRINTED NOTICE',
    'Primary Health Centre, Ward 4',
    'General check-up hours: Monday to Saturday',
    '9:00 AM to 1:00 PM',
    'Bring your health card if available.',
  ].join('\n');
  return {
    mode: 'text',
    source: 'practice',
    rawText,
    lines: splitReadableLines(rawText),
    scannedAt: new Date().toISOString(),
  };
}

export function getPracticeCashResult(): CashScanResult {
  return {
    source: 'practice',
    method: 'practice',
    accepted: true,
    denomination: PRACTICE_CASH_SAMPLE_RESULT.denomination,
    topProbability: null,
    margin: null,
    reason: 'Simulated ₹100 practice sample. This is not evidence of real banknote recognition accuracy.',
    rawText: PRACTICE_CASH_SAMPLE_RESULT.rawText,
    scannedAt: new Date().toISOString(),
  };
}

export interface ServerHealth {
  ok: boolean;
  service?: string;
  scanAvailable: boolean;
}

export async function checkServerHealth(): Promise<ServerHealth> {
  try {
    const response = await fetch('/api/health');
    if (!response.ok) {
      return { ok: false, scanAvailable: false };
    }
    const payload = (await response.json()) as Partial<ServerHealth>;
    return {
      ok: Boolean(payload.ok),
      service: payload.service,
      scanAvailable: Boolean(payload.scanAvailable),
    };
  } catch {
    return { ok: false, scanAvailable: false };
  }
}

// Real backend API scan calls (server-side processing via Express /api/scan/*)
export async function scanReadImage(
  imageDataUrl: string,
  mode: ReadMode,
  source: 'camera' | 'upload'
): Promise<ReadScanResult> {
  const response = await fetch('/api/scan/read', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl, mode, source }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || 'Could not read image text. Please try again.');
  }
  return payload as ReadScanResult;
}

export async function scanCashImage(
  imageDataUrl: string,
  source: 'camera' | 'upload'
): Promise<CashScanResult> {
  const response = await fetch('/api/scan/cash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl, source }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || 'Could not identify banknote. Please try again.');
  }
  return payload as CashScanResult;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}
