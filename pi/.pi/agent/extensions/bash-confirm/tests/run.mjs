// Run with: node pi/.pi/agent/extensions/bash-confirm/tests/run.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const agent = new URL("../../../", import.meta.url);
const version = readFileSync(new URL("install/current-version", agent), "utf8").trim();
const modules = new URL(`install/releases/${version}/node_modules/`, agent);
const { createJiti } = await import(new URL("jiti/lib/jiti.mjs", modules));
const alias = Object.fromEntries(["pi-tui", "pi-ai", "pi-coding-agent"].map(name => [
  `@earendil-works/${name}`, new URL(`@earendil-works/${name}/dist/index.js`, modules).pathname,
]));
alias["@earendil-works/pi-ai/compat"] = new URL("@earendil-works/pi-ai/dist/compat.js", modules).pathname;
const jiti = createJiti(import.meta.url, { alias, interopDefault: false });
const { ApprovalDialog } = await jiti.import(new URL("../dialog.ts", import.meta.url).pathname);
const { visibleWidth } = await import(new URL("@earendil-works/pi-tui/dist/index.js", modules));
const theme = { fg: (_color, text) => text, bold: text => text };
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(extra = {}) {
  const choices = [];
  let rows = 30;
  let reviews = 0;
  const dialog = new ApprovalDialog({ theme, rows: () => rows, requestRender() {},
    command: Array.from({ length: 300 }, (_, i) => `line ${i + 1}: echo '中文 👋'`).join("\n"),
    cwd: "/very/long/".repeat(30), patternPreview: "Pattern: " + "foo".repeat(500),
    explain: async () => "Purpose: inspect files.\nSide effects: none.",
    onExplain: () => reviews++, done: value => choices.push(value), ...extra });
  return { dialog, choices, resize: n => rows = n, reviews: () => reviews };
}

test("long command, narrow widths and resize keep controls inside height/width", () => {
  const f = fixture();
  for (const rows of [50, 24, 18, 12, 8, 5, 3]) {
    f.resize(rows);
    for (const width of [120, 60, 30, 10, 1]) {
      const lines = f.dialog.render(width);
      assert.ok(lines.length <= Math.max(1, Math.min(Math.floor(rows * .9), rows - 2)));
      assert.ok(lines.every(line => visibleWidth(line) <= width));
    }
  }
  f.resize(30);
  assert.ok(f.dialog.render(100).some(line => line.includes("5. Block")));
});
test("keyboard and wheel scroll content, not actions; pattern is opt-in", () => {
  const { dialog } = fixture();
  assert.ok(dialog.render(100).some(line => line.startsWith("line 1:")));
  dialog.handleInput("\x1b[6~");
  assert.ok(!dialog.render(100).some(line => line.startsWith("line 1:")));
  dialog.handleInput("\x1b[F");
  assert.ok(dialog.render(100).some(line => line.startsWith("line 300:")));
  dialog.handleInput("\x1b[H");
  dialog.handleMouse({ type: "wheel", wheelDelta: 3 });
  assert.ok(dialog.render(100).some(line => line.startsWith("line 4:")));
  dialog.handleInput("p");
  assert.ok(dialog.render(100).some(line => line.startsWith("Pattern:")));
  dialog.handleInput("c");
  assert.ok(dialog.render(100).some(line => line.startsWith("line 1:")));
});
test("explaining never approves and is cached; explicit approval still works", async () => {
  const f = fixture();
  f.dialog.handleInput("e");
  await tick();
  assert.ok(f.dialog.render(100).some(line => line.includes("Purpose:")));
  assert.deepEqual(f.choices, []);
  assert.equal(f.reviews(), 1);
  f.dialog.handleInput("e");
  f.dialog.handleInput("6");
  await tick();
  assert.ok(f.dialog.render(100).some(line => line.includes("Purpose:")));
  f.dialog.handleInput("1");
  assert.deepEqual(f.choices, ["allow"]);
});
test("Escape cancels request without approving; disposal aborts outstanding work", async () => {
  let signal;
  const f = fixture({ explain: s => { signal = s; return new Promise(() => {}); } });
  f.dialog.handleInput("e");
  f.dialog.handleInput("\x1b");
  assert.equal(signal.aborted, true);
  assert.deepEqual(f.choices, []);
  f.dialog.handleInput("e");
  f.dialog.dispose();
  assert.equal(signal.aborted, true);
});
test("model errors remain in dialog and can be retried", async () => {
  let calls = 0;
  const f = fixture({ explain: async () => { if (!calls++) throw new Error("offline"); return "Success"; } });
  f.dialog.handleInput("e");
  await tick();
  assert.ok(f.dialog.render(100).some(line => line.includes("offline")));
  f.dialog.handleInput("r");
  await tick();
  assert.ok(f.dialog.render(100).includes("Success"));
  assert.deepEqual(f.choices, []);
});
test("command terminal controls cannot forge approval UI", () => {
  const { dialog } = fixture({ command: "echo \x1b[2J\x07hi" });
  assert.ok(dialog.render(100).every(line => !line.includes("\x1b[2J") && !line.includes("\x07")));
});
test("fork entry point imports and registers without executing commands", async () => {
  const extension = await jiti.import(new URL("../index.ts", import.meta.url).pathname);
  const handlers = [];
  extension.default({ on: name => handlers.push(name), registerCommand: name => handlers.push(name) });
  assert.deepEqual(handlers, ["tool_call", "bash-confirm", "bash-confirm-allow-directory", "session_start"]);
});

