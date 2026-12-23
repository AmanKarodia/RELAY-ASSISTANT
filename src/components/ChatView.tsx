import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  AudioLines,
  BookOpen,
  ExternalLink,
  Globe,
  Loader2,
  Mic,
  MicOff,
  SunMedium,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import { BUILT_IN_VOICES } from "../lib/defaults";
import type {
  AppSettings,
  ChatMessage,
  KnowledgeDoc,
  MemoryItem,
  Persona,
  SourceCitation,
  TaskItem,
  ToolEvent,
  WorkspaceFile,
} from "../types";
import { Markdown } from "./Markdown";

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface ChatViewProps {
  messages: ChatMessage[];
  settings: AppSettings;
  personas: Persona[];
  tasks: TaskItem[];
  memories: MemoryItem[];
  workspaceFiles: WorkspaceFile[];
  knowledgeDocs: KnowledgeDoc[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleDocAttached: (docId: string) => void;
  onAppendMessages: (msgs: ChatMessage[], firstUserTitle?: string) => void;
  onApplyStatePatch: (patch: {
    tasks?: TaskItem[];
    memories?: MemoryItem[];
    workspaceFiles?: WorkspaceFile[];
  }) => void;
  onOpenVoiceSettings: () => void;
}

const STARTER_PROMPTS = [
  "Check today's date, add a high-priority task to test Open WebUI, and summarize my open tasks",
  "Explain how to connect MCP servers to Open WebUI using mcpo",
  "Write a cross-platform Python script scripts/sort_downloads.py that sorts files by extension",
  "Remember that I want my daily briefing every morning at 8:00 AM",
];

export function ChatView({
  messages,
  settings,
  personas,
  tasks,
  memories,
  workspaceFiles,
  knowledgeDocs,
  onUpdateSettings,
  onToggleDocAttached,
  onAppendMessages,
  onApplyStatePatch,
  onOpenVoiceSettings,
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isBriefing, setIsBriefing] = useState(false);
  const [showDocsPicker, setShowDocsPicker] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const attachedDocs = knowledgeDocs.filter((d) => d.attached);
  const activePersona = personas.find((p) => p.id === settings.activePersonaId) ?? personas[0];
  const allVoices = [...BUILT_IN_VOICES, ...(settings.customVoices ?? [])];
  const activeVoice =
    allVoices.find((v) => v.id === settings.activeVoiceId) ?? BUILT_IN_VOICES[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isSending, isBriefing]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleResizeTextarea = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || isSending || isBriefing) return;

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: "user",
      text: clean,
      createdAt: new Date().toISOString(),
    };
    const isFirstUser = !messages.some((m) => m.role === "user");
    const suggestedTitle = isFirstUser ? clean.slice(0, 48) + (clean.length > 48 ? "…" : "") : undefined;

    onAppendMessages([userMsg], suggestedTitle);
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setIsSending(true);

    try {
      const history = messages.map((m) => ({ role: m.role, text: m.text }));
      const personaPrompt = settings.customPersonaPrompt.trim() || activePersona.prompt;

      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history,
          userMessage: clean,
          assistantName: settings.assistantName,
          personaPrompt,
          localDateTime: new Date().toLocaleString(undefined, {
            weekday: "long",
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          memories,
          tasks,
          workspaceFiles,
          knowledgeDocs: attachedDocs.map((d) => ({
            id: d.id,
            title: d.title,
            fileName: d.fileName,
            content: d.content,
          })),
          enableTools: settings.enableTools,
          enableWebSearch: settings.enableWebSearch,
        }),
      });

      const data = (await resp.json()) as {
        reply?: string;
        sources?: SourceCitation[];
        toolEvents?: ToolEvent[];
        notice?: string;
        statePatch?: {
          tasks?: TaskItem[];
          memories?: MemoryItem[];
          workspaceFiles?: WorkspaceFile[];
        };
        error?: string;
      };

      if (!resp.ok) {
        throw new Error(data.error || `Request failed (${resp.status})`);
      }

      if (data.statePatch) {
        onApplyStatePatch(data.statePatch);
      }

      const assistantMsg: ChatMessage = {
        id: `msg_a_${Date.now()}`,
        role: "assistant",
        text: data.reply || "Done.",
        createdAt: new Date().toISOString(),
        toolEvents: data.toolEvents,
        sources: data.sources,
        notice: data.notice,
      };
      onAppendMessages([assistantMsg]);
      if (settings.autoSpeak) {
        void toggleSpeak(assistantMsg, true);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not reach the assistant server.";
      onAppendMessages([
        {
          id: `msg_err_${Date.now()}`,
          role: "assistant",
          text: message,
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleDailyBriefing = async () => {
    if (isSending || isBriefing) return;
    setIsBriefing(true);
    const userMsg: ChatMessage = {
      id: `msg_u_brief_${Date.now()}`,
      role: "user",
      text: "Give me my daily briefing.",
      createdAt: new Date().toISOString(),
    };
    const isFirstUser = !messages.some((m) => m.role === "user");
    onAppendMessages([userMsg], isFirstUser ? "Daily briefing" : undefined);

    try {
      const resp = await fetch("/api/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assistantName: settings.assistantName,
          localDateTime: new Date().toLocaleString(undefined, {
            weekday: "long",
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          tasks,
          memories,
          workspaceFiles,
        }),
      });
      const data = (await resp.json()) as { briefing?: string; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || `Briefing failed (${resp.status})`);
      }
      const briefMsg: ChatMessage = {
        id: `msg_a_brief_${Date.now()}`,
        role: "assistant",
        text: data.briefing || "No briefing generated.",
        createdAt: new Date().toISOString(),
      };
      onAppendMessages([briefMsg]);
      if (settings.autoSpeak) {
        void toggleSpeak(briefMsg, true);
      }
    } catch (err) {
      onAppendMessages([
        {
          id: `msg_err_brief_${Date.now()}`,
          role: "assistant",
          text: err instanceof Error ? err.message : "Could not generate daily briefing.",
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setIsBriefing(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) return;
    const rec = new Recognition();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length })
        .map((_, idx) => event.results[idx][0].transcript)
        .join(" ");
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopAudioPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setLoadingAudioId(null);
  };

  const toggleSpeak = async (msg: ChatMessage, forcePlay = false) => {
    if (!forcePlay && (speakingId === msg.id || loadingAudioId === msg.id)) {
      stopAudioPlayback();
      return;
    }
    stopAudioPlayback();
    setVoiceError("");

    const cleanText = msg.text.replace(/```[\s\S]*?```/g, "code block").replace(/[#*_`>]/g, "");

    if (settings.voiceMode === "browser") {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const utterance = new SpeechSynthesisUtterance(cleanText);
      if (settings.browserVoiceName) {
        const match = window.speechSynthesis
          .getVoices()
          .find((v) => v.name === settings.browserVoiceName);
        if (match) utterance.voice = match;
      }
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(msg.id);
      window.speechSynthesis.speak(utterance);
      return;
    }

    const cacheKey = `${msg.id}::${activeVoice.id}`;
    let dataUrl = audioCacheRef.current.get(cacheKey);

    try {
      if (!dataUrl) {
        setLoadingAudioId(msg.id);
        const resp = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: msg.text,
            voice: activeVoice.baseVoice,
            style: activeVoice.style,
            language: activeVoice.language,
            useCustomDesign: activeVoice.isCustom,
          }),
        });
        const data = (await resp.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || `Speech failed (${resp.status})`);
        }
        dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
        audioCacheRef.current.set(cacheKey, dataUrl);
      }

      const audio = new Audio(dataUrl);
      audioRef.current = audio;
      setLoadingAudioId(null);
      setSpeakingId(msg.id);
      audio.onended = () => {
        setSpeakingId(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingId(null);
        audioRef.current = null;
        setVoiceError("Could not play the generated voice clip.");
      };
      await audio.play();
    } catch (err) {
      setLoadingAudioId(null);
      setSpeakingId(null);
      setVoiceError(err instanceof Error ? err.message : "Could not generate speech audio.");
    }
  };

  const speechSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const hasUserMessages = messages.some((m) => m.role === "user");

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161E] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <label htmlFor="persona-select" className="sr-only">
            Assistant persona
          </label>
          <select
            id="persona-select"
            value={settings.activePersonaId}
            onChange={(e) => onUpdateSettings({ activePersonaId: e.target.value })}
            className="text-sm font-medium bg-transparent text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                {p.name}
              </option>
            ))}
          </select>
          <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 truncate">
            {activePersona.description}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenVoiceSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AudioLines className="w-3.5 h-3.5" />
            <span>
              Voice: {settings.voiceMode === "browser" ? "Browser" : activeVoice.name}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDailyBriefing}
            disabled={isSending || isBriefing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SunMedium className="w-3.5 h-3.5" />
            <span>Daily briefing</span>
          </button>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto scroll-thin px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {voiceError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
              <span>{voiceError}</span>
              <div className="flex items-center gap-3 shrink-0">
                {settings.voiceMode === "studio" && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ voiceMode: "browser" });
                      setVoiceError("");
                    }}
                    className="font-medium underline cursor-pointer whitespace-nowrap"
                  >
                    Use Browser Voice
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setVoiceError("")}
                  className="font-medium underline cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={msg.role === "user" ? "flex justify-end" : ""}>
              {msg.role === "user" ? (
                <div className="max-w-[85%] rounded-xl px-4 py-2.5 bg-slate-900 text-slate-50 dark:bg-slate-200 dark:text-slate-900 text-[15px] leading-relaxed whitespace-pre-wrap">
                  {msg.text}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {settings.assistantName || "Relay"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleSpeak(msg)}
                      aria-label={
                        loadingAudioId === msg.id
                          ? "Generating voice audio"
                          : speakingId === msg.id
                          ? "Stop reading aloud"
                          : "Read response aloud"
                      }
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors cursor-pointer"
                    >
                      {loadingAudioId === msg.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Speaking…</span>
                        </>
                      ) : speakingId === msg.id ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {msg.notice && (
                    <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg px-3 py-1.5">
                      {msg.notice}
                    </div>
                  )}

                  {/* Tool execution receipts */}
                  {msg.toolEvents && msg.toolEvents.length > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 divide-y divide-slate-200/80 dark:divide-slate-800/80">
                      {msg.toolEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-3 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                        >
                          <span className="truncate">{ev.summary}</span>
                          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                            {ev.tool}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.error ? (
                    <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                      {msg.text}
                    </div>
                  ) : (
                    <Markdown content={msg.text} />
                  )}

                  {/* Grounded web sources */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Sources
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                        {msg.sources.map((src, idx) => {
                          let label = src.title;
                          if (!label) {
                            try {
                              label = new URL(src.url).hostname.replace(/^www\./, "");
                            } catch {
                              label = src.url;
                            }
                          }
                          return (
                            <a
                              key={idx}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline max-w-[260px] truncate"
                            >
                              <span className="truncate">{label}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Starter prompt list when chat is fresh */}
          {!hasUserMessages && !isSending && !isBriefing && (
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STARTER_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendPrompt(prompt)}
                  className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] hover:border-slate-300 dark:hover:border-slate-700 text-sm text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {(isSending || isBriefing) && (
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isBriefing ? "Preparing your briefing…" : "Thinking and checking tools…"}</span>
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="px-4 sm:px-6 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161E] shrink-0">
        <div className="max-w-3xl mx-auto">
          {/* Knowledge attachment popover */}
          {showDocsPicker && (
            <div className="mb-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141921]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Reference docs attached to chat
                </span>
                <button
                  type="button"
                  onClick={() => setShowDocsPicker(false)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  Done
                </button>
              </div>
              {knowledgeDocs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No documents uploaded yet. Add files in Memory &amp; Docs.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {knowledgeDocs.map((doc) => (
                    <label
                      key={doc.id}
                      className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={doc.attached}
                        onChange={() => onToggleDocAttached(doc.id)}
                        className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="truncate">{doc.title}</span>
                      <span className="text-xs text-slate-400 font-mono truncate">{doc.fileName}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1117] focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 transition-colors">
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                handleResizeTextarea(e.target);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendPrompt(input);
                }
              }}
              placeholder="Ask anything, create tasks, save memories, search the web, or write workspace files…"
              className="w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ enableTools: !settings.enableTools })}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.enableTools
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Tools {settings.enableTools ? "on" : "off"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ enableWebSearch: !settings.enableWebSearch })}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.enableWebSearch
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Web search {settings.enableWebSearch ? "on" : "off"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDocsPicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Docs ({attachedDocs.length})</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    aria-label={listening ? "Stop voice dictation" : "Start voice dictation"}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      listening
                        ? "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400"
                        : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void sendPrompt(input)}
                  disabled={!input.trim() || isSending || isBriefing}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-500">
            <span>Enter to send · Shift+Enter for new line</span>
            <span className="tabular-nums">
              {memories.filter((m) => m.active).length} active memories · {workspaceFiles.length} workspace files
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
