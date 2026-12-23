import { useRef, useState } from "react";
import { Download, Eye, FileText, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import type { WorkspaceFile } from "../types";
import { downloadTextFile, formatShortDate } from "../lib/download";
import { Markdown } from "./Markdown";

interface WorkspaceViewProps {
  files: WorkspaceFile[];
  onSaveFile: (name: string, content: string, originalName?: string) => void;
  onDeleteFile: (name: string) => void;
  onImportFiles: (items: Array<{ name: string; content: string }>) => void;
}

export function WorkspaceView({
  files,
  onSaveFile,
  onDeleteFile,
  onImportFiles,
}: WorkspaceViewProps) {
  const [selectedName, setSelectedName] = useState<string>(files[0]?.name ?? "");
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [newFileName, setNewFileName] = useState("");
  const [creating, setCreating] = useState(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const sorted = [...files]
    .filter((f) => f.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const activeFile =
    files.find((f) => f.name === selectedName) ?? (sorted.length > 0 ? sorted[0] : undefined);

  const isMarkdown = activeFile ? /\.(md|markdown)$/i.test(activeFile.name) : false;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFileName
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (!cleaned) return;
    const starter = cleaned.endsWith(".md") ? `# ${cleaned.replace(/\.md$/, "")}\n\n` : "";
    onSaveFile(cleaned, starter);
    setSelectedName(cleaned);
    setNewFileName("");
    setCreating(false);
    setMode("edit");
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (fileList.length === 0) return;
    const loaded: Array<{ name: string; content: string }> = [];
    for (const file of fileList) {
      const content = await file.text();
      loaded.push({ name: file.name, content });
    }
    onImportFiles(loaded);
    if (loaded[0]) {
      setSelectedName(loaded[0].name);
      setMode("edit");
    }
  };

  const handleDownloadActive = () => {
    if (!activeFile) return;
    const basename = activeFile.name.split("/").pop() || activeFile.name;
    downloadTextFile(basename, activeFile.content);
  };

  const handleExportBundle = () => {
    downloadTextFile("assistant_workspace_backup.json", JSON.stringify(files, null, 2), "application/json");
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161E] shrink-0">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            AssistantWorkspace
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {files.length} file{files.length === 1 ? "" : "s"} · Editable by you and the assistant
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={uploadRef}
            type="file"
            multiple
            accept=".md,.txt,.py,.json,.csv,.yaml,.yml,.sh,.ps1,.js,.ts,.html,.css"
            onChange={(e) => void handleUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
          <button
            type="button"
            onClick={handleExportBundle}
            disabled={files.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export all</span>
          </button>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New file</span>
          </button>
        </div>
      </div>

      {/* Split pane */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr] min-h-0">
        {/* File tree column */}
        <div className="border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F141B] flex flex-col min-h-0 max-h-56 md:max-h-none">
          <div className="p-2.5 border-b border-slate-200/80 dark:border-slate-800/80 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter files…"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md text-xs bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
            </div>

            {creating && (
              <form onSubmit={handleCreate} className="flex gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="notes/plan.md"
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-md text-xs font-mono bg-white dark:bg-[#141921] border border-blue-500 text-slate-900 dark:text-slate-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer shrink-0"
                >
                  Add
                </button>
              </form>
            )}
          </div>

          <div className="flex-1 overflow-y-auto scroll-thin p-2 space-y-0.5">
            {sorted.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No files found.
              </p>
            ) : (
              sorted.map((file) => {
                const selected = activeFile?.name === file.name;
                return (
                  <button
                    key={file.name}
                    type="button"
                    onClick={() => setSelectedName(file.name)}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 font-medium border border-slate-200 dark:border-slate-700"
                        : "text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-800/40 border border-transparent"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-mono">{file.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Editor / Preview column */}
        <div className="flex flex-col min-h-0 bg-white dark:bg-[#141921]">
          {!activeFile ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No file selected
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create a file, upload one from your PC, or ask the assistant to write a note or script.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {activeFile.name}
                  </span>
                  <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
                    {formatShortDate(activeFile.updatedAt)} · {activeFile.content.length} chars
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isMarkdown && (
                    <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 dark:bg-slate-800 mr-1">
                      <button
                        type="button"
                        onClick={() => setMode("edit")}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                          mode === "edit"
                            ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-100"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode("preview")}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                          mode === "preview"
                            ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-100"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadActive}
                    aria-label={`Download ${activeFile.name}`}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = files.find((f) => f.name !== activeFile.name);
                      onDeleteFile(activeFile.name);
                      setSelectedName(next?.name ?? "");
                    }}
                    aria-label={`Delete ${activeFile.name}`}
                    className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto scroll-thin">
                {isMarkdown && mode === "preview" ? (
                  <div className="max-w-3xl mx-auto px-6 py-6">
                    <Markdown content={activeFile.content} />
                  </div>
                ) : (
                  <textarea
                    value={activeFile.content}
                    onChange={(e) => onSaveFile(activeFile.name, e.target.value)}
                    spellCheck={false}
                    className="w-full h-full min-h-[360px] resize-none bg-transparent p-5 font-mono text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none"
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
