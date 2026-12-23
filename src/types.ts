export type NavTab = "chat" | "tasks" | "workspace" | "memory" | "setup";

export type Priority = "low" | "medium" | "high";

export type MemoryCategory = "preference" | "hardware" | "project" | "goal" | "personal";

export interface TaskItem {
  id: number;
  title: string;
  priority: Priority;
  due: string;
  done: boolean;
  created_at: string;
}

export interface MemoryItem {
  id: string;
  content: string;
  category: MemoryCategory;
  active: boolean;
  createdAt: string;
}

export interface WorkspaceFile {
  name: string;
  content: string;
  updatedAt: string;
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  fileName: string;
  content: string;
  attached: boolean;
  updatedAt: string;
}

export interface ToolEvent {
  id: string;
  tool: string;
  summary: string;
  kind: "task" | "memory" | "workspace" | "system";
}

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  toolEvents?: ToolEvent[];
  sources?: SourceCitation[];
  notice?: string;
  error?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export type BaseVoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export interface VoiceProfile {
  id: string;
  name: string;
  baseVoice: BaseVoiceName;
  style: string;
  language: string;
  isCustom: boolean;
}

export interface Persona {
  id: string;
  name: string;
  description: string;
  prompt: string;
}

export interface AppSettings {
  assistantName: string;
  activePersonaId: string;
  customPersonaPrompt: string;
  enableTools: boolean;
  enableWebSearch: boolean;
  theme: "light" | "dark";
  voiceMode: "studio" | "browser";
  activeVoiceId: string;
  browserVoiceName: string;
  autoSpeak: boolean;
  customVoices: VoiceProfile[];
}

export interface AppState {
  threads: ChatThread[];
  activeThreadId: string;
  tasks: TaskItem[];
  memories: MemoryItem[];
  workspaceFiles: WorkspaceFile[];
  knowledgeDocs: KnowledgeDoc[];
  settings: AppSettings;
}
