import { useCallback, useEffect, useRef, useState } from 'react';
import { Settings, Sun, Moon } from 'lucide-react';
import { TopNav } from './components/TopNav';
import { HomeView } from './components/HomeView';
import { ReadView } from './components/ReadView';
import { CashView } from './components/CashView';
import { EmergencyView } from './components/EmergencyView';
import { RememberView } from './components/RememberView';
import { SettingsView } from './components/SettingsView';
import { STRINGS } from './lib/strings';
import { parseVoiceCommand } from './lib/scanRules';
import {
  getSpeechRecognitionCtor,
  loadContacts,
  loadReminders,
  loadSettings,
  loadVoiceNoteMeta,
  pauseSpeech,
  resumeSpeech,
  saveContacts,
  saveReminders,
  saveSettings,
  saveVoiceNoteMeta,
  showLocalNotification,
  speakText,
  stopSpeech,
} from './lib/deviceBridge';
import type {
  AppSettings,
  AppTab,
  LanguageCode,
  ReadMode,
  ReminderItem,
  TrustedContact,
  VoiceNoteMeta,
} from './lib/types';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [contacts, setContacts] = useState<TrustedContact[]>(() => loadContacts());
  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadReminders());
  const [voiceNotes, setVoiceNotes] = useState<VoiceNoteMeta[]>(() => loadVoiceNoteMeta());

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [readMode, setReadMode] = useState<ReadMode>('text');
  const [lastSpoken, setLastSpoken] = useState<string>('');
  const [announcement, setAnnouncement] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const upPressTimesRef = useRef<number[]>([]);
  const mainRef = useRef<HTMLElement>(null);
  const hasNavigatedRef = useRef(false);

  const t = STRINGS[settings.language];
  const voiceSupported = Boolean(getSpeechRecognitionCtor());

  // Sync theme, text scale, and document language to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.highContrast);
    root.setAttribute('data-text-scale', settings.textScale);
    root.setAttribute('lang', settings.language);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveContacts(contacts);
  }, [contacts]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  useEffect(() => {
    saveVoiceNoteMeta(voiceNotes);
  }, [voiceNotes]);

  // Update page title and move focus to H1 on page change
  useEffect(() => {
    const titleMap: Record<AppTab, string> = {
      home: `${t.brand} — ${t.tagline}`,
      read: `${t.readTitle} — ${t.brand}`,
      cash: `${t.cashHeading} — ${t.brand}`,
      emergency: `${t.emergencyHeading} — ${t.brand}`,
      remember: `${t.rememberHeading} — ${t.brand}`,
      settings: `${t.settingsHeading} — ${t.brand}`,
    };
    document.title = titleMap[activeTab];

    if (hasNavigatedRef.current) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'auto' });

      const frame = window.requestAnimationFrame(() => {
        const heading = mainRef.current?.querySelector('h1');
        if (heading instanceof HTMLElement) {
          heading.focus({ preventScroll: true });
          setAnnouncement(`${heading.textContent || activeTab} page opened.`);
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [activeTab, t]);

  const speak = useCallback(
    (text: string) => {
      setLastSpoken(text);
      speakText(text, settings.language, settings.speechRate);
    },
    [settings.language, settings.speechRate]
  );

  const handleNavigate = useCallback((tab: AppTab) => {
    hasNavigatedRef.current = true;
    setActiveTab(tab);
  }, []);

  // Foreground triple ArrowUp / VolumeUp emergency shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'AudioVolumeUp') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
          return;
        }
        const now = Date.now();
        const recent = upPressTimesRef.current.filter((ts) => now - ts < 1600);
        recent.push(now);
        upPressTimesRef.current = recent;
        if (recent.length >= 3) {
          upPressTimesRef.current = [];
          handleNavigate('emergency');
          setAnnouncement(STRINGS[settings.language].emergencyHeading);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.language, handleNavigate]);

  // Foreground reminder check (announces via live region; only speaks aloud if autoSpeak enabled)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setReminders((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          if (item.completed || item.notified) return item;
          const due = new Date(item.scheduledAt).getTime();
          if (!Number.isNaN(due) && due <= now) {
            changed = true;
            showLocalNotification('Netra Saathi Reminder', item.title);
            setAnnouncement(`Reminder due: ${item.title}`);
            if (settings.autoSpeak) {
              speak(`Reminder: ${item.title}`);
            }
            return { ...item, notified: true };
          }
          return item;
        });
        return changed ? next : prev;
      });
    }, 20000);
    return () => window.clearInterval(interval);
  }, [speak, settings.autoSpeak]);

  const handleChangeLanguage = (language: LanguageCode) => {
    setSettings((prev) => ({ ...prev, language }));
    const nextStrings = STRINGS[language];
    setLastSpoken(nextStrings.tagline);
    setAnnouncement(`Language changed to ${language === 'hi' ? 'Hindi' : language === 'or' ? 'Odia' : 'English'}.`);
  };

  const handleStartVoiceCommand = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    stopSpeech();
    try {
      const rec = new Ctor();
      rec.lang = settings.language === 'hi' ? 'hi-IN' : settings.language === 'or' ? 'or-IN' : 'en-IN';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const results = event.results;
        if (!results || results.length === 0) return;
        let combined = '';
        let latestFinal = false;
        for (let i = 0; i < results.length; i++) {
          const item = results[i];
          const text = item?.[0]?.transcript || '';
          if (text) combined += (combined ? ' ' : '') + text.trim();
          if (i === results.length - 1) {
            latestFinal = item?.isFinal !== false;
          }
        }
        setInterimTranscript(combined);
        if (!latestFinal) return;

        const action = parseVoiceCommand(combined, settings.language);
        if (action.type === 'navigate') {
          handleNavigate(action.tab);
        } else if (action.type === 'read_mode') {
          setReadMode(action.mode);
          handleNavigate('read');
        } else if (action.type === 'stop') {
          stopSpeech();
          setAnnouncement('Speech stopped.');
        } else if (action.type === 'pause') {
          pauseSpeech();
          setAnnouncement('Speech paused.');
        } else if (action.type === 'resume') {
          resumeSpeech();
          setAnnouncement('Speech resumed.');
        } else if (action.type === 'repeat' && lastSpoken) {
          speak(lastSpoken);
        } else {
          setLastSpoken(`Unrecognized command: "${combined}". ${t.voiceHint}`);
        }
      };
      rec.onerror = (event) => {
        setIsListening(false);
        setInterimTranscript('');
        recognitionRef.current = null;
        const code = event?.error || '';
        let msg = '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          msg = 'Microphone permission was denied. Allow microphone access to use voice commands.';
        } else if (code === 'audio-capture') {
          msg = 'No microphone was found on this device. You can use the touch buttons directly.';
        } else if (code === 'no-speech') {
          msg = 'No speech was detected. Tap Voice command to try again.';
        } else if (code === 'network') {
          msg = 'Voice recognition needs a network connection. All touch controls still work.';
        }
        if (msg) {
          setLastSpoken(msg);
          setAnnouncement(msg);
        }
      };
      rec.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        recognitionRef.current = null;
      };
      recognitionRef.current?.stop();
      recognitionRef.current = rec;
      setInterimTranscript('');
      setIsListening(true);
      setAnnouncement(t.voiceListening);
      rec.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setInterimTranscript('');
      const msg = 'Voice recognition could not start. Please try again or use the touch buttons.';
      setLastSpoken(msg);
      setAnnouncement(msg);
    }
  };

  const handleStopVoiceCommand = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
    setInterimTranscript('');
    setAnnouncement('Voice listening stopped.');
  };

  useEffect(() => {
    if (activeTab !== 'home' && isListening) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setIsListening(false);
      setInterimTranscript('');
    }
  }, [activeTab, isListening]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, []);

  const toggleTheme = () => {
    setSettings((prev) => {
      const nextDark = !prev.highContrast;
      setAnnouncement(nextDark ? 'High-contrast dark theme active.' : 'Light theme active.');
      return { ...prev, highContrast: nextDark };
    });
  };

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col">
      {/* 1. First element on every page: Skip to main content link */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Global screen-reader live region for route and status announcements */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* 2. Header with up to 4 navigation links */}
      <TopNav activeTab={activeTab} onNavigate={handleNavigate} t={t} />

      {/* 3 & 4. Single-column main content (max 720px), starting with one H1 */}
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="ns-shell-pad flex-1 w-full max-w-[720px] mx-auto px-5 py-8 space-y-8 focus:outline-none"
      >
        {activeTab === 'home' && (
          <HomeView
            t={t}
            settings={settings}
            onNavigate={handleNavigate}
            onChangeLanguage={handleChangeLanguage}
            isListening={isListening}
            interimTranscript={interimTranscript}
            voiceSupported={voiceSupported}
            onStartVoiceCommand={handleStartVoiceCommand}
            onStopVoiceCommand={handleStopVoiceCommand}
            onStopSpeech={stopSpeech}
            lastSpokenFeedback={lastSpoken}
            contactCount={contacts.length}
            reminderCount={reminders.filter((r) => !r.completed).length}
            noteCount={voiceNotes.length}
          />
        )}

        {activeTab === 'read' && (
          <ReadView
            t={t}
            mode={readMode}
            onModeChange={setReadMode}
            onSpeak={speak}
            onPauseSpeech={pauseSpeech}
            onResumeSpeech={resumeSpeech}
            onStopSpeech={stopSpeech}
            autoSpeak={settings.autoSpeak}
          />
        )}

        {activeTab === 'cash' && (
          <CashView t={t} onSpeak={speak} autoSpeak={settings.autoSpeak} />
        )}

        {activeTab === 'emergency' && (
          <EmergencyView
            t={t}
            demoMode={settings.demoMode}
            contacts={contacts}
            onOpenSettings={() => handleNavigate('settings')}
            onSpeak={speak}
          />
        )}

        {activeTab === 'remember' && (
          <RememberView
            t={t}
            reminders={reminders}
            onAddReminder={(item) => {
              setReminders((prev) => [item, ...prev]);
              setAnnouncement(`Reminder saved: ${item.title}`);
            }}
            onToggleReminder={(id) =>
              setReminders((prev) =>
                prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
              )
            }
            onDeleteReminder={(id) => {
              setReminders((prev) => prev.filter((r) => r.id !== id));
              setAnnouncement('Reminder deleted.');
            }}
            voiceNotes={voiceNotes}
            onAddVoiceNote={(note) => {
              setVoiceNotes((prev) => [note, ...prev]);
              setAnnouncement(`Voice note saved: ${note.title}`);
            }}
            onDeleteVoiceNote={(id) => {
              setVoiceNotes((prev) => prev.filter((n) => n.id !== id));
              setAnnouncement('Voice note deleted.');
            }}
            onSpeak={speak}
            autoSpeak={settings.autoSpeak}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            t={t}
            settings={settings}
            onUpdateSettings={setSettings}
            contacts={contacts}
            onAddContact={(contact) => {
              setContacts((prev) => [...prev, contact]);
              setAnnouncement(`Added trusted contact ${contact.name}`);
            }}
            onDeleteContact={(id) => {
              setContacts((prev) => prev.filter((c) => c.id !== id));
              setAnnouncement('Trusted contact removed.');
            }}
            onSpeak={speak}
          />
        )}
      </main>

      {/* 5. Footer visible on every page with quick theme & settings access */}
      <footer className="border-t-2 border-[var(--color-hairline)] bg-[var(--color-canvas)]">
        <div className="ns-shell-pad w-full max-w-[720px] mx-auto px-5 py-6 space-y-5">
          <div className="grid grid-cols-1 gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              className={`ns-btn w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'settings'
                  ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
                  : 'ns-btn-secondary bg-[var(--color-canvas)] border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t.navSettings}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={!settings.highContrast}
              className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-3 rounded-[0.8rem] border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {settings.highContrast ? (
                <>
                  <Sun className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Switch to light theme</span>
                </>
              ) : (
                <>
                  <Moon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Switch to dark theme</span>
                </>
              )}
            </button>
          </div>

          <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
            {t.brand} · {t.tagline}. Practice samples are clearly labelled. Not a clinical or emergency service.
          </p>
        </div>
      </footer>
    </div>
  );
}
