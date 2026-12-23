import type { MemoryItem } from "../types";

export type TargetOS = "linux" | "windows";

export interface ToolkitOptions {
  workspaceDir: string;
  includeTasks: boolean;
  includeFiles: boolean;
  includeNoteSearch: boolean;
  includeWebReader: boolean;
  includeCalculator: boolean;
  includeSystemInfo: boolean;
}

export function generateInstallerScript(os: TargetOS, port: number = 8080): string {
  if (os === "linux") {
    return `#!/usr/bin/env bash
set -euo pipefail

# Lightweight Open WebUI installer for Linux (no Docker required)
# Ideal for 8GB RAM / integrated graphics systems.

if ! command -v uv >/dev/null 2>&1; then
  echo "Installing uv..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$PATH"
fi

VENV_DIR="$HOME/.openwebui-venv"
WORKSPACE_DIR="$HOME/AssistantWorkspace"

mkdir -p "$WORKSPACE_DIR"

if [ ! -d "$VENV_DIR" ]; then
  echo "Creating Python 3.11 virtual environment..."
  uv venv "$VENV_DIR" --python 3.11
fi

# shellcheck disable=SC1091
source "$VENV_DIR/bin/activate"
uv pip install --upgrade open-webui

echo ""
echo "Starting Open WebUI on http://localhost:${port}"
echo "Workspace folder ready at: $WORKSPACE_DIR"
open-webui serve --port ${port}
`;
  }

  return `# Lightweight Open WebUI installer for Windows (PowerShell, no Docker)
# Ideal for 8GB RAM / Ryzen 5500U integrated graphics laptops.

$ErrorActionPreference = "Stop"

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Write-Host "Installing uv..."
  powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
  $env:PATH = "$env:USERPROFILE\\.local\\bin;$env:PATH"
}

$VenvDir = "$env:USERPROFILE\\.openwebui-venv"
$WorkspaceDir = "$env:USERPROFILE\\AssistantWorkspace"

New-Item -ItemType Directory -Force -Path $WorkspaceDir | Out-Null

if (-not (Test-Path $VenvDir)) {
  Write-Host "Creating Python 3.11 virtual environment..."
  uv venv $VenvDir --python 3.11
}

& "$VenvDir\\Scripts\\Activate.ps1"
uv pip install --upgrade open-webui

Write-Host ""
Write-Host "Starting Open WebUI on http://localhost:${port}"
Write-Host "Workspace folder ready at: $WorkspaceDir"
open-webui serve --port ${port}
`;
}

export function generateLauncherSnippet(os: TargetOS, port: number = 8080): string {
  if (os === "linux") {
    return `source ~/.openwebui-venv/bin/activate && open-webui serve --port ${port}`;
  }
  return `& "$env:USERPROFILE\\.openwebui-venv\\Scripts\\Activate.ps1"; open-webui serve --port ${port}`;
}

