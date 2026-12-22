import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Play, Trash2, Check, Bell, Calendar } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { ReminderItem, VoiceNoteMeta } from '../lib/types';
import {
  deleteVoiceBlob,
  getVoiceBlob,
  requestNotificationPermission,
  saveVoiceBlob,
} from '../lib/deviceBridge';

interface RememberViewProps {
  t: AppStrings;
  reminders: ReminderItem[];
  onAddReminder: (reminder: ReminderItem) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  voiceNotes: VoiceNoteMeta[];
  onAddVoiceNote: (note: VoiceNoteMeta) => void;
  onDeleteVoiceNote: (id: string) => void;
  onSpeak: (text: string) => void;
}

const MAX_RECORDING_SECONDS = 60;

export function RememberView({
  t,
  reminders,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  voiceNotes,
  onAddVoiceNote,
  onDeleteVoiceNote,
  onSpeak,
}: RememberViewProps) {
  const [subTab, setSubTab] = useState<'reminders' | 'notes'>('reminders');

  // Voice note state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [noteTitle, setNoteTitle] = useState('');
  const [recordError, setRecordError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  // Reminder form state
  const defaultDateTime = () => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [remTitle, setRemTitle] = useState('');
  const [remTime, setRemTime] = useState(defaultDateTime);
  const [remCategory, setRemCategory] = useState<ReminderItem['category']>('appointment');
  const [remError, setRemError] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string>('');

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setRecordError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordError('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const durationSec = Math.max(1, Math.min(MAX_RECORDING_SECONDS, Math.round((Date.now() - startedAt) / 1000)));
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const id = `note-${Date.now()}`;
        const finalTitle = noteTitle.trim() || `Voice note ${voiceNotes.length + 1}`;

        void saveVoiceBlob(id, blob)
          .then(() => {
            onAddVoiceNote({
              id,
              title: finalTitle,
              durationSec,
              createdAt: new Date().toISOString(),
              mimeType,
              sizeBytes: blob.size,
            });
            setNoteTitle('');
            onSpeak(`Saved voice note: ${finalTitle}`);
          })
          .catch(() => {
            setRecordError('Could not save audio on this device.');
          });
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setElapsedSec(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => {
          if (prev + 1 >= MAX_RECORDING_SECONDS) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setRecordError('Microphone permission was denied or no microphone was found.');
    }
  };

  const handlePlayNote = async (note: VoiceNoteMeta) => {
    if (playingId === note.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    const blob = await getVoiceBlob(note.id);
    if (!blob) {
      setRecordError('Audio data for this note could not be loaded.');
      return;
    }
    if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
    const url = URL.createObjectURL(blob);
    activeUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => {
      setPlayingId(null);
      setRecordError('Could not play back this audio format.');
    };
    setPlayingId(note.id);
    void audio.play();
  };

  const handleDeleteNote = (id: string) => {
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
    }
    void deleteVoiceBlob(id);
    onDeleteVoiceNote(id);
  };

  const applyPreset = (title: string, category: ReminderItem['category'], offsetMinutes: number) => {
    setRemTitle(title);
    setRemCategory(category);
    const d = new Date(Date.now() + offsetMinutes * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    setRemTime(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
    setRemError(null);
  };

  const handleReminderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRemError(null);
    const trimmed = remTitle.trim();
    if (!trimmed) {
      setRemError('Please enter a reminder title.');
      return;
    }
    const parsedDate = new Date(remTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setRemError('Please choose a valid date and time.');
      return;
    }
    const item: ReminderItem = {
      id: `rem-${Date.now()}`,
      title: trimmed,
      scheduledAt: parsedDate.toISOString(),
      category: remCategory,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    onAddReminder(item);
    setRemTitle('');
    onSpeak(`Reminder saved: ${trimmed}`);
  };

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(
      res === 'granted'
        ? 'Browser notifications enabled.'
        : res === 'denied'
          ? 'Notifications blocked in browser settings.'
          : 'Notifications are not supported in this browser.'
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
            {t.rememberHeading}
          </h1>
          <p className="text-base text-[var(--color-ink-muted)]">
            {t.recordLimitTip}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[var(--color-surface-muted)] rounded-2xl shrink-0" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'reminders'}
            onClick={() => setSubTab('reminders')}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              subTab === 'reminders'
                ? 'bg-[var(--color-surface)] text-[var(--color-banyan)] shadow-sm'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.remindersTab}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'notes'}
            onClick={() => setSubTab('notes')}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              subTab === 'notes'
                ? 'bg-[var(--color-surface)] text-[var(--color-banyan)] shadow-sm'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.voiceNotesTab}</span>
          </button>
        </div>
      </div>

      {subTab === 'reminders' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleReminderSubmit}
            className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              {t.reminderAddTitle}
            </h2>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--color-ink-muted)]">{t.reminderPresets}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('Clinic appointment', 'appointment', 120)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-ink)] text-sm font-medium hover:bg-[var(--color-hairline)]/60 cursor-pointer"
                >
                  Clinic visit (+2h)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('Evening medicine check', 'medicine', 360)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-ink)] text-sm font-medium hover:bg-[var(--color-hairline)]/60 cursor-pointer"
                >
                  Medicine check (+6h)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('Call family member', 'personal', 60)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-ink)] text-sm font-medium hover:bg-[var(--color-hairline)]/60 cursor-pointer"
                >
                  Call family (+1h)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rem-title" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.reminderTitleLabel}
              </label>
              <input
                id="rem-title"
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="e.g. Health centre follow-up"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rem-time" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.reminderTimeLabel}
              </label>
              <input
                id="rem-time"
                type="datetime-local"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rem-category" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.reminderCategoryLabel}
              </label>
              <select
                id="rem-category"
                value={remCategory}
                onChange={(e) => setRemCategory(e.target.value as ReminderItem['category'])}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base"
              >
                <option value="appointment">Appointment</option>
                <option value="medicine">Medicine check</option>
                <option value="personal">Personal</option>
              </select>
            </div>

            {remError && (
              <p className="text-sm font-semibold text-[var(--color-crimson)]" role="alert">
                {remError}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--color-banyan)] text-white hover:bg-[var(--color-banyan-hover)] font-semibold text-base cursor-pointer transition-colors"
            >
              {t.reminderAddBtn}
            </button>

            <div className="pt-3 border-t border-[var(--color-hairline)] space-y-2">
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="min-h-[44px] text-sm font-semibold text-[var(--color-banyan)] hover:underline flex items-center gap-2 cursor-pointer"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Enable spoken & browser alerts</span>
              </button>
              {notifStatus && (
                <p className="text-xs text-[var(--color-ink-muted)]">{notifStatus}</p>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              {t.remindersTab} ({reminders.length})
            </h2>

            {reminders.length === 0 ? (
              <p className="py-10 text-base text-[var(--color-ink-muted)]">
                {t.reminderEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-hairline)]">
                {reminders.map((item) => {
                  const when = new Date(item.scheduledAt);
                  const whenText = Number.isNaN(when.getTime())
                    ? item.scheduledAt
                    : when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
                  return (
                    <li key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className={`text-base font-semibold ${item.completed ? 'line-through text-[var(--color-ink-muted)]' : 'text-[var(--color-ink)]'}`}>
                          {item.title}
                        </p>
                        <p className="text-sm text-[var(--color-ink-muted)] tabular-nums">
                          {item.category} · {whenText}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSpeak(`${item.title}. ${whenText}`)}
                          aria-label={`Read reminder '${item.title}' aloud`}
                          className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] flex items-center justify-center cursor-pointer"
                        >
                          <Play className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleReminder(item.id)}
                          aria-label={item.completed ? `Reopen '${item.title}'` : `Mark '${item.title}' done`}
                          className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border flex items-center justify-center cursor-pointer ${
                            item.completed
                              ? 'bg-[var(--color-banyan-soft)] border-[var(--color-banyan)] text-[var(--color-banyan)]'
                              : 'border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
                          }`}
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReminder(item.id)}
                          aria-label={`Delete reminder '${item.title}'`}
                          className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[var(--color-hairline)] text-[var(--color-crimson)] hover:bg-[var(--color-crimson-soft)] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              {t.voiceNotesTab}
            </h2>
            <div className="space-y-1.5">
              <label htmlFor="voice-note-title" className="block text-sm font-semibold text-[var(--color-ink)]">
                {t.recordNoteTitlePlaceholder}
              </label>
              <input
                id="voice-note-title"
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                disabled={isRecording}
                placeholder="e.g. Grocery list"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base"
              />
            </div>

            <button
              type="button"
              onClick={isRecording ? stopRecording : () => void startRecording()}
              className={`w-full min-h-[60px] px-5 py-3 rounded-2xl text-white font-semibold text-base flex items-center justify-center gap-3 cursor-pointer transition-colors ${
                isRecording
                  ? 'bg-[var(--color-crimson)] hover:bg-[var(--color-crimson-hover)]'
                  : 'bg-[var(--color-banyan)] hover:bg-[var(--color-banyan-hover)]'
              }`}
            >
              {isRecording ? <Square className="w-5 h-5 shrink-0" aria-hidden="true" /> : <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />}
              <span>
                {isRecording ? `${t.recordStop} (${elapsedSec}s / 60s)` : t.recordStart}
              </span>
            </button>

            {recordError && (
              <p className="text-sm font-semibold text-[var(--color-crimson)]" role="alert">
                {recordError}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-hairline)] rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              Saved recordings ({voiceNotes.length})
            </h2>

            {voiceNotes.length === 0 ? (
              <p className="py-10 text-base text-[var(--color-ink-muted)]">
                {t.recordNoNotes}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-hairline)]">
                {voiceNotes.map((note) => {
                  const playing = playingId === note.id;
                  return (
                    <li key={note.id} className="py-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[var(--color-ink)] truncate">
                          {note.title}
                        </p>
                        <p className="text-sm text-[var(--color-ink-muted)] tabular-nums">
                          {note.durationSec}s · {new Date(note.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handlePlayNote(note)}
                          className="min-h-[44px] px-4 rounded-xl bg-[var(--color-banyan-soft)] text-[var(--color-banyan)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          {playing ? <Square className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
                          <span>{playing ? t.stopLabel : t.playLabel}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          aria-label={`Delete voice note '${note.title}'`}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--color-hairline)] text-[var(--color-crimson)] hover:bg-[var(--color-crimson-soft)] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
