/**
 * End-to-end tests for the bash timeout extension in a real Pi session.
 *
 * The timeout tests use a short default so a command that sleeps just past it
 * can prove the limit without slowing the suite down. Settings and prompt
 * tests inspect the registered tool and the prompt sent to the model.
 */

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import {
  createCodemodeExtension,
  type ToolInfo,
} from "@earendil-works/pi-coding-agent";

import {
  runSession,
  type ScriptedCall,
  type SessionOptions,
  type SessionOutcome,
  type ToolResult,
} from "../testing/session.ts";

import bashTimeout from "./index.ts";

/**
 * Timeout used by the timing tests, chosen short enough to keep the suite fast.
 *
 * It serves as either the default or an explicit timeout, while the slow
 * commands sleep longer than it so the timeout can be observed.
 */
const SHORT_TIMEOUT = 0.3;

/** Settings with a short default timeout. */
const SHORT_SETTINGS = { bashTimeout: { default: SHORT_TIMEOUT } };

/** Pi's status line when a command hits its timeout. */
const TIMED_OUT = new RegExp(
  `Command timed out after ${SHORT_TIMEOUT} seconds`,
);

/**
 * Regular expression for output from the slow commands, which must not appear
 * if they timed out.
 */
const LATE_OUTPUT = /\blate\b/;

/** A fake shell that prints a marker, then runs the command with `/bin/sh`. */
const FAKE_SHELL = [
  "#!/bin/sh",
  "echo fake-shell",
  'exec /bin/sh "$@"',
  "",
].join("\n");

/** A codemode script making a slow bash call without a timeout. */
const CODEMODE_SCRIPT = [
  'const r = await tools.bash({ command: "sleep 1; echo late" });',
  'return "exit=" + r.exit_code + " output=" + r.output;',
].join("\n");

/** Assert the prompt advertises the timeout rule for `timeout`. */
function assertTimeoutRule(prompt: string, timeout: number): void {
  assert.ok(prompt.includes(`bash commands time out after ${timeout}s`));
  assert.ok(prompt.includes("`timeout: 0` for no timeout"));
  assert.ok(prompt.includes("Avoid unbounded commands such as `find /`"));
}

/** Get the `timeout` parameter description from the registered bash tool. */
function registeredTimeoutDescription(tools: ToolInfo[]): string {
  const parameters = toolNamed(tools, "bash").parameters as {
    properties?: { timeout?: { description?: string } };
  };
  const description = parameters.properties?.timeout?.description;

  assert.ok(typeof description === "string", "expected timeout description");
  return description;
}

/** Run a session with only this extension loaded. */
function run(options: SessionOptions): Promise<SessionOutcome> {
  return runSession([bashTimeout], options);
}

/** Build a scripted bash call, omitting `timeout` when not given. */
function bash(command: string, timeout?: number): ScriptedCall {
  return {
    tool: "bash",
    args: timeout === undefined ? { command } : { command, timeout },
  };
}

/** Return the only result of a session, failing if there isn't exactly one. */
function onlyResult(results: ToolResult[]): ToolResult {
  assert.equal(results.length, 1, "expected exactly one tool result");
  return results[0];
}

/** Return the named tool, failing if it is not registered. */
function toolNamed(tools: ToolInfo[], name: string): ToolInfo {
  const tool = tools.find((candidate) => candidate.name === name);
  assert.ok(tool, `expected ${name} tool to be registered`);
  return tool;
}