export function generateOpenWebUIToolPython(opts: ToolkitOptions): string {
  const imports: string[] = [
    "import json",
    "from datetime import datetime",
    "from pathlib import Path",
    "from pydantic import BaseModel, Field",
  ];
  if (opts.includeCalculator) {
    imports.push("import ast", "import operator");
  }
  if (opts.includeSystemInfo) {
    imports.push("import platform");
  }
  if (opts.includeWebReader) {
    imports.push("import urllib.request", "import re");
  }

  const defaultWs = opts.workspaceDir.trim() || "~/AssistantWorkspace";

  const methods: string[] = [];

  methods.push(`    def get_current_datetime(self) -> str:
        """Get the current local date, day of the week, and time."""
        return datetime.now().strftime("%A, %Y-%m-%d %H:%M:%S")`);

  if (opts.includeSystemInfo) {
    methods.push(`    def get_system_info(self) -> str:
        """Get basic OS and Python runtime details."""
        return (
            f"OS: {platform.system()} {platform.release()} ({platform.machine()}) | "
            f"Python: {platform.python_version()} | "
            f"Workspace: {self._get_workspace()}"
        )`);
  }

  if (opts.includeTasks) {
    methods.push(`    def _tasks_file(self) -> Path:
        return self._get_workspace() / "_assistant_tasks.json"

    def add_task(self, title: str, priority: str = "medium", due: str = "") -> str:
        """
        Add a new task or reminder to the user's local task list.
        :param title: Description of the task.
        :param priority: low, medium, or high.
        :param due: Optional due date or note.
        """
        tasks_path = self._tasks_file()
        tasks = json.loads(tasks_path.read_text(encoding="utf-8")) if tasks_path.exists() else []
        task_id = max((t["id"] for t in tasks), default=0) + 1
        tasks.append({
            "id": task_id,
            "title": title,
            "priority": priority.lower(),
            "due": due,
            "done": False,
            "created_at": datetime.now().isoformat(timespec="seconds"),
        })
        tasks_path.write_text(json.dumps(tasks, indent=2), encoding="utf-8")
        return f"Task #{task_id} added: '{title}' (priority: {priority})"

    def list_tasks(self, include_completed: bool = False) -> str:
        """
        List tasks from the user's local task list.
        :param include_completed: Set True to include finished tasks.
        """
        tasks_path = self._tasks_file()
        if not tasks_path.exists():
            return "No tasks found yet."
        tasks = json.loads(tasks_path.read_text(encoding="utf-8"))
        filtered = tasks if include_completed else [t for t in tasks if not t["done"]]
        if not filtered:
            return "All tasks are completed!"
        lines = []
        for t in filtered:
            mark = "[x]" if t["done"] else "[ ]"
            due_str = f" | Due: {t['due']}" if t.get("due") else ""
            lines.append(f"{mark} #{t['id']} ({t['priority']}): {t['title']}{due_str}")
        return "\\n".join(lines)

    def complete_task(self, task_id: int) -> str:
        """
        Mark a task as completed by its numeric ID.
        :param task_id: Numeric ID of the task.
        """
        tasks_path = self._tasks_file()
        if not tasks_path.exists():
            return "No tasks file found."
        tasks = json.loads(tasks_path.read_text(encoding="utf-8"))
        for t in tasks:
            if t["id"] == task_id:
                t["done"] = True
                tasks_path.write_text(json.dumps(tasks, indent=2), encoding="utf-8")
                return f"Marked task #{task_id} ('{t['title']}') as completed."
        return f"Task #{task_id} not found."`);
  }

  if (opts.includeFiles) {
    methods.push(`    def list_workspace_files(self) -> str:
        """List all files inside AssistantWorkspace."""
        ws = self._get_workspace()
        files = [
            str(p.relative_to(ws))
            for p in ws.rglob("*")
            if p.is_file() and p.name != "_assistant_tasks.json"
        ]
        if not files:
            return f"Workspace ({ws}) is currently empty."
        return "Files in AssistantWorkspace:\\n" + "\\n".join(f"- {f}" for f in sorted(files))

    def read_workspace_file(self, filename: str) -> str:
        """
        Read a text, markdown, JSON, or code file from AssistantWorkspace.
        :param filename: Relative path inside AssistantWorkspace.
        """
        target = self._safe_path(filename)
        if not target.exists():
            return f"File '{filename}' does not exist."
        return target.read_text(encoding="utf-8")

    def write_workspace_file(self, filename: str, content: str) -> str:
        """
        Create or overwrite a text, markdown, or code file inside AssistantWorkspace.
        :param filename: Relative path inside AssistantWorkspace.
        :param content: Full text content to write.
        """
        target = self._safe_path(filename)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        return f"Saved '{filename}' at {target}"`);
  }

  if (opts.includeNoteSearch) {
    methods.push(`    def search_workspace_notes(self, query: str) -> str:
        """
        Search text across all markdown, txt, json, and python files in AssistantWorkspace.
        :param query: Case-insensitive keyword or phrase to search for.
        """
        ws = self._get_workspace()
        q = query.strip().lower()
        if not q:
            return "Please provide a search query."
        allowed = {".md", ".txt", ".json", ".py", ".csv", ".yaml", ".yml"}
        hits = []
        for p in sorted(ws.rglob("*")):
            if not p.is_file() or p.suffix.lower() not in allowed:
                continue
            try:
                for line_no, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
                    if q in line.lower():
                        rel = p.relative_to(ws)
                        hits.append(f"{rel}:{line_no}: {line.strip()[:140]}")
                        if len(hits) >= 30:
                            break
            except OSError:
                continue
            if len(hits) >= 30:
                break
        return "\\n".join(hits) if hits else f"No matches found for '{query}'."`);
  }

  if (opts.includeWebReader) {
    methods.push(`    def fetch_webpage_text(self, url: str) -> str:
        """
        Fetch and extract readable plain text from a public HTTP/HTTPS webpage.
        :param url: Full URL starting with http:// or https://.
        """
        if not url.startswith(("http://", "https://")):
            return "Only http:// and https:// URLs are allowed."
        req = urllib.request.Request(url, headers={"User-Agent": "PersonalAssistantTool/1.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read(150_000).decode("utf-8", errors="ignore")
        cleaned = re.sub(r"<(script|style)[^>]*>.*?</\\1>", " ", raw, flags=re.S | re.I)
        cleaned = re.sub(r"<[^>]+>", " ", cleaned)
        cleaned = re.sub(r"\\s+", " ", cleaned).strip()
        return cleaned[:8000] if cleaned else "No readable text found."`);
  }

  if (opts.includeCalculator) {
    methods.push(`    def calculate(self, expression: str) -> str:
        """
        Safely evaluate a basic arithmetic expression (supports +, -, *, /, **, %, parentheses).
        :param expression: Math expression string, e.g. '(120 * 1.15) - 30'.
        """
        ops = {
            ast.Add: operator.add,
            ast.Sub: operator.sub,
            ast.Mult: operator.mul,
            ast.Div: operator.truediv,
            ast.Pow: operator.pow,
            ast.Mod: operator.mod,
            ast.USub: operator.neg,
        }

        def _eval(node):
            if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
                return node.value
            if isinstance(node, ast.BinOp) and type(node.op) in ops:
                return ops[type(node.op)](_eval(node.left), _eval(node.right))
            if isinstance(node, ast.UnaryOp) and type(node.op) in ops:
                return ops[type(node.op)](_eval(node.operand))
            raise ValueError("Unsupported expression")

        try:
            tree = ast.parse(expression, mode="eval")
            return f"{expression} = {_eval(tree.body)}"
        except Exception as exc:
            return f"Could not evaluate expression: {exc}"`);
  }

  return `${imports.join("\n")}


class Tools:
    class Valves(BaseModel):
        WORKSPACE_DIR: str = Field(
            default=${JSON.stringify(defaultWs)},
            description="Folder where the assistant is allowed to read/write files.",
        )

    def __init__(self):
        self.valves = self.Valves()

    def _get_workspace(self) -> Path:
        ws = Path(self.valves.WORKSPACE_DIR).expanduser().resolve()
        ws.mkdir(parents=True, exist_ok=True)
        return ws

    def _safe_path(self, filename: str) -> Path:
        ws = self._get_workspace()
        target = (ws / filename).resolve()
        if not target.is_relative_to(ws):
            raise ValueError("Access denied: path is outside AssistantWorkspace.")
        return target

${methods.join("\n\n")}
`;
}

