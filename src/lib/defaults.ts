import type { AppState, Persona, VoiceProfile } from "../types";

export const STORAGE_KEY = "relay_assistant_state_v1";

export const BUILT_IN_VOICES: VoiceProfile[] = [
  {
    id: "kore",
    name: "Kore",
    baseVoice: "Kore",
    style: "Clear, composed, warm assistant tone",
    language: "en-US",
    isCustom: false,
  },
  {
    id: "puck",
    name: "Puck",
    baseVoice: "Puck",
    style: "Upbeat, crisp, conversational delivery",
    language: "en-US",
    isCustom: false,
  },
  {
    id: "charon",
    name: "Charon",
    baseVoice: "Charon",
    style: "Calm, grounded, measured pacing",
    language: "en-US",
    isCustom: false,
  },
  {
    id: "fenrir",
    name: "Fenrir",
    baseVoice: "Fenrir",
    style: "Confident, direct, steady cadence",
    language: "en-US",
    isCustom: false,
  },
  {
    id: "zephyr",
    name: "Zephyr",
    baseVoice: "Zephyr",
    style: "Light, bright, friendly pacing",
    language: "en-US",
    isCustom: false,
  },
];

export const VOICE_LANGUAGES = [
  { code: "en-US", label: "English (US)" },
  { code: "en-GB", label: "English (UK)" },
  { code: "en-AU", label: "English (Australia)" },
  { code: "es-ES", label: "Spanish" },
  { code: "fr-FR", label: "French" },
  { code: "de-DE", label: "German" },
  { code: "pt-BR", label: "Portuguese (BR)" },
  { code: "it-IT", label: "Italian" },
  { code: "ja-JP", label: "Japanese" },
  { code: "hi-IN", label: "Hindi" },
];

export const PERSONAS: Persona[] = [
  {
    id: "general",
    name: "General Assistant",
    description: "Practical, proactive helper for tasks, notes, research, and daily planning.",
    prompt:
      "You are proactive, practical, and concise. Break complex requests into clear steps, take action with tools when appropriate, and keep recommendations realistic for a free, lightweight Linux + Windows setup.",
  },
  {
    id: "research",
    name: "Research Analyst",
    description: "Verifies facts via web search, compares options, and saves structured briefs.",
    prompt:
      "Act as a thorough research analyst. Prefer primary sources, compare trade-offs clearly in tables or concise bullets, cite links when searching the web, and offer to save reports to AssistantWorkspace.",
  },
  {
    id: "builder",
    name: "Python & Automation",
    description: "Focuses on cross-platform Python tools, Open WebUI, MCP servers, and scripts.",
    prompt:
      "Act as a senior Python & automation engineer. Write clean, cross-platform code using pathlib (Windows + Linux compatible) with minimal RAM footprint and clear setup instructions. Never use Docker when lightweight Python suffices.",
  },
  {
    id: "planner",
    name: "Daily Planner",
    description: "Helps prioritize tasks, resolve bottlenecks, and create focused daily schedules.",
    prompt:
      "Act as a calm, structured executive planner. Prioritize ruthlessly (top 3 outcomes max), convert vague goals into concrete tasks using add_task, and keep schedules realistic.",
  },
];

const nowIso = new Date().toISOString();

