import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Play, Plus, RotateCcw, Square, Trash2, Upload, X } from "lucide-react";
import type { AppSettings, AppState, BaseVoiceName, VoiceProfile } from "../types";
import { BUILT_IN_VOICES, VOICE_LANGUAGES } from "../lib/defaults";
import { downloadTextFile } from "../lib/download";

interface SettingsModalProps {
  open: boolean;
  initialTab?: "general" | "voice";
  onClose: () => void;
  settings: AppSettings;
  fullState: AppState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportState: (next: AppState) => void;
  onResetAll: () => void;
}

const STYLE_PRESETS = [
  {
    label: "Calm British assistant",
    style: "Warm, composed British tone, slightly slower pace, crisp articulation and reassuring clarity",
    language: "en-GB",
    baseVoice: "Charon" as BaseVoiceName,
  },
  {
    label: "Energetic coach",
    style: "Upbeat, motivating, crisp modern pace with encouraging warmth",
    language: "en-US",
    baseVoice: "Puck" as BaseVoiceName,
  },
  {
    label: "Late-night radio",
    style: "Deep, relaxed, mellow tone with unhurried pauses and quiet confidence",
    language: "en-US",
    baseVoice: "Fenrir" as BaseVoiceName,
  },
];

export function SettingsModal({
  open,
  initialTab = "general",
  onClose,
  settings,
  fullState,
  onUpdateSettings,
  onImportState,
  onResetAll,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"general" | "voice">(initialTab);
  const [status, setStatus] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Voice Studio creator state
  const [voiceName, setVoiceName] = useState("");
  const [baseVoice, setBaseVoice] = useState<BaseVoiceName>("Kore");
  const [voiceStyle, setVoiceStyle] = useState("");
  const [voiceLang, setVoiceLang] = useState("en-US");
  const [previewSample, setPreviewSample] = useState(
    "Good morning! I checked your tasks and everything is organized for the day."
  );
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setVoiceError("");
      setStatus("");
    } else {
      audioRef.current?.pause();
      audioRef.current = null;
      setPreviewingId(null);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      setBrowserVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  if (!open) return null;

  const allVoices: VoiceProfile[] = [...BUILT_IN_VOICES, ...(settings.customVoices ?? [])];

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPreviewingId(null);
  };

  const playStudioPreview = async (
    id: string,
    profile: { baseVoice: BaseVoiceName; style: string; language: string; isCustom: boolean }
  ) => {
    if (previewingId === id) {
      stopPreview();
      return;
    }
    stopPreview();
    setVoiceError("");
    setPreviewingId(id);

    try {
      const sample = previewSample.trim() || "Hello! This is a preview of my custom voice.";
      const cacheKey = `${profile.baseVoice}|${profile.language}|${profile.style}|${profile.isCustom}|${sample}`;
      let dataUrl = previewCacheRef.current.get(cacheKey);

      if (!dataUrl) {
        const resp = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: sample,
            voice: profile.baseVoice,
            style: profile.style,
            language: profile.language,
            useCustomDesign: profile.isCustom,
          }),
        });
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string; error?: string };
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || `Voice preview failed (${resp.status})`);
        }
        dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
        previewCacheRef.current.set(cacheKey, dataUrl);
      }

      const audio = new Audio(dataUrl);
      audioRef.current = audio;
      audio.onended = () => {
        setPreviewingId(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setPreviewingId(null);
        audioRef.current = null;
        setVoiceError("Could not play the generated audio.");
      };
      await audio.play();
    } catch (err) {
      setPreviewingId(null);
      setVoiceError(err instanceof Error ? err.message : "Could not generate voice preview.");
    }
  };

  const handleSaveCustomVoice = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = voiceName.trim();
    const cleanStyle = voiceStyle.trim();
    if (!cleanName) {
      setVoiceError("Give your custom voice a name first.");
      return;
    }
    if (!cleanStyle) {
      setVoiceError("Describe how the voice should sound (tone, pacing, accent, mood).");
      return;
    }
    const created: VoiceProfile = {
      id: `voice_${Date.now()}`,
      name: cleanName,
      baseVoice,
      style: cleanStyle,
      language: voiceLang,
      isCustom: true,
    };
    onUpdateSettings({
      customVoices: [...(settings.customVoices ?? []), created],
      activeVoiceId: created.id,
      voiceMode: "studio",
    });
    setVoiceName("");
    setVoiceStyle("");
    setVoiceError("");
    setStatus(`Saved and activated custom voice "${created.name}".`);
  };

  const handleDeleteVoice = (id: string) => {
    const remaining = (settings.customVoices ?? []).filter((v) => v.id !== id);
    const nextActive = settings.activeVoiceId === id ? "kore" : settings.activeVoiceId;
    onUpdateSettings({ customVoices: remaining, activeVoiceId: nextActive });
  };

  const handleExportBackup = () => {
    downloadTextFile(
      `relay-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(fullState, null, 2),
      "application/json"
    );
    setStatus("Exported full workspace backup.");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppState;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.tasks)) {
        throw new Error("Invalid backup file format.");
      }
      onImportState(parsed);
      setStatus("Backup restored successfully.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not read backup file.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="relative z-10 w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header + Tabs */}
        <div className="px-5 pt-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center justify-between">
            <h2 id="settings-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Settings
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-4 mt-2">
            <button
              type="button"
              onClick={() => setTab("general")}
              className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === "general"
                  ? "border-blue-600 text-slate-900 dark:text-slate-50"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              General &amp; Backup
            </button>
            <button
              type="button"
              onClick={() => setTab("voice")}
              className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === "voice"
                  ? "border-blue-600 text-slate-900 dark:text-slate-50"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Voice Studio
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto scroll-thin">
          {tab === "general" ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="assistant-name" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Assistant name
                </label>
                <input
                  id="assistant-name"
                  type="text"
                  value={settings.assistantName}
                  onChange={(e) => onUpdateSettings({ assistantName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-persona" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Custom system prompt override (optional)
                </label>
                <textarea
                  id="custom-persona"
                  rows={3}
                  value={settings.customPersonaPrompt}
                  onChange={(e) => onUpdateSettings({ customPersonaPrompt: e.target.value })}
                  placeholder="Leave blank to use the selected persona preset."
                  className="w-full resize-y px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-between py-2 border-y border-slate-200/80 dark:border-slate-800/80">
                <div>
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Appearance</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Choose light or dark workspace surface
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ theme: "light" })}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      settings.theme === "light"
                        ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ theme: "dark" })}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      settings.theme === "dark"
                        ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Dark
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Sync between Linux &amp; Windows
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Export your chats, tasks, memories, custom voices, workspace files, and docs as a single local JSON backup.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export backup</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleImportBackup(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import backup</span>
                  </button>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset data</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onResetAll();
                        setConfirmReset(false);
                        setStatus("Workspace reset to starter defaults.");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                    >
                      <span>Confirm reset</span>
                    </button>
                  )}
                </div>
                {status && <p className="text-xs text-blue-600 dark:text-blue-400">{status}</p>}
              </div>
            </>
          ) : (
            <div className="space-y-5">
              {/* Engine mode + Auto-speak */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ voiceMode: "studio" })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                      settings.voiceMode === "studio"
                        ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Studio AI Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ voiceMode: "browser" })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                      settings.voiceMode === "browser"
                        ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Browser Voice
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoSpeak}
                    onChange={(e) => onUpdateSettings({ autoSpeak: e.target.checked })}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Auto-read replies aloud</span>
                </label>
              </div>

              {voiceError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  <span>{voiceError}</span>
                  {settings.voiceMode === "studio" && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ voiceMode: "browser" });
                        setVoiceError("");
                      }}
                      className="font-medium underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Use Browser Voice (free/offline)
                    </button>
                  )}
                </div>
              )}

              {settings.voiceMode === "browser" ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Uses your device&apos;s built-in offline speech engine. Works with zero API calls on Linux and Windows.
                  </p>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="browser-voice-select"
                      className="text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      System voice
                    </label>
                    <select
                      id="browser-voice-select"
                      value={settings.browserVoiceName}
                      onChange={(e) => onUpdateSettings({ browserVoiceName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">System default</option>
                      {browserVoices.map((v) => (
                        <option key={`${v.name}-${v.lang}`} value={v.name}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <>
                  {/* Sample line for preview */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="preview-line"
                      className="text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      Preview line
                    </label>
                    <input
                      id="preview-line"
                      type="text"
                      value={previewSample}
                      onChange={(e) => setPreviewSample(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    />
                  </div>

                  {/* Available Voices List */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Active voice
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800/80 overflow-hidden">
                      {allVoices.map((v) => {
                        const selected = settings.activeVoiceId === v.id;
                        const isPlaying = previewingId === v.id;
                        return (
                          <div
                            key={v.id}
                            className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors ${
                              selected
                                ? "bg-blue-50/70 dark:bg-blue-950/30"
                                : "bg-white dark:bg-[#141921] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onUpdateSettings({ activeVoiceId: v.id })}
                              className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <input
                                type="radio"
                                readOnly
                                checked={selected}
                                aria-label={`Select voice ${v.name}`}
                                className="mt-1 text-blue-600 focus:ring-blue-500"
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {v.name}
                                  <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                                    {v.isCustom ? `Custom · ${v.baseVoice} · ${v.language}` : `Built-in · ${v.language}`}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {v.style}
                                </p>
                              </div>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void playStudioPreview(v.id, v)}
                                aria-label={isPlaying ? `Stop preview of ${v.name}` : `Preview ${v.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                              >
                                {isPlaying ? (
                                  <Square className="w-3 h-3" />
                                ) : (
                                  <Play className="w-3 h-3" />
                                )}
                                <span>{isPlaying ? "Stop" : "Play"}</span>
                              </button>
                              {v.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVoice(v.id)}
                                  aria-label={`Delete custom voice ${v.name}`}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Create Custom Voice */}
                  <form
                    onSubmit={handleSaveCustomVoice}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1117] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Design a custom voice
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {STYLE_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setVoiceName(preset.label);
                              setVoiceStyle(preset.style);
                              setVoiceLang(preset.language);
                              setBaseVoice(preset.baseVoice);
                            }}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141921] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer whitespace-nowrap"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={voiceName}
                        onChange={(e) => setVoiceName(e.target.value)}
                        placeholder="Voice name"
                        className="px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                      <select
                        value={baseVoice}
                        onChange={(e) => setBaseVoice(e.target.value as BaseVoiceName)}
                        aria-label="Base voice tone"
                        className="px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                      >
                        {BUILT_IN_VOICES.map((v) => (
                          <option key={v.id} value={v.baseVoice}>
                            Base: {v.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={voiceLang}
                        onChange={(e) => setVoiceLang(e.target.value)}
                        aria-label="Voice language"
                        className="px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                      >
                        {VOICE_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      rows={2}
                      value={voiceStyle}
                      onChange={(e) => setVoiceStyle(e.target.value)}
                      placeholder="Describe tone, accent, energy, and pacing (e.g., Warm, calm, slightly gravelly mentor speaking at a relaxed pace)"
                      className="w-full resize-none px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void playStudioPreview("draft", {
                            baseVoice,
                            style: voiceStyle.trim(),
                            language: voiceLang,
                            isCustom: true,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141921] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        {previewingId === "draft" ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Preview draft</span>
                          </>
                        )}
                      </button>

                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Save custom voice</span>
                      </button>
                    </div>
                  </form>

                  {status && <p className="text-xs text-blue-600 dark:text-blue-400">{status}</p>}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