export function generateMcpConfig(selected: {
  filesystem: boolean;
  fetch: boolean;
  sqlite: boolean;
  memory: boolean;
}): string {
  const servers: Record<string, Record<string, unknown>> = {};

  if (selected.filesystem) {
    servers.filesystem = {
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", "~/AssistantWorkspace"],
    };
  }
  if (selected.fetch) {
    servers.fetch = {
      command: "uvx",
      args: ["mcp-server-fetch"],
    };
  }
  if (selected.sqlite) {
    servers.sqlite = {
      command: "uvx",
      args: ["mcp-server-sqlite", "--db-path", "~/AssistantWorkspace/assistant.db"],
    };
  }
  if (selected.memory) {
    servers.memory = {
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-memory"],
    };
  }

  return JSON.stringify({ mcpServers: servers }, null, 2);
}

export function generateBriefingScript(workspaceDir: string): string {
  const defaultWs = workspaceDir.trim() || "~/AssistantWorkspace";
  return `"""
Daily Morning Briefing Script (Linux & Windows)
Reads _assistant_tasks.json from AssistantWorkspace and sends a summary to Telegram.

Environment variables required (set in OS scheduler or .env):
  TELEGRAM_BOT_TOKEN  - Bot token created with @BotFather
  TELEGRAM_CHAT_ID    - Your numeric chat ID
"""

import json
import os
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

WORKSPACE_DIR = Path(os.environ.get("ASSISTANT_WORKSPACE", ${JSON.stringify(defaultWs)})).expanduser()
TASKS_FILE = WORKSPACE_DIR / "_assistant_tasks.json"
BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "")


def build_briefing() -> str:
    today = datetime.now().strftime("%A, %B %d, %Y")
    lines = [f"Morning Briefing — {today}", ""]

    if not TASKS_FILE.exists():
        lines.append("No _assistant_tasks.json found yet.")
        return "\\n".join(lines)

    tasks = json.loads(TASKS_FILE.read_text(encoding="utf-8"))
    open_tasks = [t for t in tasks if not t.get("done")]
    order = {"high": 0, "medium": 1, "low": 2}
    open_tasks.sort(key=lambda t: order.get(str(t.get("priority", "medium")).lower(), 1))

    if not open_tasks:
        lines.append("All tasks are completed. Clear schedule today.")
    else:
        lines.append(f"Open tasks ({len(open_tasks)}):")
        for t in open_tasks[:10]:
            due = f" (due {t['due']})" if t.get("due") else ""
            lines.append(f"• [{t.get('priority', 'medium')}] #{t['id']} {t['title']}{due}")

    return "\\n".join(lines)


def send_telegram(message: str) -> None:
    if not BOT_TOKEN or not CHAT_ID:
        print(message)
        print("\\n(Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to push to Telegram.)")
        return
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage"
    payload = urllib.parse.urlencode({"chat_id": CHAT_ID, "text": message}).encode("utf-8")
    req = urllib.request.Request(url, data=payload, method="POST")
    with urllib.request.urlopen(req, timeout=15) as resp:
        print(f"Sent briefing (HTTP {resp.status}).")


if __name__ == "__main__":
    send_telegram(build_briefing())
`;
}