describe("timeout", () => {
  test("applies the default when none is given", async () => {
    const { results } = await run({
      settings: SHORT_SETTINGS,
      calls: [bash("sleep 1; echo late")],
    });

    const result = onlyResult(results);
    assert.equal(result.isError, true);
    assert.match(result.text, TIMED_OUT);
    assert.doesNotMatch(result.text, LATE_OUTPUT);
  });

  test("leaves commands within the default alone", async () => {
    const { results } = await run({
      settings: SHORT_SETTINGS,
      calls: [bash("echo fast")],
    });

    assert.deepEqual(onlyResult(results), {
      toolName: "bash",
      text: "fast\n",
      isError: false,
    });
  });

  test("does not apply the default when timeout is 0", async () => {
    const { results } = await run({
      settings: SHORT_SETTINGS,
      calls: [bash("sleep 0.6; echo done", 0)],
    });

    const result = onlyResult(results);
    assert.equal(result.isError, false);
    assert.equal(result.text, "done\n");
  });

  test("honours an explicit timeout larger than the default", async () => {
    const { results } = await run({
      settings: SHORT_SETTINGS,
      calls: [bash("sleep 0.6; echo done", 5)],
    });

    const result = onlyResult(results);
    assert.equal(result.isError, false);
    assert.equal(result.text, "done\n");
  });

  test("honours an explicit timeout smaller than the default", async () => {
    const { results } = await run({
      settings: { bashTimeout: { default: 5 } },
      calls: [bash("sleep 1", SHORT_TIMEOUT)],
    });

    const result = onlyResult(results);
    assert.equal(result.isError, true);
    assert.match(result.text, TIMED_OUT);
  });

  test("applies the default to nested codemode calls", async () => {
    const { results } = await runSession(
      [bashTimeout, createCodemodeExtension({ models: false })],
      {
        settings: { ...SHORT_SETTINGS, defaultTools: ["+codemode"] },
        calls: [{ tool: "codemode", args: { code: CODEMODE_SCRIPT } }],
      },
    );

    const result = onlyResult(results);
    assert.equal(result.toolName, "codemode");
    assert.equal(result.isError, true);
    assert.match(result.text, TIMED_OUT);
    assert.doesNotMatch(result.text, LATE_OUTPUT);
  });
});

describe("settings", () => {
  test("defaults to 120s without a bashTimeout key", async () => {
    const { prompt } = await run({});

    assertTimeoutRule(prompt, 120);
  });

  test("uses bashTimeout.default", async () => {
    const { prompt, tools } = await run({
      settings: { bashTimeout: { default: 300 } },
    });

    assertTimeoutRule(prompt, 300);

    const description = registeredTimeoutDescription(tools);
    assert.ok(description.includes("default 300"));
    assert.ok(description.includes("0 for no timeout"));
  });

  for (const [label, value] of [
    ["a negative number", -1],
    ["a string", "300"],
    ["null", null],
    ["a boolean", true],
  ] as const) {
    test(`falls back to 120s for ${label}`, async () => {
      const { prompt } = await run({
        settings: { bashTimeout: { default: value } },
      });

      assertTimeoutRule(prompt, 120);
    });
  }

  test("falls back to 120s when bashTimeout is not an object", async () => {
    const { prompt } = await run({ settings: { bashTimeout: 300 } });

    assertTimeoutRule(prompt, 120);
  });

  test("leaves Pi's bash tool in place when disabled with 0", async () => {
    const { prompt, tools } = await run({
      settings: { bashTimeout: { default: 0 } },
    });
    const baseline = await runSession([], {});

    assert.ok(!prompt.includes("bash commands time out after"));
    assert.deepEqual(
      toolNamed(tools, "bash"),
      toolNamed(baseline.tools, "bash"),
    );
  });

  test("passes Pi's shellCommandPrefix to the tool", async () => {
    const { results } = await run({
      settings: {
        ...SHORT_SETTINGS,
        shellCommandPrefix: "greeting=prefixed",
      },
      calls: [bash("echo $greeting")],
    });

    assert.equal(onlyResult(results).text, "prefixed\n");
  });

  test("expands a leading tilde in shellPath", async () => {
    const home = await mkdtemp(join(tmpdir(), "pi-shell-home-"));
    const shell = join(home, "fake-shell");
    const previousHome = process.env.HOME;

    try {
      await writeFile(shell, FAKE_SHELL, { mode: 0o755 });
      // Set HOME so `~` resolves to the temporary directory on POSIX.
      process.env.HOME = home;

      const { results } = await run({
        settings: { shellPath: "~/fake-shell" },
        calls: [bash("echo ran")],
      });

      // The marker proves the fake shell ran; `ran` proves it ran the command.
      assert.equal(onlyResult(results).text, "fake-shell\nran\n");
    } finally {
      if (previousHome === undefined) {
        delete process.env.HOME;
      } else {
        process.env.HOME = previousHome;
      }

      await rm(home, { recursive: true, force: true });
    }
  });
});

describe("system prompt", () => {
  test("keeps Pi's own bash guidelines", async () => {
    const { prompt } = await run({});

    assert.ok(prompt.includes("You can inspect PI_* environment variables"));
    assertTimeoutRule(prompt, 120);
  });

  test("omits the rule while bash is inactive", async () => {
    const { prompt, activeTools } = await run({ excludeTools: ["bash"] });

    assert.ok(!activeTools.includes("bash"));
    assert.ok(!prompt.includes("bash commands time out after"));
  });
});
