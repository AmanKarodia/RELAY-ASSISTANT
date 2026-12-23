import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import type { MemoryItem, Persona } from "../types";
import {
  generateBriefingScript,
  generateInstallerScript,
  generateLauncherSnippet,
  generateMcpConfig,
  generateOpenWebUIToolPython,
  generateScheduleCommand,
  generateSystemPrompt,
  type TargetOS,
  type ToolkitOptions,
} from "../lib/generators";
import { copyToClipboard, downloadTextFile } from "../lib/download";

interface SetupViewProps {
  assistantName: string;
  activePersona: Persona;
  customPersonaPrompt: string;
  memories: MemoryItem[];
}

type SetupSection = "install" | "toolkit" | "mcp" | "briefing" | "prompt";

function CodeExportCard({
  title,
  filename,
  code,
  description,
  mime = "text/plain;charset=utf-8",
}: {
  title: string;
  filename: string;
  code: string;
  description?: string;
  mime?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</div>
          {description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile(filename, code, mime)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>
      <pre className="p-4 overflow-x-auto scroll-thin text-[12.5px] leading-relaxed font-mono bg-slate-50 dark:bg-[#0D1117] text-slate-800 dark:text-slate-200 max-h-[420px]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function SetupView({
  assistantName,
  activePersona,
  customPersonaPrompt,
  memories,
}: SetupViewProps) {
  const [os, setOs] = useState<TargetOS>("linux");
  const [section, setSection] = useState<SetupSection>("install");
  const [port, setPort] = useState(8080);

  const [toolkitOpts, setToolkitOpts] = useState<ToolkitOptions>({
    workspaceDir: "~/AssistantWorkspace",
    includeTasks: true,
    includeFiles: true,
    includeNoteSearch: true,
    includeWebReader: true,
    includeCalculator: true,
    includeSystemInfo: true,
  });

  const [mcpOpts, setMcpOpts] = useState({
    filesystem: true,
    fetch: true,
    sqlite: true,
    memory: false,
  });

  const installerCode = useMemo(() => generateInstallerScript(os, port), [os, port]);
  const launcherCode = useMemo(() => generateLauncherSnippet(os, port), [os, port]);
  const toolkitCode = useMemo(() => generateOpenWebUIToolPython(toolkitOpts), [toolkitOpts]);
  const mcpCode = useMemo(() => generateMcpConfig(mcpOpts), [mcpOpts]);
  const briefingCode = useMemo(
    () => generateBriefingScript(toolkitOpts.workspaceDir),
    [toolkitOpts.workspaceDir]
  );
  const scheduleCode = useMemo(() => generateScheduleCommand(os), [os]);
  const systemPrompt = useMemo(
    () =>
      generateSystemPrompt(
        assistantName,
        customPersonaPrompt.trim() || activePersona.prompt,
        memories
      ),
    [assistantName, customPersonaPrompt, activePersona.prompt, memories]
  );

  return (
    <div className="h-full overflow-y-auto scroll-thin px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Open WebUI Setup
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Free, lightweight scripts tailored for 8GB RAM &amp; AMD Ryzen 5500U systems (no Docker required).
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 shrink-0">
            <button
              type="button"
              onClick={() => setOs("linux")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                os === "linux"
                  ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-50 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Linux
            </button>
            <button
              type="button"
              onClick={() => setOs("windows")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                os === "windows"
                  ? "bg-white dark:bg-[#141921] text-slate-900 dark:text-slate-50 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Windows
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800">
          {(
            [
              { id: "install", label: "1. Install" },
              { id: "toolkit", label: "2. Python Toolkit" },
              { id: "mcp", label: "3. MCP Servers" },
              { id: "briefing", label: "4. Daily Briefing" },
              { id: "prompt", label: "5. System Prompt" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                section === tab.id
                  ? "border-blue-600 text-slate-900 dark:text-slate-50"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {section === "install" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921]">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Lightweight runtime
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Installs Open WebUI inside an isolated Python 3.11 virtual environment via <code className="font-mono">uv</code>, avoiding heavy Docker overhead.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921]">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Free cloud endpoints
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  In Open WebUI Admin Panel → Settings → Connections, add OpenAI-compatible URLs:
                  <br />
                  <code className="font-mono text-[11px] block mt-1 text-slate-700 dark:text-slate-300">
                    https://api.groq.com/openai/v1
                  </code>
                  <code className="font-mono text-[11px] block text-slate-700 dark:text-slate-300">
                    https://generativelanguage.googleapis.com/v1beta/openai
                  </code>
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921]">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Built-in switches
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Enable Personalization → Memory, Web Search → <code className="font-mono">duckduckgo</code>, and upload your notes to Workspace → Knowledge.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <label htmlFor="webui-port" className="text-slate-600 dark:text-slate-400 font-medium">
                Local port
              </label>
              <input
                id="webui-port"
                type="number"
                min={1024}
                max={65535}
                value={port}
                onChange={(e) => setPort(Math.max(1024, Math.min(65535, Number(e.target.value) || 8080)))}
                className="w-24 px-2.5 py-1.5 rounded-lg font-mono text-sm tabular-nums bg-white dark:bg-[#141921] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>

            <CodeExportCard
              title={os === "linux" ? "Linux installer (Bash)" : "Windows installer (PowerShell)"}
              filename={os === "linux" ? "setup_openwebui.sh" : "setup_openwebui.ps1"}
              description={
                os === "linux"
                  ? "Run with: bash setup_openwebui.sh"
                  : "Run in PowerShell: .\\setup_openwebui.ps1"
              }
              code={installerCode}
            />

            <CodeExportCard
              title="Daily launch command"
              filename={os === "linux" ? "start_openwebui.sh" : "start_openwebui.ps1"}
              description="Run this after initial install to restart Open WebUI quickly."
              code={launcherCode}
            />
          </div>
        )}

        {section === "toolkit" && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr] gap-3 items-center">
                <label
                  htmlFor="workspace-dir-input"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Local workspace path
                </label>
                <input
                  id="workspace-dir-input"
                  type="text"
                  value={toolkitOpts.workspaceDir}
                  onChange={(e) => setToolkitOpts((prev) => ({ ...prev, workspaceDir: e.target.value }))}
                  className="px-3 py-1.5 rounded-lg font-mono text-sm bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-sm">
                {(
                  [
                    { key: "includeTasks", label: "Task tracker (_assistant_tasks.json)" },
                    { key: "includeFiles", label: "Read / write workspace files" },
                    { key: "includeNoteSearch", label: "Full-text note search" },
                    { key: "includeWebReader", label: "Fetch webpage plain text" },
                    { key: "includeCalculator", label: "Safe arithmetic calculator" },
                    { key: "includeSystemInfo", label: "OS & Python info" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={toolkitOpts[item.key]}
                      onChange={() =>
                        setToolkitOpts((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <CodeExportCard
              title="Personal Assistant Toolkit for Open WebUI"
              filename="assistant_tools.py"
              description="Paste inside Open WebUI: Workspace → Tools → + Create New Tool, then enable it on your model."
              code={toolkitCode}
            />
          </div>
        )}

        {section === "mcp" && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141921] space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                Select MCP servers to bridge into Open WebUI using <code className="font-mono text-xs">mcpo</code> (<code className="font-mono text-xs">uvx mcpo --port 8000 --config mcp_config.json</code>).
              </p>
              <div className="flex flex-wrap gap-5 text-xs">
                {(
                  [
                    { key: "filesystem", label: "Filesystem (AssistantWorkspace)" },
                    { key: "fetch", label: "Web Fetch" },
                    { key: "sqlite", label: "SQLite Database" },
                    { key: "memory", label: "Knowledge Graph Memory" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={mcpOpts[item.key]}
                      onChange={() =>
                        setMcpOpts((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <CodeExportCard
              title="MCP server configuration"
              filename="mcp_config.json"
              description="Then add http://localhost:8000 as an OpenAPI Tool Server in Open WebUI Settings → Tools."
              code={mcpCode}
              mime="application/json"
            />
          </div>
        )}

        {section === "briefing" && (
          <div className="space-y-5">
            <CodeExportCard
              title="Proactive Telegram briefing script"
              filename="daily_briefing.py"
              description="Reads your exported _assistant_tasks.json and delivers a prioritized digest each morning."
              code={briefingCode}
            />
            <CodeExportCard
              title={os === "linux" ? "Linux cron schedule (8:00 AM daily)" : "Windows Task Scheduler command (8:00 AM daily)"}
              filename={os === "linux" ? "briefing_cron.txt" : "register_briefing_task.ps1"}
              description={
                os === "linux"
                  ? "Schedules daily_briefing.py without keeping Open WebUI running in the background."
                  : "Registers a lightweight native Windows Scheduled Task."
              }
              code={scheduleCode}
            />
          </div>
        )}

        {section === "prompt" && (
          <div className="space-y-5">
            <CodeExportCard
              title="Custom model system prompt"
              filename="openwebui_system_prompt.md"
              description="Generated from your active persona and active long-term memories. Paste into Open WebUI: Workspace → Models → Edit."
              code={systemPrompt}
            />
          </div>
        )}
      </div>
    </div>
  );
}
