/**
 * Run extensions in a real Pi session driven by a scripted model.
 *
 * The session uses in-memory models, credentials, settings, and storage, plus
 * a temporary working directory, so it never touches the network or the
 * user's Pi configuration. Extension load and event errors, and scripted
 * responses the model never consumed, are reported as failures.
 */

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
  InMemoryCredentialStore,
  InMemoryModelsStore,
} from "@earendil-works/pi-ai";
import {
  type CreateAgentSessionOptions,
  createAgentSession,
  DefaultResourceLoader,
  type ExtensionError,
  type ExtensionFactory,
  type LoadExtensionsResult,
  ModelRuntime,
  SessionManager,
  SettingsManager,
  type ToolInfo,
} from "@earendil-works/pi-coding-agent";

/** Options for a scripted session. */
export interface SessionOptions {
  /**
   * Pi settings. Extensions' own keys are not part of `Settings`, so any
   * object is accepted.
   */
  settings?: Settings | Record<string, unknown>;

  /** Tool calls the model makes, one per turn, before it finishes. */
  calls?: ScriptedCall[];

  /** Restrict the active tools, as `--tools` does. */
  tools?: CreateAgentSessionOptions["tools"];

  /** Disable tools, as `--exclude-tools` does. */
  excludeTools?: CreateAgentSessionOptions["excludeTools"];
}

/** Pi's settings, which `SettingsManager.inMemory()` accepts. */
type Settings = NonNullable<Parameters<typeof SettingsManager.inMemory>[0]>;

/** A tool call for the scripted model to make. */
export interface ScriptedCall {
  /** Name of the tool to call. */
  tool: string;

  /** Arguments the model sends to the tool. */
  args: ToolArgs;
}

/** Tool call arguments, as the model would send them. */
type ToolArgs = Parameters<typeof fauxToolCall>[1];

/** What happened during a scripted session. */
export interface SessionOutcome {
  /** The system prompt as sent to the model. */
  prompt: string;

  /** Results of `calls`, in order. */
  results: ToolResult[];

  /** Tools registered in the session. */
  tools: ToolInfo[];

  /** Names of the active tools. */
  activeTools: string[];
}

/** A tool result as the model saw it, with its text content joined. */
export interface ToolResult {
  /** Name of the tool that produced the result. */
  toolName: string;

  /** Joined text content of the result. */
  text: string;

  /** Whether the model saw the result as an error. */
  isError: boolean;
}

/**
 * Start a Pi session with only the given extensions, play the scripted tool
 * calls, and report what happened.
 *
 * Throws if an extension fails to load or reports an error, or if the model
 * does not consume every scripted response.
 */
export async function runSession(
  extensions: ExtensionFactory[],
  options: SessionOptions = {},
): Promise<SessionOutcome> {
  const dir = await mkdtemp(join(tmpdir(), "pi-extension-test-"));

  try {
    return await runInDir(dir, extensions, options);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Run a session in `dir`. */
async function runInDir(
  dir: string,
  extensions: ExtensionFactory[],
  options: SessionOptions,
): Promise<SessionOutcome> {
  const faux = fauxProvider();
  const modelRuntime = await ModelRuntime.create({
    credentials: new InMemoryCredentialStore(),
    modelsStore: new InMemoryModelsStore(),
    modelsPath: null,
    refreshOnCreate: false,
  });
  modelRuntime.registerNativeProvider(faux.provider);

  const settingsManager = SettingsManager.inMemory(
    (options.settings ?? {}) as Settings,
  );

  // Load only the supplied extensions and none of the ambient resources.
  const resourceLoader = new DefaultResourceLoader({
    cwd: dir,
    agentDir: dir,
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
    extensionFactories: extensions,
  });
  await resourceLoader.reload();

  const loadErrors = resourceLoader.getExtensions().errors;
  if (loadErrors.length > 0) {
    throw new Error(formatLoadErrors(loadErrors));
  }

  const { session } = await createAgentSession({
    cwd: dir,
    agentDir: dir,
    model: faux.getModel(),
    modelRuntime,
    settingsManager,
    resourceLoader,
    sessionManager: SessionManager.inMemory(),
    tools: options.tools,
    excludeTools: options.excludeTools,
  });

  const extensionErrors: ExtensionError[] = [];

  try {
    // Fires `session_start`, which some extensions register tools in.
    await session.bindExtensions({
      onError: (error) => extensionErrors.push(error),
    });

    const calls = options.calls ?? [];
    // One tool-call response per scripted call, then a final plain response
    // that lets the agent loop finish.
    faux.setResponses([
      ...calls.map(({ tool, args }) =>
        fauxAssistantMessage(fauxToolCall(tool, args), {
          stopReason: "toolUse",
        }),
      ),
      fauxAssistantMessage("Done."),
    ]);

    await session.prompt("Go.");

    // A leftover response means the agent loop stopped before the scripted
    // calls ran to completion.
    const pendingResponses = faux.getPendingResponseCount();
    const problems: string[] = [];

    if (extensionErrors.length > 0) {
      problems.push(formatExtensionErrors(extensionErrors));
    }
    if (pendingResponses > 0) {
      problems.push(
        "Model script was not fully consumed: " +
          `${pendingResponses} response(s) left`,
      );
    }
    if (problems.length > 0) {
      throw new Error(problems.join("\n\n"));
    }

    const results = session.messages
      .filter((message) => message.role === "toolResult")
      .map((message) => ({
        toolName: message.toolName,
        text: message.content
          .map((part) => (part.type === "text" ? part.text : ""))
          .join(""),
        isError: message.isError,
      }));

    return {
      prompt: session.systemPrompt,
      results,
      tools: session.getAllTools(),
      activeTools: session.getActiveToolNames(),
    };
  } finally {
    session.dispose();
  }
}

/** Describe extensions that Pi failed to load. */
function formatLoadErrors(errors: LoadExtensionsResult["errors"]): string {
  return [
    "Failed to load extension(s):",
    ...errors.map(({ path, error }) => `- ${path}: ${error}`),
  ].join("\n");
}

/** Describe errors thrown by an extension event handler or tool. */
function formatExtensionErrors(errors: ExtensionError[]): string {
  return [
    "Extension error(s):",
    ...errors.map(
      ({ extensionPath, event, error }) =>
        `- ${extensionPath} (${event}): ${error}`,
    ),
  ].join("\n");
}