test("real Pi extension loader accepts the fork", async () => {
  const { loadExtensions } = await import(new URL("@earendil-works/pi-coding-agent/dist/core/extensions/loader.js", modules));
  const result = await loadExtensions([new URL("../index.ts", import.meta.url).pathname], process.cwd());
  assert.deepEqual(result.errors, []);
  assert.equal(result.extensions.length, 1);
});

test("tool gate explains through configured registry without tools, then requires explicit block", async () => {
  const { mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "bash-confirm-test-"));
  const oldAgentDir = process.env.PI_CODING_AGENT_DIR;
  process.env.PI_CODING_AGENT_DIR = dir;
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ bashConfirm: { explanation: { model: "test/explainer" } } }));
  try {
    const extension = await jiti.import(new URL("../index.ts", import.meta.url).pathname);
    let handler, request, usage;
    extension.default({ on: (name, fn) => { if (name === "tool_call") handler = fn; },
      registerCommand() {}, appendUsage: record => usage = record });
    const model = { provider: "test", id: "explainer" };
    const event = { toolName: "bash", input: { command: "python - <<'PY'\nprint('hello')\nPY" } };
    const original = event.input.command;
    const result = await handler(event, {
      cwd: dir, hasUI: true, model, abort() {},
      modelRegistry: {
        find: (provider, id) => { assert.equal(provider, "test"); assert.equal(id, "explainer"); return model; },
        streamSimple: (chosen, context, options) => {
          request = { chosen, context, options };
          return { result: async () => ({ provider: "test", model: "explainer", usage: {}, stopReason: "stop",
            content: [{ type: "text", text: "Prints hello; no files changed." }] }) };
        },
      },
      ui: { notify() {}, custom: async factory => {
        let choice;
        const dialog = factory({ terminal: { rows: 30 }, requestRender() {} }, theme,
          { matches: () => false }, value => choice = value);
        dialog.handleInput("e");
        await tick();
        assert.equal(choice, undefined);
        assert.ok(dialog.render(100).some(line => line.includes("Prints hello")));
        dialog.handleInput("5");
        dialog.dispose();
        return choice;
      } },
    });
    assert.equal(result.block, true);
    assert.equal(event.input.command, original);
    assert.equal(request.context.tools, undefined);
    assert.deepEqual(JSON.parse(request.context.messages[0].content), { cwd: dir, command: original });
    assert.ok(request.options.signal instanceof AbortSignal);
    assert.equal(usage.kind, "bash-confirm-explanation");
  } finally {
    if (oldAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
    else process.env.PI_CODING_AGENT_DIR = oldAgentDir;
    rmSync(dir, { recursive: true, force: true });
  }
});