export function generateScheduleCommand(os: TargetOS): string {
  if (os === "linux") {
    return `# Add to crontab via: crontab -e
0 8 * * * /usr/bin/env python3 "$HOME/AssistantWorkspace/daily_briefing.py" >> "$HOME/AssistantWorkspace/briefing.log" 2>&1`;
  }
  return `# Run in PowerShell to trigger every morning at 8:00 AM:
$action = New-ScheduledTaskAction -Execute "python" -Argument "$env:USERPROFILE\\AssistantWorkspace\\daily_briefing.py"
$trigger = New-ScheduledTaskTrigger -Daily -At 8:00am
Register-ScheduledTask -TaskName "AssistantDailyBriefing" -Action $action -Trigger $trigger -Force`;
}

export function generateSystemPrompt(
  assistantName: string,
  personaPrompt: string,
  memories: MemoryItem[]
): string {
  const active = memories.filter((m) => m.active);
  return [
    `You are ${assistantName || "Relay"}, my personal AI assistant agent running in Open WebUI.`,
    "",
    personaPrompt.trim(),
    "",
    active.length > 0 ? "What you know about me:" : "",
    ...active.map((m) => `- ${m.content}`),
    "",
    "Working style:",
    "- Use my tools automatically when I ask about dates, tasks, notes, or files in AssistantWorkspace.",
    "- Prefer lightweight, cross-platform (Linux + Windows) Python solutions that work well on 8GB RAM.",
    "- Keep answers concise, actionable, and free of filler.",
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");
}
