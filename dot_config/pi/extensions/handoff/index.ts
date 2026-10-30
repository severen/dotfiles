/**
 * Handoff extension - transfer context to a new focused session
 *
 * Instead of compacting (which is lossy), handoff extracts what matters
 * for your next task and creates a new session with a generated prompt.
 *
 * Usage:
 *   /handoff now implement this for teams as well
 *   /handoff execute phase one of the plan
 *   /handoff check other places that need this fix
 *
 * The generated prompt appears as a draft in the editor for review/editing.
 */

import {
  type AssistantMessage,
  contentText,
  type Message,
  uuidv7,
} from "@earendil-works/pi-ai";
import {
  BorderedLoader,
  convertToLlm,
  type ExtensionAPI,
  serializeConversation,
} from "@earendil-works/pi-coding-agent";

/** that distills the old conversation
 * plus the user's goal into the opening prompt of the new thread.
 */
const SYSTEM_PROMPT = `You are a context transfer assistant. Given a conversation history and the user's goal for a new session, generate a focused prompt that:

1. Summarizes relevant context from the conversation (decisions made, approaches taken, key findings)
2. Lists any relevant files that were discussed or modified
3. Clearly states the next task based on the user's goal
4. Is self-contained — the new session should be able to proceed without the old conversation

Format your response as a prompt the user can send to start the new session. Be concise but include all necessary context. Do not include any preamble like "Here's the prompt" — just output the prompt itself.

Example output format:
## Context
We've been working on X. Key decisions:
- Decision 1
- Decision 2

Files involved:
- path/to/file1.ts
- path/to/file2.ts

## Task
[Clear description of what to do next based on user's goal]`;

/** Outcome of the generation step; `undefined` from the loader means aborted. */
type Generation = { text: string } | { error: string };

/**
 * Mirrors pi's getSummarizationFailure(), which `core/compaction` exports but
 * the package root does not re-export. `streamSimple().result()` resolves
 * rather than rejects, so a provider or setup failure arrives here as an
 * ordinary assistant message rather than a thrown error.
 */
function summarizationFailure(response: AssistantMessage): string | undefined {
  if (response.stopReason === "error") {
    return `Handoff failed: ${response.errorMessage || "Unknown error"}`;
  }
  if (response.stopReason === "length") {
    return "Handoff failed: hit the token cap, the prompt is incomplete";
  }
  if (response.content.some((block) => block.type === "toolCall")) {
    return "Handoff failed: unexpected tool call";
  }
  return undefined;
}

export default function (pi: ExtensionAPI) {
  pi.registerCommand("handoff", {
    description: "Transfer context to a new focused session",
    handler: async (args, ctx) => {
      if (ctx.mode !== "tui") {
        ctx.ui.notify("Handoff requires interactive mode", "error");
        return;
      }

      const model = ctx.model;
      if (!model) {
        ctx.ui.notify("No model selected", "error");
        return;
      }

      const goal = args.trim();
      if (!goal) {
        ctx.ui.notify("Usage: /handoff <goal for new session>", "error");
        return;
      }

      // Use the canonical projection so the handoff sees exactly what the model
      // does: compaction-aware, with context edits applied and only the newest
      // compaction contributing a summary.
      const { messages } = ctx.sessionManager.buildSessionProjection();

      if (messages.length === 0) {
        ctx.ui.notify("No conversation to hand off", "error");
        return;
      }

      // Convert to LLM messages first (handles custom types like
      // bashExecution and custom) so the model cannot continue the transcript.
      const conversationText = serializeConversation(convertToLlm(messages));

      // Generate the handoff prompt with loader UI
      const result = await ctx.ui.custom<Generation | undefined>(
        (tui, theme, _kb, done) => {
          const loader = new BorderedLoader(
            tui,
            theme,
            "Generating handoff prompt...",
          );
          loader.onAbort = () => done(undefined);

          // One non-streaming completion over the serialized conversation;
          // aborting the loader aborts it.
          const doGenerate = async (): Promise<Generation | undefined> => {
            const userMessage: Message = {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `## Conversation History\n\n${conversationText}\n\n## User's Goal for New Session\n\n${goal}`,
                },
              ],
              timestamp: Date.now(),
            };

            // Inherit the session's reasoning level, the way pi's own
            // summarizers do (compaction's createSummarizationOptions()).
            // ctx.thinkingLevel is already clamped to model capabilities, so a
            // non-reasoning model reports "off" - which must not be forwarded,
            // since providers read the truthy string as *enable* thinking.
            const sessionLevel = ctx.thinkingLevel;
            const reasoning =
              sessionLevel && sessionLevel !== "off"
                ? { reasoning: sessionLevel }
                : {};

            const response = await ctx.modelRegistry
              .streamSimple(
                model,
                { systemPrompt: SYSTEM_PROMPT, messages: [userMessage] },
                {
                  signal: loader.signal,
                  cacheRetention: "none",
                  sessionId: uuidv7(),
                  ...reasoning,
                },
              )
              .result();

            if (response.stopReason === "aborted") {
              return undefined;
            }

            const failure = summarizationFailure(response);
            if (failure) {
              return { error: failure };
            }

            const text = contentText(response.content);
            if (!text.trim()) {
              return { error: "Handoff failed: empty response" };
            }

            return { text };
          };

          doGenerate()
            .then(done)
            .catch((err) => {
              console.error("Handoff generation failed:", err);
              done(undefined);
            });

          return loader;
        },
      );

      if (!result) {
        ctx.ui.notify("Cancelled", "info");
        return;
      }

      if ("error" in result) {
        ctx.ui.notify(result.error, "error");
        return;
      }

      // Let user edit the generated prompt
      const editedPrompt = await ctx.ui.editor(
        "Edit handoff prompt",
        result.text,
      );

      if (editedPrompt === undefined) {
        ctx.ui.notify("Cancelled", "info");
        return;
      }

      // Create new session with parent tracking. Use the replacement-session
      // context for post-switch UI work; the original ctx is stale after a
      // successful session replacement.
      const newSessionResult = await ctx.newSession({
        parentSession: ctx.sessionManager.getSessionFile(),
        withSession: async (replacementCtx) => {
          replacementCtx.ui.setEditorText(editedPrompt);
          replacementCtx.ui.notify("Handoff ready. Submit when ready.", "info");
        },
      });

      if (newSessionResult.cancelled) {
        ctx.ui.notify("New session cancelled", "info");
      }
    },
  });
}
