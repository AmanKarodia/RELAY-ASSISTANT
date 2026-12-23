import {
  BrainCircuit,
  CheckSquare,
  FolderCode,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import type { ChatThread, NavTab } from "../types";

interface SidebarProps {
  assistantName: string;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  openTaskCount: number;
  fileCount: number;
  memoryCount: number;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  assistantName,
  activeTab,
  onSelectTab,
  threads,
  activeThreadId,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  openTaskCount,
  fileCount,
  memoryCount,
  theme,
  onToggleTheme,
  onOpenSettings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof MessageSquare;
    count?: number;
  }> = [
    { id: "chat", label: "Assistant", icon: MessageSquare },
    { id: "tasks", label: "Tasks", icon: CheckSquare, count: openTaskCount },
    { id: "workspace", label: "Workspace", icon: FolderCode, count: fileCount },
    { id: "memory", label: "Memory & Docs", icon: BrainCircuit, count: memoryCount },
    { id: "setup", label: "Open WebUI Setup", icon: Wrench },
  ];

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const handleThreadClick = (id: string) => {
    onSelectThread(id);
    onSelectTab("chat");
    onCloseMobile();
  };

  const sidebarBody = (
    <aside className="flex h-full w-[260px] flex-col bg-white dark:bg-[#11161E] border-r border-slate-200 dark:border-slate-800/90 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick("chat")}
          className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-blue-600 dark:text-blue-500 shrink-0"
          >
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="currentColor" strokeWidth="2" />
            <path d="M8 15.5L11.5 8.5L14 13L16 10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="font-display text-[17px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            {assistantName || "Relay"}
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* New Chat action */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewThread();
            onSelectTab("chat");
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New chat</span>
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="px-2.5 space-y-0.5 shrink-0" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-50 font-medium"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === "number" && (
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-500 shrink-0">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Recent chats */}
      <div className="mt-5 flex-1 flex flex-col min-h-0 px-2.5">
        <div className="px-2.5 pb-1.5 text-xs font-medium text-slate-500 dark:text-slate-500">
          Recent chats
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin space-y-0.5 pr-1">
          {threads.map((thread) => {
            const active = activeTab === "chat" && thread.id === activeThreadId;
            return (
              <div
                key={thread.id}
                className={`group flex items-center gap-1 rounded-lg transition-colors ${
                  active
                    ? "bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleThreadClick(thread.id)}
                  className="flex-1 text-left px-2.5 py-2 text-[13px] truncate cursor-pointer"
                  title={thread.title}
                >
                  {thread.title}
                </button>
                {threads.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteThread(thread.id)}
                    aria-label={`Delete ${thread.title}`}
                    className="p-1.5 mr-1 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-opacity cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom utilities */}
      <div className="p-2.5 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex-1 inline-flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0"
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop rail */}
      <div className="hidden lg:block h-full shrink-0">{sidebarBody}</div>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 h-full shadow-xl">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
