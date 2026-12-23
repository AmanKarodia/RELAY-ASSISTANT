import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// TTS models require v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface TaskItem {
  id: number;
  title: string;
  priority: "low" | "medium" | "high";
  due: string;
  done: boolean;
  created_at: string;
}

interface MemoryItem {
  id: string;
  content: string;
  category: "preference" | "hardware" | "project" | "goal" | "personal";
  active: boolean;
  createdAt: string;
}

interface WorkspaceFile {
  name: string;
  content: string;
  updatedAt: string;
}

interface KnowledgeDoc {
  id: string;
  title: string;
  content: string;
  fileName: string;
}

interface ToolEvent {
  id: string;
  tool: string;
  summary: string;
  kind: "task" | "memory" | "workspace" | "system";
}

interface SourceCitation {
  url: string;
  title?: string;
}

const AGENT_TOOLS = [
  {
    type: "function" as const,
    name: "get_current_datetime",
    description: "Get the user's current local date, day of the week, and time.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "add_task",
    description: "Add a new task or reminder to the user's local task list (_assistant_tasks.json).",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Clear description of the task." },
        priority: {
          type: "string",
          enum: ["low", "medium", "high"],
          description: "Task priority: low, medium, or high.",
        },
        due: {
          type: "string",
          description: "Optional due date or time note (e.g., '2026-12-23' or 'Tomorrow morning').",
        },
      },
      required: ["title"],
    },
  },
  {
    type: "function" as const,
    name: "list_tasks",
    description: "List tasks from the user's local task list.",
    parameters: {
      type: "object",
      properties: {
        include_completed: {
          type: "boolean",
          description: "Set true to include completed tasks.",
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "complete_task",
    description: "Mark a task as completed by its numeric ID.",
    parameters: {
      type: "object",
      properties: {
        task_id: { type: "integer", description: "Numeric ID of the task." },
      },
      required: ["task_id"],
    },
  },
  {
    type: "function" as const,
    name: "save_memory",
    description:
      "Save an important long-term fact, preference, hardware constraint, or project detail about the user so it is remembered in future chats.",
    parameters: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "Concise factual statement to remember about the user.",
        },
        category: {
          type: "string",
          enum: ["preference", "hardware", "project", "goal", "personal"],
          description: "Category of the memory item.",
        },
      },
      required: ["content"],
    },
  },
  {
    type: "function" as const,
    name: "list_workspace_files",
    description: "List all files stored inside the user's AssistantWorkspace folder.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "read_workspace_file",
    description: "Read the text content of a file inside AssistantWorkspace.",
    parameters: {
      type: "object",
      properties: {
        filename: {
          type: "string",
          description: "Relative file path inside AssistantWorkspace (e.g., 'welcome.md' or 'notes/plan.md').",
        },
      },
      required: ["filename"],
    },
  },
  {
    type: "function" as const,
    name: "write_workspace_file",
    description: "Create or overwrite a text, markdown, JSON, or code file inside AssistantWorkspace.",
    parameters: {
      type: "object",
      properties: {
        filename: {
          type: "string",
          description: "Relative file path inside AssistantWorkspace (e.g., 'notes/ideas.md' or 'scripts/check.py').",
        },
        content: {
          type: "string",
          description: "Full file content to write.",
        },
      },
      required: ["filename", "content"],
    },
  },
];

