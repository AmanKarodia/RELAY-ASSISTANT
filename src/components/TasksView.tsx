import { useRef, useState } from "react";
import { Check, Download, Plus, Search, Trash2, Upload } from "lucide-react";
import type { Priority, TaskItem } from "../types";
import { downloadTextFile } from "../lib/download";

interface TasksViewProps {
  tasks: TaskItem[];
  onAddTask: (title: string, priority: Priority, due: string) => void;
  onToggleTask: (id: number) => void;
  onUpdatePriority: (id: number, priority: Priority) => void;
  onDeleteTask: (id: number) => void;
  onImportTasks: (tasks: TaskItem[]) => void;
}

type StatusFilter = "open" | "completed" | "all";

export function TasksView({
  tasks,
  onAddTask,
  onToggleTask,
  onUpdatePriority,
  onDeleteTask,
  onImportTasks,
}: TasksViewProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [due, setDue] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [search, setSearch] = useState("");
  const [importError, setImportError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openCount = tasks.filter((t) => !t.done).length;
  const doneCount = tasks.filter((t) => t.done).length;
  const highCount = tasks.filter((t) => !t.done && t.priority === "high").length;

  const filtered = tasks
    .filter((t) => {
      if (statusFilter === "open" && t.done) return false;
      if (statusFilter === "completed" && !t.done) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return t.title.toLowerCase().includes(q) || (t.due || "").toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const order: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
      return order[a.priority] - order[b.priority] || a.id - b.id;
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask(title.trim(), priority, due.trim());
    setTitle("");
    setDue("");
  };

  const handleExport = () => {
    downloadTextFile("_assistant_tasks.json", JSON.stringify(tasks, null, 2), "application/json");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("Expected a JSON array of tasks.");
      const normalized: TaskItem[] = parsed
        .filter((item) => item && typeof item.title === "string")
        .map((item, idx) => ({
          id: Number.isInteger(item.id) ? item.id : idx + 1,
          title: String(item.title),
          priority: item.priority === "high" || item.priority === "low" ? item.priority : "medium",
          due: typeof item.due === "string" ? item.due : "",
          done: Boolean(item.done),
          created_at:
            typeof item.created_at === "string" ? item.created_at : new Date().toISOString().slice(0, 19),
        }));
      onImportTasks(normalized);
      setImportError("");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Could not import tasks JSON.");
    }
  };

  const priorityTextColor = (p: Priority) => {
    if (p === "high") return "text-red-600 dark:text-red-400";
    if (p === "medium") return "text-amber-600 dark:text-amber-400";
    return "text-slate-500 dark:text-slate-400";
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Tasks
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {openCount} open · {highCount} high priority · {doneCount} completed · Compatible with{" "}
              <code className="font-mono text-xs text-slate-700 dark:text-slate-300">
                _assistant_tasks.json
              </code>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141921] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141921] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {importError && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
            {importError}
          </div>
        )}

        {/* Quick add form */}
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-[1fr_130px_160px_auto] gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921]"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task or reminder…"
            className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
            aria-label="Priority"
            className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <input
            type="text"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            placeholder="Due note (optional)"
            className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>Add task</span>
          </button>
        </form>

        {/* Filter & Search bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            {(
              [
                { id: "open", label: `Open (${openCount})` },
                { id: "completed", label: `Completed (${doneCount})` },
                { id: "all", label: `All (${tasks.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-50 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg text-sm bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            />
          </div>
        </div>

        {/* High-density table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921]">
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No tasks match this view
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add a task above, or ask the assistant in chat to create one for you.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 pl-4 pr-2 w-12">Done</th>
                  <th className="py-2.5 px-2 w-14">ID</th>
                  <th className="py-2.5 px-3">Task</th>
                  <th className="py-2.5 px-3 w-28">Priority</th>
                  <th className="py-2.5 px-3 w-36">Due</th>
                  <th className="py-2.5 pr-4 pl-2 w-14 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-sm">
                {filtered.map((task) => (
                  <tr
                    key={task.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={task.done ? `Reopen task #${task.id}` : `Complete task #${task.id}`}
                        className={`w-5 h-5 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                          task.done
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-slate-300 dark:border-slate-600 hover:border-blue-500"
                        }`}
                      >
                        {task.done && <Check className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      #{task.id}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          task.done
                            ? "line-through text-slate-400 dark:text-slate-500"
                            : "text-slate-900 dark:text-slate-100"
                        }
                      >
                        {task.title}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={task.priority}
                        onChange={(e) => onUpdatePriority(task.id, e.target.value as Priority)}
                        aria-label={`Priority for task #${task.id}`}
                        className={`bg-transparent text-xs font-medium capitalize focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded cursor-pointer ${priorityTextColor(
                          task.priority
                        )}`}
                      >
                        <option value="high" className="text-slate-900 bg-white dark:text-slate-100 dark:bg-slate-900">
                          High
                        </option>
                        <option value="medium" className="text-slate-900 bg-white dark:text-slate-100 dark:bg-slate-900">
                          Medium
                        </option>
                        <option value="low" className="text-slate-900 bg-white dark:text-slate-100 dark:bg-slate-900">
                          Low
                        </option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {task.due || "—"}
                    </td>
                    <td className="py-2.5 pr-4 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete task #${task.id}`}
                        className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
