import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [isListening, setIsListening] = useState(false);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const upPressTimesRef = useRef<number[]>([]);
  const t = STRINGS[settings.language];
  const voiceSupported = Boolean(getSpeechRecognitionCtor());

  // Sync theme and text scale to <html>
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

  const speak = useCallback(
    (text: string) => {
      setLastSpoken(text);
      speakText(text, settings.language, settings.speechRate);
    },
    [settings.language, settings.speechRate]
  );

  // Foreground triple ArrowUp / VolumeUp emergency shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'AudioVolumeUp') {
        const now = Date.now();
        const recent = upPressTimesRef.current.filter((ts) => now - ts < 1600);
        recent.push(now);
        upPressTimesRef.current = recent;
        if (recent.length >= 3) {
          upPressTimesRef.current = [];
          setActiveTab('emergency');
          speak(STRINGS[settings.language].emergencyHeading);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.language, speak]);

  // Foreground reminder check (every 20 seconds)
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
            speak(`Reminder: ${item.title}`);
            return { ...item, notified: true };
          }
          return item;
        });
        return changed ? next : prev;
      });
    }, 20000);
    return () => window.clearInterval(interval);
  }, [speak]);

  const handleNavigate = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeLanguage = (language: LanguageCode) => {
    setSettings((prev) => ({ ...prev, language }));
    const nextStrings = STRINGS[language];
    setLastSpoken(nextStrings.tagline);
    speakText(nextStrings.brand, language, settings.speechRate);
  };

  const handleStartVoiceCommand = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    stopSpeech();
    try {
      const rec = new Ctor();
      rec.lang = settings.language === 'hi' ? 'hi-IN' : settings.language === 'or' ? 'or-IN' : 'en-IN';
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        const action = parseVoiceCommand(transcript, settings.language);
        if (action.type === 'navigate') {
          handleNavigate(action.tab);
          speak(`Opening ${action.tab}`);
        } else if (action.type === 'read_mode') {
          setReadMode(action.mode);
          handleNavigate('read');
          speak(t.modeMedicine);
        } else if (action.type === 'stop') {
          stopSpeech();
        } else if (action.type === 'pause') {
          pauseSpeech();
        } else if (action.type === 'resume') {
          resumeSpeech();
        } else if (action.type === 'repeat' && lastSpoken) {
          speak(lastSpoken);
        } else {
          setLastSpoken(`Unrecognized command: "${transcript}". ${t.voiceHint}`);
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleStopVoiceCommand = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col">
      <TopNav activeTab={activeTab} onNavigate={handleNavigate} t={t} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-10">
        {activeTab === 'home' && (
          <HomeView
            t={t}
            settings={settings}
            onNavigate={handleNavigate}
            onChangeLanguage={handleChangeLanguage}
            isListening={isListening}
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
            onAddReminder={(item) => setReminders((prev) => [item, ...prev])}
            onToggleReminder={(id) =>
              setReminders((prev) =>
                prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
              )
            }
            onDeleteReminder={(id) => setReminders((prev) => prev.filter((r) => r.id !== id))}
            voiceNotes={voiceNotes}
            onAddVoiceNote={(note) => setVoiceNotes((prev) => [note, ...prev])}
            onDeleteVoiceNote={(id) => setVoiceNotes((prev) => prev.filter((n) => n.id !== id))}
            onSpeak={speak}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            t={t}
            settings={settings}
            onUpdateSettings={setSettings}
            contacts={contacts}
            onAddContact={(contact) => setContacts((prev) => [...prev, contact])}
            onDeleteContact={(id) => setContacts((prev) => prev.filter((c) => c.id !== id))}
            onSpeak={speak}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-[var(--color-hairline)] bg-[var(--color-canvas)]">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
          <span>{t.brand} · {t.tagline}</span>
          <span>Offline-first prototype · Practice samples clearly labelled · Not a clinical or emergency service</span>
        </div>
      </footer>
    </div>
  );
}