export const INITIAL_STATE: AppState = {
  threads: [
    {
      id: "thread_welcome",
      title: "Getting started with Relay",
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: [
        {
          id: "msg_welcome_1",
          role: "assistant",
          text:
            "Your personal assistant workspace is ready. You can chat with me directly using live **tasks**, **long-term memory**, **workspace files**, and **web search**—or jump to **Open WebUI Setup** in the sidebar to download your lightweight Linux/Windows install scripts and custom Python toolkit.\n\nTry asking me:\n- *\"Check today's date and add a high-priority task to install Open WebUI with uv\"*\n- *\"Search the web for the latest Open WebUI MCP setup using mcpo\"*\n- *\"Write a cross-platform Python folder organizer script to scripts/organize.py\"*",
          createdAt: nowIso,
        },
      ],
    },
  ],
  activeThreadId: "thread_welcome",
  tasks: [
    {
      id: 1,
      title: "Install uv and Open WebUI lightweight virtual environment",
      priority: "high",
      due: "This week",
      done: false,
      created_at: nowIso.slice(0, 19),
    },
    {
      id: 2,
      title: "Connect free cloud model provider in Open WebUI Connections",
      priority: "high",
      due: "This week",
      done: false,
      created_at: nowIso.slice(0, 19),
    },
    {
      id: 3,
      title: "Paste Personal Assistant Toolkit into Open WebUI Tools",
      priority: "medium",
      due: "",
      done: false,
      created_at: nowIso.slice(0, 19),
    },
    {
      id: 4,
      title: "Set up Telegram morning briefing script with cron or Task Scheduler",
      priority: "low",
      due: "",
      done: false,
      created_at: nowIso.slice(0, 19),
    },
  ],
  memories: [
    {
      id: "mem_os",
      content: "Runs across both Linux and Windows; prefers cross-platform Python scripts using pathlib.",
      category: "hardware",
      active: true,
      createdAt: nowIso,
    },
    {
      id: "mem_specs",
      content: "Laptop has 8GB RAM and AMD Ryzen 5500U with integrated graphics — avoid Docker and heavy local LLMs.",
      category: "hardware",
      active: true,
      createdAt: nowIso,
    },
    {
      id: "mem_budget",
      content: "Prefers free ($0) tools and cloud free tiers (Gemini / Groq) paired with local UI and files.",
      category: "preference",
      active: true,
      createdAt: nowIso,
    },
    {
      id: "mem_hub",
      content: "Selected Open WebUI as the primary self-hosted personal assistant hub.",
      category: "project",
      active: true,
      createdAt: nowIso,
    },
  ],
  workspaceFiles: [
    {
      name: "welcome.md",
      content: `# AssistantWorkspace

This folder mirrors \`~/AssistantWorkspace\` used by the **Personal Assistant Toolkit** in Open WebUI.

## Cross-Platform Stack ($0)
- **Hub**: Open WebUI installed via \`uv\` + Python 3.11 (low RAM, no Docker)
- **Hardware**: AMD Ryzen 5500U · 8GB RAM · Integrated graphics
- **Brains**: Free-tier cloud APIs (Gemini or Groq) connected in Open WebUI
- **Optional offline backup**: Tiny local Ollama model (\`qwen2.5:1.5b\`) for private offline notes

## Syncing Between Relay and Open WebUI
1. Export your tasks from the **Tasks** tab as \`_assistant_tasks.json\`.
2. Drop \`_assistant_tasks.json\` into your local \`~/AssistantWorkspace\` folder.
3. Download your customized \`assistant_tools.py\` from **Open WebUI Setup**.
`,
      updatedAt: nowIso,
    },
    {
      name: "roadmap.md",
      content: `# Assistant Upgrade Roadmap

1. **Core Hub**: Install Open WebUI via \`uv\`, turn on Memory, DuckDuckGo web search, and upload personal docs to Knowledge.
2. **Custom Tools**: Enable the Personal Assistant Toolkit (\`assistant_tools.py\`) for tasks, notes, and file operations.
3. **MCP Servers**: Add \`mcpo\` to bridge Filesystem, Fetch, SQLite memory, or GitHub tools into Open WebUI.
4. **Proactive Briefing**: Schedule \`daily_briefing.py\` via \`cron\` (Linux) or Task Scheduler (Windows) to push a morning digest to Telegram.
`,
      updatedAt: nowIso,
    },
  ],
  knowledgeDocs: [
    {
      id: "doc_hardware_guide",
      title: "Hardware & Stack Notes",
      fileName: "stack-notes.md",
      content: `Target platforms: Linux and Windows.
Specs: 8GB RAM, AMD Ryzen 5500U, integrated VRAM.
Constraint: Keep total cost at $0. Avoid Docker Desktop on Windows and avoid running 7B+ models locally.
Open WebUI install method: uv venv with Python 3.11 + uv pip install open-webui.
OpenAI-compatible free endpoints:
- Groq: https://api.groq.com/openai/v1
- Google Gemini: https://generativelanguage.googleapis.com/v1beta/openai
Built-in Open WebUI features to enable: Personalization > Memory, Web Search > duckduckgo, Workspace > Knowledge.`,
      attached: true,
      updatedAt: nowIso,
    },
  ],
  settings: {
    assistantName: "Relay",
    activePersonaId: "general",
    customPersonaPrompt: "",
    enableTools: true,
    enableWebSearch: false,
    theme: "light",
    voiceMode: "studio",
    activeVoiceId: "kore",
    browserVoiceName: "",
    autoSpeak: false,
    customVoices: [],
  },
};

const WEBSEARCH_MIGRATION_KEY = "relay_websearch_default_off_v1";

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(WEBSEARCH_MIGRATION_KEY, "1");
      return INITIAL_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const needsSearchMigration = !localStorage.getItem(WEBSEARCH_MIGRATION_KEY);
    const mergedSettings = {
      ...INITIAL_STATE.settings,
      ...(parsed.settings ?? {}),
      ...(needsSearchMigration ? { enableWebSearch: false } : {}),
      customVoices: Array.isArray(parsed.settings?.customVoices)
        ? parsed.settings.customVoices
        : [],
    };
    if (needsSearchMigration) {
      localStorage.setItem(WEBSEARCH_MIGRATION_KEY, "1");
    }
    return {
      threads: Array.isArray(parsed.threads) && parsed.threads.length > 0 ? parsed.threads : INITIAL_STATE.threads,
      activeThreadId:
        typeof parsed.activeThreadId === "string" && parsed.threads?.some((t) => t.id === parsed.activeThreadId)
          ? parsed.activeThreadId
          : parsed.threads?.[0]?.id ?? INITIAL_STATE.activeThreadId,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : INITIAL_STATE.tasks,
      memories: Array.isArray(parsed.memories) ? parsed.memories : INITIAL_STATE.memories,
      workspaceFiles: Array.isArray(parsed.workspaceFiles) ? parsed.workspaceFiles : INITIAL_STATE.workspaceFiles,
      knowledgeDocs: Array.isArray(parsed.knowledgeDocs) ? parsed.knowledgeDocs : INITIAL_STATE.knowledgeDocs,
      settings: mergedSettings,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
