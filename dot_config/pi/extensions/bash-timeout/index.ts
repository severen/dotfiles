/**
 * bash-timeout — apply a default timeout to bash tool calls
 *
 * This extension has the following behaviour:
 *
 * - The default timeout for the bash tool is 120 seconds by default. A
 *   different value can be set under `bashTimeout` in Pi's settings:
 *   `{ "bashTimeout": { "default": 300 } }`
 * - An explicit timeout from the model is left alone, so it can still opt into
 *   longer runs.
 * - A timeout of 0 means 'no timeout'. Pi's bash tool would otherwise reject
 *   0 as invalid.
 * - A system prompt rule tells the model about the default and the opt-out
 *   while the bash tool is active.
 */

import { homedir } from "node:os";
import {
  createBashToolDefinition,
  type ExtensionAPI,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

/** Pi's settings, which its package doesn't export a type for. */
type Settings = ReturnType<ExtensionAPI["getSettings"]>;

/** Default timeout in seconds (Claude Code's default). */
const DEFAULT_TIMEOUT_SECONDS = 120;

/** Key of this extension's object in Pi's settings. */
const SETTINGS_KEY = "bashTimeout";

/**
 * A regex to match a leading `~` in the `shellPath` setting, which Pi expands
 * to `$HOME`.
 */
const LEADING_TILDE = /^~(?=$|\/)/;

/**
 * Get the system prompt rule describing the default timeout and how to opt-out.
 */
function promptGuideline(timeout: number): string {
  return [
    `bash commands time out after ${timeout}s unless you pass \`timeout\``,
    "(seconds). For commands that legitimately run longer (builds, test",
    "suites, servers you will stop yourself), pass a larger `timeout`, or",
    "`timeout: 0` for no timeout at all. Avoid unbounded commands such as",
    "`find /`; scope searches to the relevant directory.",
  ].join(" ");
}

export default function (pi: ExtensionAPI) {
  // We register the tool once the session starts because settings can't be
  // read while the extension loads.
  pi.on("session_start", () => {
    const defaultTimeout = resolveDefaultTimeout(pi.getSettings());
    if (defaultTimeout !== undefined) {
      registerBashTool(pi, defaultTimeout);
    }
  });
}

/**
 * Resolve the default timeout from Pi's settings.
 *
 * @returns The timeout in seconds, or undefined if the extension is disabled.
 */
function resolveDefaultTimeout(settings: Settings): number | undefined {
  // Pi keeps keys it doesn't know, but its `Settings` type doesn't list them.
  const extra = settings as Record<string, unknown>;
  const config = extra[SETTINGS_KEY] as { default?: unknown } | undefined;
  const value = config?.default;

  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return DEFAULT_TIMEOUT_SECONDS;
  }

  return value === 0 ? undefined : value;
}

/**
 * Replace the built-in bash tool with one that applies the default timeout
 * and the `timeout: 0` opt-out, and describes both to the model.
 */
function registerBashTool(pi: ExtensionAPI, defaultTimeout: number): void {
  // Pass Pi's shell settings through, as Pi does for its own instance.
  const settings = pi.getSettings();
  const base = createBashToolDefinition(process.cwd(), {
    commandPrefix: settings.shellCommandPrefix,
    shellPath: settings.shellPath?.replace(LEADING_TILDE, homedir()),
  });

  const timeoutDescription =
    `Timeout in seconds (optional, default ${defaultTimeout};` +
    " 0 for no timeout)";

  pi.registerTool({
    ...base,

    parameters: Type.Object({
      command: base.parameters.properties.command,
      timeout: Type.Optional(Type.Number({ description: timeoutDescription })),
    }),

    // Overrides don't inherit the built-in guidelines, so keep Pi's.
    promptGuidelines: [
      ...(base.promptGuidelines ?? []),
      promptGuideline(defaultTimeout),
    ],

    execute: (toolCallId, { command, timeout }, signal, onUpdate, ctx) => {
      if (timeout === undefined) {
        timeout = defaultTimeout;
      } else if (timeout === 0) {
        timeout = undefined;
      }

      return base.execute(
        toolCallId,
        { command, timeout },
        signal,
        onUpdate,
        ctx,
      );
    },
  });
}
