import { useEffect, useMemo, useState } from "react";
import { Menu } from "lucide-react";
import type {
  AppSettings,
  AppState,
  ChatMessage,
  MemoryCategory,
  MemoryItem,
  NavTab,
  Priority,
  TaskItem,
  WorkspaceFile,
} from "./types";
import { INITIAL_STATE, PERSONAS, loadAppState, saveAppState } from "./lib/defaults";
import { Sidebar } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { TasksView } from "./components/TasksView";
import { WorkspaceView } from "./components/WorkspaceView";
import { MemoryView } from "./components/MemoryView";
import { SetupView } from "./components/SetupView";
import { SettingsModal } from "./components/SettingsModal";

const TAB_LABELS: Record<NavTab, string> = {
  chat: "Assistant",
  tasks: "Tasks",
  workspace: "Workspace",
  memory: "Memory & Docs",
  setup: "Open WebUI Setup",
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<NavTab>("chat");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"general" | "voice">("general");

  // Persist locally on every change
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Keep <html class="dark"> in sync with theme setting
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [state.settings.theme]);

  const activeThread = useMemo(
    () => state.threads.find((t) => t.id === state.activeThreadId) ?? state.threads[0],
    [state.threads, state.activeThreadId]
  );

  const activePersona = useMemo(
    () => PERSONAS.find((p) => p.id === state.settings.activePersonaId) ?? PERSONAS[0],
    [state.settings.activePersonaId]
  );

  const openTaskCount = useMemo(
    () => state.tasks.filter((t) => !t.done).length,
    [state.tasks]
  );

  const updateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleNewThread = () => {
    const now = new Date().toISOString();
    const id = `thread_${Date.now()}`;
    setState((prev) => ({
      ...prev,
      activeThreadId: id,
      threads: [
        {
          id,
          title: "New chat",
          createdAt: now,
          updatedAt: now,
          messages: [],
        },
        ...prev.threads,
      ],
    }));
  };

  const handleDeleteThread = (id: string) => {
    setState((prev) => {
      if (prev.threads.length <= 1) return prev;
      const remaining = prev.threads.filter((t) => t.id !== id);
      return {
        ...prev,
        threads: remaining,
        activeThreadId: prev.activeThreadId === id ? remaining[0].id : prev.activeThreadId,
      };
    });
  };

  const handleAppendMessages = (msgs: ChatMessage[], suggestedTitle?: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      threads: prev.threads.map((t) => {
        if (t.id !== prev.activeThreadId) return t;
        return {
          ...t,
          title: suggestedTitle || t.title,
          updatedAt: now,
          messages: [...t.messages, ...msgs],
        };
      }),
    }));
  };

  const handleApplyStatePatch = (patch: {
    tasks?: TaskItem[];
    memories?: MemoryItem[];
    workspaceFiles?: WorkspaceFile[];
  }) => {
    setState((prev) => ({
      ...prev,
      tasks: patch.tasks ?? prev.tasks,
      memories: patch.memories ?? prev.memories,
      workspaceFiles: patch.workspaceFiles ?? prev.workspaceFiles,
    }));
  };

  // Tasks handlers
  const handleAddTask = (title: string, priority: Priority, due: string) => {
    setState((prev) => {
      const nextId = prev.tasks.reduce((m, t) => Math.max(m, t.id), 0) + 1;
      return {
        ...prev,
        tasks: [
          ...prev.tasks,
          {
            id: nextId,
            title,
            priority,
            due,
            done: false,
            created_at: new Date().toISOString().slice(0, 19),
          },
        ],
      };
    });
  };

  const handleToggleTask = (id: number) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const handleUpdateTaskPriority = (id: number, priority: Priority) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, priority } : t)),
    }));
  };

  const handleDeleteTask = (id: number) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const handleImportTasks = (tasks: TaskItem[]) => {
    setState((prev) => ({ ...prev, tasks }));
  };

  // Workspace handlers
  const handleSaveFile = (name: string, content: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const exists = prev.workspaceFiles.some((f) => f.name === name);
      return {
        ...prev,
        workspaceFiles: exists
          ? prev.workspaceFiles.map((f) => (f.name === name ? { ...f, content, updatedAt: now } : f))
          : [...prev.workspaceFiles, { name, content, updatedAt: now }],
      };
    });
  };

  const handleDeleteFile = (name: string) => {
    setState((prev) => ({
      ...prev,
      workspaceFiles: prev.workspaceFiles.filter((f) => f.name !== name),
    }));
  };

  const handleImportFiles = (items: Array<{ name: string; content: string }>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const map = new Map(prev.workspaceFiles.map((f) => [f.name, f]));
      for (const item of items) {
        map.set(item.name, { name: item.name, content: item.content, updatedAt: now });
      }
      return { ...prev, workspaceFiles: Array.from(map.values()) };
    });
  };

  // Memory & Knowledge Docs handlers
  const handleAddMemory = (content: string, category: MemoryCategory) => {
    setState((prev) => ({
      ...prev,
      memories: [
        {
          id: `mem_${Date.now()}`,
          content,
          category,
          active: true,
          createdAt: new Date().toISOString(),
        },
        ...prev.memories,
      ],
    }));
  };

  const handleToggleMemory = (id: string) => {
    setState((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === id ? { ...m, active: !m.active } : m)),
    }));
  };

  const handleDeleteMemory = (id: string) => {
    setState((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== id),
    }));
  };

  const handleAddDoc = (title: string, fileName: string, content: string) => {
    setState((prev) => ({
      ...prev,
      knowledgeDocs: [
        {
          id: `doc_${Date.now()}`,
          title,
          fileName,
          content,
          attached: true,
          updatedAt: new Date().toISOString(),
        },
        ...prev.knowledgeDocs,
      ],
    }));
  };

  const handleToggleDoc = (id: string) => {
    setState((prev) => ({
      ...prev,
      knowledgeDocs: prev.knowledgeDocs.map((d) =>
        d.id === id ? { ...d, attached: !d.attached } : d
      ),
    }));
  };

  const handleDeleteDoc = (id: string) => {
    setState((prev) => ({
      ...prev,
      knowledgeDocs: prev.knowledgeDocs.filter((d) => d.id !== id),
    }));
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F8F9FB] dark:bg-[#0D1117] text-slate-900 dark:text-slate-100">
      <Sidebar
        assistantName={state.settings.assistantName}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        threads={state.threads}
        activeThreadId={activeThread.id}
        onSelectThread={(id) => setState((prev) => ({ ...prev, activeThreadId: id }))}
        onNewThread={handleNewThread}
        onDeleteThread={handleDeleteThread}
        openTaskCount={openTaskCount}
        fileCount={state.workspaceFiles.length}
        memoryCount={state.memories.filter((m) => m.active).length}
        theme={state.settings.theme}
        onToggleTheme={() =>
          updateSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" })
        }
        onOpenSettings={() => {
          setSettingsTab("general");
          setSettingsOpen(true);
        }}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Compact mobile header */}
        <header className="lg:hidden flex items-center justify-between px-4 h-12 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161E] shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="p-1.5 -ml-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {TAB_LABELS[activeTab]}
          </span>
          <span className="w-7" aria-hidden="true" />
        </header>

        <main className="flex-1 min-h-0 min-w-0">
          {activeTab === "chat" && (
            <ChatView
              messages={activeThread.messages}
              settings={state.settings}
              personas={PERSONAS}
              tasks={state.tasks}
              memories={state.memories}
              workspaceFiles={state.workspaceFiles}
              knowledgeDocs={state.knowledgeDocs}
              onUpdateSettings={updateSettings}
              onToggleDocAttached={handleToggleDoc}
              onAppendMessages={handleAppendMessages}
              onApplyStatePatch={handleApplyStatePatch}
              onOpenVoiceSettings={() => {
                setSettingsTab("voice");
                setSettingsOpen(true);
              }}
            />
          )}

          {activeTab === "tasks" && (
            <TasksView
              tasks={state.tasks}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onUpdatePriority={handleUpdateTaskPriority}
              onDeleteTask={handleDeleteTask}
              onImportTasks={handleImportTasks}
            />
          )}

          {activeTab === "workspace" && (
            <WorkspaceView
              files={state.workspaceFiles}
              onSaveFile={handleSaveFile}
              onDeleteFile={handleDeleteFile}
              onImportFiles={handleImportFiles}
            />
          )}

          {activeTab === "memory" && (
            <MemoryView
              memories={state.memories}
              knowledgeDocs={state.knowledgeDocs}
              onAddMemory={handleAddMemory}
              onToggleMemory={handleToggleMemory}
              onDeleteMemory={handleDeleteMemory}
              onAddDoc={handleAddDoc}
              onToggleDoc={handleToggleDoc}
              onDeleteDoc={handleDeleteDoc}
            />
          )}

          {activeTab === "setup" && (
            <SetupView
              assistantName={state.settings.assistantName}
              activePersona={activePersona}
              customPersonaPrompt={state.settings.customPersonaPrompt}
              memories={state.memories}
            />
          )}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        fullState={state}
        onUpdateSettings={updateSettings}
        onImportState={(next) => setState(next)}
        onResetAll={() => setState(INITIAL_STATE)}
      />
    </div>
  );
}
