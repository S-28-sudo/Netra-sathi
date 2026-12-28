import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Play, Trash2, Check, Bell, Calendar, AlertTriangle } from 'lucide-react';
import type { AppStrings } from '../lib/strings';
import type { ReminderItem, VoiceNoteMeta } from '../lib/types';
import { AudioWaveform } from './AudioWaveform';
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
  autoSpeak: boolean;
}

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
  autoSpeak,
}: RememberViewProps) {
  const [subTab, setSubTab] = useState<'reminders' | 'notes'>('reminders');

  // Voice note state (no forced recording time limit)
  const [isRecording, setIsRecording] = useState(false);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [noteTitle, setNoteTitle] = useState('');
  const [recordError, setRecordError] = useState<string | null>(null);
  const [recordStatus, setRecordStatus] = useState<string>('');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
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
  const [remStatus, setRemStatus] = useState<string>('');
  const [notifStatus, setNotifStatus] = useState<string>('');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
      if (audioRef.current) audioRef.current.pause();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {
          // Already stopped
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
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
    streamRef.current = null;
    setActiveStream(null);
    setIsRecording(false);
    setRecordStatus('Saving voice note…');
  };

  const startRecording = async () => {
    setRecordError(null);
    setRecordStatus('');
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
        streamRef.current = null;
        if (!mountedRef.current) return;
        setActiveStream(null);
        const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const id = `note-${Date.now()}`;
        const finalTitle = noteTitle.trim() || `Voice note ${voiceNotes.length + 1}`;

        void saveVoiceBlob(id, blob)
          .then(() => {
            if (!mountedRef.current) return;
            onAddVoiceNote({
              id,
              title: finalTitle,
              durationSec,
              createdAt: new Date().toISOString(),
              mimeType,
              sizeBytes: blob.size,
            });
            setNoteTitle('');
            setRecordStatus(`Saved voice note "${finalTitle}" (${durationSec} seconds).`);
            if (autoSpeak) onSpeak(`Saved voice note: ${finalTitle}`);
          })
          .catch(() => {
            if (!mountedRef.current) return;
            setRecordError('Could not save audio on this device.');
            setRecordStatus('');
          });
      };

      mediaRecorderRef.current = recorder;
      streamRef.current = stream;
      recorder.start();
      setActiveStream(stream);
      setElapsedSec(0);
      setIsRecording(true);
      setRecordStatus('Recording started. Press Stop recording whenever you are finished.');
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setRecordError('Microphone permission was denied or no microphone was found.');
    }
  };

  const handlePlayNote = async (note: VoiceNoteMeta) => {
    setRecordError(null);
    if (playingId === note.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      setRecordStatus(`Stopped "${note.title}".`);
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
    audio.onended = () => {
      setPlayingId(null);
      setRecordStatus(`Finished playing "${note.title}".`);
    };
    audio.onerror = () => {
      setPlayingId(null);
      setRecordError('Could not play back this audio format.');
    };
    setPlayingId(note.id);
    setRecordStatus(`Playing "${note.title}".`);
    void audio.play();
  };

  const handleDeleteNote = (id: string, title: string) => {
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
    }
    void deleteVoiceBlob(id);
    onDeleteVoiceNote(id);
    setRecordStatus(`Deleted voice note "${title}".`);
  };

  const applyPreset = (title: string, category: ReminderItem['category'], offsetMinutes: number) => {
    setRemTitle(title);
    setRemCategory(category);
    const d = new Date(Date.now() + offsetMinutes * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    setRemTime(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
    setRemError(null);
    setRemStatus(`Preset loaded: ${title}.`);
  };

  const handleReminderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRemError(null);
    setRemStatus('');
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
    setRemStatus(`Reminder saved: "${trimmed}".`);
    if (autoSpeak) onSpeak(`Reminder saved: ${trimmed}`);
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
      <div className="space-y-3">
        <h1 tabIndex={-1} className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[var(--color-ink)]">
          {t.rememberHeading}
        </h1>
        <p className="text-base text-[var(--color-ink-muted)] leading-relaxed">
          All reminders and voice recordings stay privately on this device. No recording time limit.
        </p>
      </div>

      {/* Mode switcher with aria-pressed + icon + underline */}
      <div role="group" aria-label="Reminders or voice notes" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          aria-pressed={subTab === 'reminders'}
          onClick={() => setSubTab('reminders')}
          className={`ns-btn w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            subTab === 'reminders'
              ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
              : 'ns-btn-secondary bg-[var(--color-surface)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
          }`}
        >
          {subTab === 'reminders' && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
          <Calendar className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{t.remindersTab}</span>
        </button>

        <button
          type="button"
          aria-pressed={subTab === 'notes'}
          onClick={() => setSubTab('notes')}
          className={`ns-btn w-full min-h-[56px] px-5 py-3 rounded-[0.8rem] border-2 text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            subTab === 'notes'
              ? 'ns-btn-selected bg-[var(--color-surface-muted)] border-[var(--color-focus)] text-[var(--color-ink)] underline decoration-2 underline-offset-4'
              : 'ns-btn-secondary bg-[var(--color-surface)] border-[var(--color-hairline)] hover:border-[var(--color-focus)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
          }`}
        >
          {subTab === 'notes' && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
          <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{t.voiceNotesTab}</span>
        </button>
      </div>

      {subTab === 'reminders' ? (
        <div className="space-y-8">
          <form onSubmit={handleReminderSubmit} className="space-y-5 border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] rounded-2xl p-6">
            <h2 className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
              <Calendar className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>{t.reminderAddTitle}</span>
            </h2>

            <div className="space-y-2">
              <p className="text-sm font-bold text-[var(--color-ink-muted)]">{t.reminderPresets}</p>
              <div className="grid grid-cols-1 gap-4">
                <button
                  type="button"
                  onClick={() => applyPreset('Clinic appointment', 'appointment', 120)}
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-2 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base font-bold hover:bg-[var(--color-surface-muted)] cursor-pointer transition-colors"
                >
                  Clinic visit (+2h)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('Evening medicine check', 'medicine', 360)}
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-2 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base font-bold hover:bg-[var(--color-surface-muted)] cursor-pointer transition-colors"
                >
                  Medicine check (+6h)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('Call family member', 'personal', 60)}
                  className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-2 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base font-bold hover:bg-[var(--color-surface-muted)] cursor-pointer transition-colors"
                >
                  Call family (+1h)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="rem-title" className="block text-base font-bold text-[var(--color-ink)]">
                {t.reminderTitleLabel}
              </label>
              <input
                id="rem-title"
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="e.g. Health centre follow-up"
                className="w-full min-h-[56px] px-4 rounded-lg border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="rem-time" className="block text-base font-bold text-[var(--color-ink)]">
                {t.reminderTimeLabel}
              </label>
              <input
                id="rem-time"
                type="datetime-local"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="w-full min-h-[56px] px-4 rounded-lg border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base tabular-nums"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="rem-category" className="block text-base font-bold text-[var(--color-ink)]">
                {t.reminderCategoryLabel}
              </label>
              <select
                id="rem-category"
                value={remCategory}
                onChange={(e) => setRemCategory(e.target.value as ReminderItem['category'])}
                className="w-full min-h-[56px] px-4 rounded-lg border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base"
              >
                <option value="appointment">Appointment</option>
                <option value="medicine">Medicine check</option>
                <option value="personal">Personal</option>
              </select>
            </div>

            {remError && (
              <div role="alert" className="rounded-lg border-2 border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] p-3 flex items-start gap-2 text-base font-bold text-[var(--color-ink)]">
                <AlertTriangle className="w-5 h-5 text-[var(--color-crimson)] shrink-0 mt-1" aria-hidden="true" />
                <span>Error: {remError}</span>
              </div>
            )}

            <div role="status" aria-live="polite" className={remStatus ? 'p-3 rounded-lg border-2 border-[var(--color-focus)] bg-[var(--color-canvas)] text-base font-bold text-[var(--color-ink)]' : 'sr-only'}>
              {remStatus}
            </div>

            <button
              type="submit"
              className="ns-btn ns-btn-primary w-full min-h-[60px] px-6 py-3 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-bold text-lg cursor-pointer transition-colors"
            >
              {t.reminderAddBtn}
            </button>

            <div className="pt-4 border-t-2 border-[var(--color-hairline-subtle)] space-y-2">
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 py-2 rounded-[0.8rem] border-2 border-[var(--color-hairline)] hover:border-[var(--color-focus)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Enable browser notifications</span>
              </button>
              {notifStatus && (
                <p role="status" aria-live="polite" className="text-base text-[var(--color-ink-muted)]">
                  {notifStatus}
                </p>
              )}
            </div>
          </form>

          <section aria-labelledby="saved-reminders-heading" className="space-y-4">
            <h2 id="saved-reminders-heading" className="font-display text-2xl font-bold text-[var(--color-ink)]">
              Saved reminders ({reminders.length})
            </h2>

            {reminders.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[var(--color-hairline)] p-6 text-base text-[var(--color-ink-muted)]">
                {t.reminderEmpty}
              </div>
            ) : (
              <ul className="space-y-4">
                {reminders.map((item) => {
                  const when = new Date(item.scheduledAt);
                  const whenText = Number.isNaN(when.getTime())
                    ? item.scheduledAt
                    : when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
                  const catLabel =
                    item.category === 'medicine'
                      ? 'Medicine check'
                      : item.category === 'appointment'
                        ? 'Appointment'
                        : 'Personal';
                  return (
                    <li key={item.id} className="p-5 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] space-y-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className={`text-lg font-bold ${item.completed ? 'line-through text-[var(--color-ink-muted)]' : 'text-[var(--color-ink)]'}`}>
                            {item.completed ? '[Done] ' : ''}{item.title}
                          </p>
                          <span className="text-sm font-bold text-[var(--color-ink-muted)] px-3 py-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)]">
                            {catLabel}
                          </span>
                        </div>
                        <p className="text-base text-[var(--color-ink-muted)] tabular-nums">
                          {whenText}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        <button
                          type="button"
                          onClick={() => onSpeak(`${item.title}. ${whenText}`)}
                          aria-label={`Read reminder '${item.title}' aloud`}
                          className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 rounded-[0.8rem] border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span>Read aloud</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleReminder(item.id)}
                          aria-pressed={item.completed}
                          aria-label={item.completed ? `Reopen '${item.title}'` : `Mark '${item.title}' done`}
                          className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 rounded-[0.8rem] border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span>{item.completed ? 'Reopen' : 'Mark done'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReminder(item.id)}
                          aria-label={`Delete reminder '${item.title}'`}
                          className="ns-btn w-full min-h-[56px] px-4 rounded-[0.8rem] border-2 border-[var(--color-crimson)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-crimson-soft)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-5 h-5 text-[var(--color-crimson)] shrink-0" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-8">
          <section aria-label="Record a voice note" className="space-y-5 border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] rounded-2xl p-6">
            <h2 className="font-display text-2xl font-bold text-[var(--color-ink)] flex items-center gap-2.5">
              <Mic className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>Record a voice note</span>
            </h2>

            <div className="space-y-2">
              <label htmlFor="voice-note-title" className="block text-base font-bold text-[var(--color-ink)]">
                {t.recordNoteTitlePlaceholder}
              </label>
              <input
                id="voice-note-title"
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                disabled={isRecording}
                placeholder="e.g. Grocery list"
                className="w-full min-h-[56px] px-4 rounded-xl border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] text-base"
              />
            </div>

            <button
              type="button"
              onClick={isRecording ? stopRecording : () => void startRecording()}
              className="ns-btn ns-btn-primary w-full min-h-[64px] px-6 py-3 rounded-[0.8rem] bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-2 border-[var(--color-primary-border)] hover:bg-[var(--color-primary-hover)] font-bold text-lg flex items-center justify-center gap-3 cursor-pointer transition-colors"
            >
              {isRecording ? <Square className="w-6 h-6 shrink-0" aria-hidden="true" /> : <Mic className="w-6 h-6 shrink-0" aria-hidden="true" />}
              <span>
                {isRecording ? `${t.recordStop} (${elapsedSec}s)` : t.recordStart}
              </span>
            </button>

            <AudioWaveform
              active={isRecording}
              stream={activeStream}
              mode="recording"
              label={`Recording (${elapsedSec}s)`}
            />

            <div role="status" aria-live="polite" className={recordStatus ? 'p-4 rounded-xl border-2 border-[var(--color-focus)] bg-[var(--color-canvas)] text-base font-bold text-[var(--color-ink)]' : 'sr-only'}>
              {recordStatus}
            </div>

            {recordError && (
              <div role="alert" className="rounded-xl border-2 border-[var(--color-crimson)] bg-[var(--color-crimson-soft)] p-4 flex items-start gap-2 text-base font-bold text-[var(--color-ink)]">
                <AlertTriangle className="w-5 h-5 text-[var(--color-crimson)] shrink-0 mt-1" aria-hidden="true" />
                <span>Error: {recordError}</span>
              </div>
            )}
          </section>

          <section aria-labelledby="saved-notes-heading" className="space-y-4">
            <h2 id="saved-notes-heading" className="font-display text-2xl font-bold text-[var(--color-ink)]">
              Saved recordings ({voiceNotes.length})
            </h2>

            {voiceNotes.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[var(--color-hairline)] p-6 text-base text-[var(--color-ink-muted)]">
                {t.recordNoNotes}
              </div>
            ) : (
              <ul className="space-y-4">
                {voiceNotes.map((note) => {
                  const playing = playingId === note.id;
                  return (
                    <li key={note.id} className="p-5 rounded-2xl border-2 border-[var(--color-hairline)] bg-[var(--color-surface)] space-y-4">
                      <div className="space-y-1">
                        <p className="text-lg font-bold text-[var(--color-ink)] break-words">
                          {note.title}
                        </p>
                        <p className="text-base text-[var(--color-ink-muted)] tabular-nums">
                          {note.durationSec}s · {new Date(note.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => void handlePlayNote(note)}
                          className="ns-btn ns-btn-secondary w-full min-h-[56px] px-4 rounded-[0.8rem] border-2 border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
                        >
                          {playing ? <Square className="w-5 h-5 shrink-0" aria-hidden="true" /> : <Play className="w-5 h-5 shrink-0" aria-hidden="true" />}
                          <span>{playing ? t.stopLabel : t.playLabel}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id, note.title)}
                          aria-label={`Delete voice note '${note.title}'`}
                          className="ns-btn w-full min-h-[56px] px-4 rounded-[0.8rem] border-2 border-[var(--color-crimson)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-crimson-soft)] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-5 h-5 text-[var(--color-crimson)] shrink-0" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
