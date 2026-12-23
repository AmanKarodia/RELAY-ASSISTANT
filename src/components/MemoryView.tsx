import { useRef, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import type { KnowledgeDoc, MemoryCategory, MemoryItem } from "../types";
import { formatShortDate } from "../lib/download";

interface MemoryViewProps {
  memories: MemoryItem[];
  knowledgeDocs: KnowledgeDoc[];
  onAddMemory: (content: string, category: MemoryCategory) => void;
  onToggleMemory: (id: string) => void;
  onDeleteMemory: (id: string) => void;
  onAddDoc: (title: string, fileName: string, content: string) => void;
  onToggleDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
}

const CATEGORIES: MemoryCategory[] = ["preference", "hardware", "project", "goal", "personal"];

export function MemoryView({
  memories,
  knowledgeDocs,
  onAddMemory,
  onToggleMemory,
  onDeleteMemory,
  onAddDoc,
  onToggleDoc,
  onDeleteDoc,
}: MemoryViewProps) {
  const [section, setSection] = useState<"memory" | "docs">("memory");
  const [memContent, setMemContent] = useState("");
  const [memCategory, setMemCategory] = useState<MemoryCategory>("preference");

  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memContent.trim()) return;
    onAddMemory(memContent.trim(), memCategory);
    setMemContent("");
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    const slug = docTitle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    onAddDoc(docTitle.trim(), `${slug || "reference"}.md`, docContent.trim());
    setDocTitle("");
    setDocContent("");
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = "";
    for (const file of fileList) {
      const content = await file.text();
      const title = file.name.replace(/\.[^.]+$/, "");
      onAddDoc(title, file.name, content);
    }
  };

  const activeMemCount = memories.filter((m) => m.active).length;
  const attachedDocCount = knowledgeDocs.filter((d) => d.attached).length;

  return (
    <div className="h-full overflow-y-auto scroll-thin px-4 sm:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Memory &amp; Docs
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {activeMemCount} active memories · {attachedDocCount} reference docs attached to chat
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setSection("memory")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                section === "memory"
                  ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-50 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Long-term memory ({memories.length})
            </button>
            <button
              type="button"
              onClick={() => setSection("docs")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                section === "docs"
                  ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-50 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Knowledge docs ({knowledgeDocs.length})
            </button>
          </div>
        </div>

        {section === "memory" ? (
          <div className="space-y-5">
            <form
              onSubmit={handleAddMemory}
              className="grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921]"
            >
              <input
                type="text"
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Add a fact, goal, or preference for the assistant to remember…"
                className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
              <select
                value={memCategory}
                onChange={(e) => setMemCategory(e.target.value as MemoryCategory)}
                aria-label="Memory category"
                className="px-3 py-2 rounded-lg text-sm capitalize bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="capitalize">
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!memContent.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                <span>Save</span>
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {memories.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No memories saved yet. Add one above or ask the assistant to remember something in chat.
                </div>
              ) : (
                memories.map((mem) => (
                  <div
                    key={mem.id}
                    className="flex items-start justify-between gap-4 px-4 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={mem.active}
                        onChange={() => onToggleMemory(mem.id)}
                        aria-label={`Toggle memory: ${mem.content}`}
                        className="mt-1 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm leading-relaxed ${
                            mem.active
                              ? "text-slate-900 dark:text-slate-100"
                              : "text-slate-400 dark:text-slate-500 line-through"
                          }`}
                        >
                          {mem.content}
                        </p>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 capitalize">
                          <span>{mem.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">{formatShortDate(mem.createdAt)}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{mem.active ? "Active in chat" : "Paused"}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(mem.id)}
                      aria-label="Delete memory"
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Attach notes, documentation, or project briefs so the assistant can reference them directly.
              </p>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".md,.txt,.csv,.json,.py,.js,.ts"
                onChange={(e) => void handleUploadDoc(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141921] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Upload file</span>
              </button>
            </div>

            <form
              onSubmit={handleAddDoc}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] space-y-3"
            >
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title (e.g., Project Spec or Study Notes)"
                className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
              <textarea
                rows={4}
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                placeholder="Paste reference notes or documentation text here…"
                className="w-full resize-y px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!docTitle.trim() || !docContent.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add document</span>
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {knowledgeDocs.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No knowledge documents yet.
                </div>
              ) : (
                knowledgeDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-start justify-between gap-4 px-4 py-3.5"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={doc.attached}
                        onChange={() => onToggleDoc(doc.id)}
                        aria-label={`Attach ${doc.title} to chat`}
                        className="mt-1 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {doc.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="font-mono">{doc.fileName}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{doc.content.length.toLocaleString()} chars</span>
                          <span aria-hidden="true"> · </span>
                          <span>{doc.attached ? "Attached" : "Not attached"}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {doc.content}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteDoc(doc.id)}
                      aria-label={`Delete ${doc.title}`}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