function sanitizeWorkspaceFilename(raw: string): string {
  const normalized = String(raw || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .join("/");
  return normalized || "note.md";
}

function extractSources(steps: unknown): SourceCitation[] {
  const seen = new Set<string>();
  const sources: SourceCitation[] = [];
  if (!Array.isArray(steps)) return sources;
  for (const step of steps) {
    if (step && typeof step === "object" && (step as { type?: string }).type === "model_output") {
      const content = (step as { content?: unknown[] }).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (block && typeof block === "object" && (block as { type?: string }).type === "text") {
          const annotations = (block as { annotations?: unknown[] }).annotations;
          if (!Array.isArray(annotations)) continue;
          for (const ann of annotations) {
            if (
              ann &&
              typeof ann === "object" &&
              (ann as { type?: string }).type === "url_citation" &&
              typeof (ann as { url?: string }).url === "string"
            ) {
              const url = (ann as { url: string }).url;
              if (!seen.has(url)) {
                seen.add(url);
                sources.push({
                  url,
                  title: typeof (ann as { title?: string }).title === "string" ? (ann as { title: string }).title : undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || status === 403) {
    return {
      status: 403,
      message: "The API key was rejected. Please verify your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message: "Rate limit or quota reached. Please wait a moment and try again, or check your billing tier in Settings > Secrets.",
    };
  }
  if (raw.includes("NOT_FOUND") || status === 404) {
    return {
      status: 404,
      message: "The requested model endpoint was not found. Please retry in a moment.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw.length > 260 ? `${raw.slice(0, 260)}…` : raw,
  };
}

function buildSystemInstruction(params: {
  assistantName: string;
  personaPrompt: string;
  localDateTime: string;
  memories: MemoryItem[];
  tasks: TaskItem[];
  workspaceFiles: WorkspaceFile[];
  knowledgeDocs: KnowledgeDoc[];
  enableTools: boolean;
  enableWebSearch: boolean;
}): string {
  const activeMemories = params.memories.filter((m) => m.active);
  const memoryBlock =
    activeMemories.length > 0
      ? activeMemories.map((m) => `- [${m.category}] ${m.content}`).join("\n")
      : "- (No saved memories yet)";

  const openTasks = params.tasks.filter((t) => !t.done);
  const taskSummary =
    openTasks.length > 0
      ? openTasks
          .slice(0, 20)
          .map((t) => `- #${t.id} (${t.priority}) ${t.title}${t.due ? ` [due: ${t.due}]` : ""}`)
          .join("\n")
      : "- (No open tasks)";

  const fileList =
    params.workspaceFiles.length > 0
      ? params.workspaceFiles.map((f) => `- ${f.name}`).join("\n")
      : "- (Workspace is empty)";

  const docsBlock =
    params.knowledgeDocs.length > 0
      ? params.knowledgeDocs
          .map(
            (d) =>
              `### Reference: ${d.title} (${d.fileName})\n${d.content.slice(0, 6000)}${
                d.content.length > 6000 ? "\n[...truncated]" : ""
              }`
          )
          .join("\n\n")
      : "";

  return [
    `You are ${params.assistantName || "Relay"}, a capable, practical personal AI assistant agent.`,
    params.personaPrompt,
    "",
    `Current local date/time: ${params.localDateTime || new Date().toISOString()}`,
    "",
    "Long-term memories about the user:",
    memoryBlock,
    "",
    `Open tasks snapshot (${openTasks.length} open / ${params.tasks.length} total):`,
    taskSummary,
    "",
    "Files currently in AssistantWorkspace:",
    fileList,
    docsBlock ? `\nAttached Knowledge Base documents:\n${docsBlock}` : "",
    "",
    "Operating guidelines:",
    "- Be concise, practical, and direct. Use clean Markdown (headings, bullet lists, tables, code blocks) when helpful.",
    params.enableTools
      ? "- You have real tools to manage tasks, save long-term memories, and read/write files inside AssistantWorkspace. When the user asks you to remember something, track a task, check files, or write a note/script, actually invoke the appropriate tool rather than just describing it."
      : "- Workspace/task/memory tools are currently toggled off for this turn.",
    params.enableWebSearch
      ? "- Google Search grounding is enabled. Use it whenever up-to-date web facts, documentation, or current events are helpful."
      : "",
    "- Never ask the user to paste secret API keys into chat. Keep solutions cross-platform (Linux and Windows) and lightweight when relevant to their hardware.",
  ]
    .filter(Boolean)
    .join("\n");
}

function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  state: {
    tasks: TaskItem[];
    memories: MemoryItem[];
    workspaceFiles: WorkspaceFile[];
    localDateTime: string;
  },
  events: ToolEvent[],
  mutations: { tasksChanged: boolean; memoriesChanged: boolean; filesChanged: boolean }
): string {
  const makeEventId = () => `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  switch (name) {
    case "get_current_datetime": {
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Checked local date/time (${state.localDateTime})`,
        kind: "system",
      });
      return JSON.stringify({ local_datetime: state.localDateTime });
    }

    case "add_task": {
      const title = String(args.title || "").trim();
      if (!title) return JSON.stringify({ error: "Task title is required." });
      const rawPrio = String(args.priority || "medium").toLowerCase();
      const priority: TaskItem["priority"] =
        rawPrio === "high" || rawPrio === "low" ? rawPrio : "medium";
      const due = String(args.due || "").trim();
      const id = state.tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
      const newTask: TaskItem = {
        id,
        title,
        priority,
        due,
        done: false,
        created_at: new Date().toISOString().slice(0, 19),
      };
      state.tasks.push(newTask);
      mutations.tasksChanged = true;
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Added task #${id}: ${title} (${priority}${due ? ` · due ${due}` : ""})`,
        kind: "task",
      });
      return JSON.stringify({ status: "added", task: newTask });
    }

    case "list_tasks": {
      const includeCompleted = Boolean(args.include_completed);
      const list = includeCompleted ? state.tasks : state.tasks.filter((t) => !t.done);
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Listed ${list.length} ${includeCompleted ? "total" : "open"} task${list.length === 1 ? "" : "s"}`,
        kind: "task",
      });
      return JSON.stringify({ count: list.length, tasks: list });
    }

    case "complete_task": {
      const taskId = Number(args.task_id);
      const found = state.tasks.find((t) => t.id === taskId);
      if (!found) {
        return JSON.stringify({ error: `Task #${taskId} not found.` });
      }
      found.done = true;
      mutations.tasksChanged = true;
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Completed task #${found.id}: ${found.title}`,
        kind: "task",
      });
      return JSON.stringify({ status: "completed", task: found });
    }

    case "save_memory": {
      const content = String(args.content || "").trim();
      if (!content) return JSON.stringify({ error: "Memory content is required." });
      const rawCat = String(args.category || "personal").toLowerCase();
      const allowed: MemoryItem["category"][] = [
        "preference",
        "hardware",
        "project",
        "goal",
        "personal",
      ];
      const category: MemoryItem["category"] = allowed.includes(rawCat as MemoryItem["category"])
        ? (rawCat as MemoryItem["category"])
        : "personal";
      const existing = state.memories.find(
        (m) => m.content.toLowerCase() === content.toLowerCase()
      );
      if (existing) {
        existing.active = true;
        return JSON.stringify({ status: "already_exists", memory: existing });
      }
      const item: MemoryItem = {
        id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        content,
        category,
        active: true,
        createdAt: new Date().toISOString(),
      };
      state.memories.push(item);
      mutations.memoriesChanged = true;
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Saved memory: ${content}`,
        kind: "memory",
      });
      return JSON.stringify({ status: "saved", memory: item });
    }

    case "list_workspace_files": {
      const names = state.workspaceFiles.map((f) => f.name).sort();
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Listed ${names.length} workspace file${names.length === 1 ? "" : "s"}`,
        kind: "workspace",
      });
      return JSON.stringify({ count: names.length, files: names });
    }

    case "read_workspace_file": {
      const filename = sanitizeWorkspaceFilename(String(args.filename || ""));
      const found = state.workspaceFiles.find(
        (f) => f.name.toLowerCase() === filename.toLowerCase()
      );
      if (!found) {
        return JSON.stringify({ error: `File '${filename}' not found in AssistantWorkspace.` });
      }
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `Read ${found.name}`,
        kind: "workspace",
      });
      return JSON.stringify({ filename: found.name, content: found.content });
    }

    case "write_workspace_file": {
      const filename = sanitizeWorkspaceFilename(String(args.filename || ""));
      const content = String(args.content ?? "");
      const now = new Date().toISOString();
      const idx = state.workspaceFiles.findIndex(
        (f) => f.name.toLowerCase() === filename.toLowerCase()
      );
      const action = idx >= 0 ? "Updated" : "Created";
      if (idx >= 0) {
        state.workspaceFiles[idx] = { name: state.workspaceFiles[idx].name, content, updatedAt: now };
      } else {
        state.workspaceFiles.push({ name: filename, content, updatedAt: now });
      }
      mutations.filesChanged = true;
      events.push({
        id: makeEventId(),
        tool: name,
        summary: `${action} ${filename} (${content.length} chars)`,
        kind: "workspace",
      });
      return JSON.stringify({ status: action.toLowerCase(), filename });
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "3mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const {
        history = [],
        userMessage = "",
        assistantName = "Relay",
        personaPrompt = "",
        localDateTime = new Date().toLocaleString(),
        memories = [],
        tasks = [],
        workspaceFiles = [],
        knowledgeDocs = [],
        enableTools = true,
        enableWebSearch = true,
      } = req.body ?? {};

      const cleanPrompt = String(userMessage || "").trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: "Message cannot be empty." });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const workingState = {
        tasks: Array.isArray(tasks) ? tasks.map((t: TaskItem) => ({ ...t })) : [],
        memories: Array.isArray(memories) ? memories.map((m: MemoryItem) => ({ ...m })) : [],
        workspaceFiles: Array.isArray(workspaceFiles)
          ? workspaceFiles.map((f: WorkspaceFile) => ({ ...f }))
          : [],
        localDateTime: String(localDateTime || new Date().toLocaleString()),
      };

      const mutations = {
        tasksChanged: false,
        memoriesChanged: false,
        filesChanged: false,
      };
      const toolEvents: ToolEvent[] = [];

      const systemInstruction = buildSystemInstruction({
        assistantName: String(assistantName || "Relay"),
        personaPrompt: String(personaPrompt || ""),
        localDateTime: workingState.localDateTime,
        memories: workingState.memories,
        tasks: workingState.tasks,
        workspaceFiles: workingState.workspaceFiles,
        knowledgeDocs: Array.isArray(knowledgeDocs) ? knowledgeDocs : [],
        enableTools: Boolean(enableTools),
        enableWebSearch: Boolean(enableWebSearch),
      });

      const tools: Array<Record<string, unknown>> = [];
      if (enableWebSearch) {
        tools.push({ type: "google_search" });
      }
      if (enableTools) {
        tools.push(...AGENT_TOOLS);
      }

      const recentHistory = Array.isArray(history) ? history.slice(-14) : [];
      const conversationInput: Array<Record<string, unknown>> = [];
      for (const turn of recentHistory) {
        if (!turn || !turn.text) continue;
        if (turn.role === "user") {
          conversationInput.push({
            type: "user_input",
            content: [{ type: "text", text: String(turn.text) }],
          });
        } else if (turn.role === "assistant") {
          conversationInput.push({
            type: "model_output",
            content: [{ type: "text", text: String(turn.text) }],
          });
        }
      }
      conversationInput.push({
        type: "user_input",
        content: [{ type: "text", text: cleanPrompt }],
      });

      let currentInput: Array<Record<string, unknown>> = conversationInput;
      let finalReply = "";
      let activeTools = tools;
      let notice: string | undefined;
      const allSources: SourceCitation[] = [];
      const seenUrls = new Set<string>();

      for (let iteration = 0; iteration < 6; iteration++) {
        let interaction;
        try {
          interaction = await ai.interactions.create({
            model: "gemini-helium",
            input: currentInput as never,
            system_instruction: systemInstruction,
            tools: activeTools.length > 0 ? (activeTools as never) : undefined,
            store: false,
          });
        } catch (callErr) {
          const formattedErr = formatGeminiError(callErr);
          const hasSearchTool = activeTools.some((t) => t.type === "google_search");
          if (formattedErr.status === 429 && hasSearchTool) {
            // Google Search grounding can have a separate free-tier quota; retry without it and notify transparently.
            activeTools = activeTools.filter((t) => t.type !== "google_search");
            notice =
              "Live web search hit a quota limit on this key, so this reply was answered without web search.";
            interaction = await ai.interactions.create({
              model: "gemini-helium",
              input: currentInput as never,
              system_instruction: systemInstruction,
              tools: activeTools.length > 0 ? (activeTools as never) : undefined,
              store: false,
            });
          } else {
            throw callErr;
          }
        }

        const steps = (interaction.steps ?? []) as Array<Record<string, unknown>>;

        for (const src of extractSources(steps)) {
          if (!seenUrls.has(src.url)) {
            seenUrls.add(src.url);
            allSources.push(src);
          }
        }

        const functionCalls = steps.filter((s) => s.type === "function_call");
        if (functionCalls.length === 0) {
          finalReply = (interaction.output_text ?? "").trim();
          break;
        }

        const resultSteps = functionCalls.map((call) => {
          const callId = String(call.id || "");
          const fnName = String(call.name || "");
          const rawArgs = call.arguments;
          let parsedArgs: Record<string, unknown> = {};
          if (rawArgs && typeof rawArgs === "object") {
            parsedArgs = rawArgs as Record<string, unknown>;
          } else if (typeof rawArgs === "string") {
            try {
              parsedArgs = JSON.parse(rawArgs);
            } catch {
              parsedArgs = {};
            }
          }
          const resultStr = executeToolCall(fnName, parsedArgs, workingState, toolEvents, mutations);
          return {
            type: "function_result",
            call_id: callId,
            name: fnName,
            result: resultStr,
          };
        });

        currentInput = [...currentInput, ...steps, ...resultSteps];
        finalReply = (interaction.output_text ?? "").trim();
      }

      if (!finalReply) {
        finalReply =
          toolEvents.length > 0
            ? "Completed the requested actions in your workspace."
            : "I didn't receive a text response. Please try rephrasing your request.";
      }

      res.json({
        reply: finalReply,
        sources: allSources,
        toolEvents,
        notice,
        statePatch: {
          tasks: mutations.tasksChanged ? workingState.tasks : undefined,
          memories: mutations.memoriesChanged ? workingState.memories : undefined,
          workspaceFiles: mutations.filesChanged ? workingState.workspaceFiles : undefined,
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/briefing", async (req, res) => {
    try {
      const {
        assistantName = "Relay",
        localDateTime = new Date().toLocaleString(),
        tasks = [],
        memories = [],
        workspaceFiles = [],
      } = req.body ?? {};

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const openTasks = Array.isArray(tasks) ? tasks.filter((t: TaskItem) => !t.done) : [];
      const activeMemories = Array.isArray(memories)
        ? memories.filter((m: MemoryItem) => m.active)
        : [];
      const files = Array.isArray(workspaceFiles)
        ? workspaceFiles.map((f: WorkspaceFile) => f.name)
        : [];

      const prompt = [
        `Generate a sharp, encouraging daily briefing for the user.`,
        `Current local date/time: ${localDateTime}`,
        `Open tasks (${openTasks.length}):`,
        openTasks.length > 0
          ? openTasks
              .map((t: TaskItem) => `- #${t.id} [${t.priority}] ${t.title}${t.due ? ` (due: ${t.due})` : ""}`)
              .join("\n")
          : "- None right now",
        `Workspace files: ${files.join(", ") || "None"}`,
        `Known context:`,
        activeMemories.map((m: MemoryItem) => `- ${m.content}`).join("\n") || "- None",
        "",
        "Structure with:",
        "1. Today's Top Priorities (max 3 actionable bullets)",
        "2. Quick Wins & Follow-ups",
        "3. One concrete next step to improve their personal assistant setup (Open WebUI / Python tools / MCP / automation)",
        "Keep it crisp and readable in under 200 words.",
      ].join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: `You are ${assistantName}, a concise, practical daily briefing assistant.`,
        store: false,
      });

      res.json({ briefing: interaction.output_text ?? "" });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts", async (req, res) => {
    try {
      const {
        text = "",
        voice = "Kore",
        style = "",
        language = "en-US",
        useCustomDesign = false,
      } = req.body ?? {};

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const cleaned = String(text || "")
        .replace(/```[\s\S]*?```/g, " (code block omitted) ")
        .replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/g, "$1")
        .replace(/[#*_`>|]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 3500);

      if (!cleaned) {
        res.status(400).json({ error: "No speakable text provided." });
        return;
      }

      const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      const safeVoice = allowedVoices.includes(String(voice)) ? String(voice) : "Kore";
      const safeLang = typeof language === "string" && language.trim() ? language.trim() : "en-US";
      const safeStyle = typeof style === "string" ? style.trim().slice(0, 400) : "";

      const model = useCustomDesign ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";

      const interaction = await audioAi.interactions.create({
        model,
        input: [
          {
            type: "text",
            text: cleaned,
            ...(safeStyle
              ? {
                  annotations: [
                    {
                      type: "speech_metadata" as const,
                      style: safeStyle,
                    },
                  ],
                }
              : {}),
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: safeLang,
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "Speech synthesis did not return audio data." });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Relay server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
