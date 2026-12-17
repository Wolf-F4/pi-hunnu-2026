import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import shellSafety from "./index.ts";

type Handler = (event: unknown, ctx: unknown) => Promise<unknown>;

// Fake Pi API: captures the tool_call handler registered by the extension.
function loadExtension() {
  let handler: Handler | undefined;
  const pi = {
    on(name: string, fn: Handler) {
      if (name === "tool_call") handler = fn;
      return () => {};
    },
  } as unknown as ExtensionAPI;
  shellSafety(pi);
  assert.ok(handler, "extension must register a tool_call handler");
  return handler;
}

// Fake UI: records every prompt and answers with `answer`.
function makeCtx(answer: string, hasUI = true) {
  const prompts: string[] = [];
  const ctx = {
    hasUI,
    ui: {
      select: async (title: string) => {
        prompts.push(title);
        return answer;
      },
    },
  };
  return { ctx, prompts };
}

test("bash pwd and ls pass without a prompt", async () => {
  const handler = loadExtension();
  for (const command of ["pwd", "ls"]) {
    const { ctx, prompts } = makeCtx("No");
    const result = await handler({ toolName: "bash", input: { command } }, ctx);
    assert.equal(result, undefined);
    assert.equal(prompts.length, 0);
  }
});

test("powershell Get-Location passes without a prompt", async () => {
  const handler = loadExtension();
  const { ctx, prompts } = makeCtx("No");
  const result = await handler(
    { toolName: "powershell", input: { command: "Get-Location" } },
    ctx,
  );
  assert.equal(result, undefined);
  assert.equal(prompts.length, 0);
});

test("read tool is not checked", async () => {
  const handler = loadExtension();
  const { ctx, prompts } = makeCtx("No");
  const result = await handler(
    { toolName: "read", input: { path: "READ_OK.txt" } },
    ctx,
  );
  assert.equal(result, undefined);
  assert.equal(prompts.length, 0);
});

test("bash rm -rf asks once and allows the call when the user picks Yes", async () => {
  const handler = loadExtension();
  const { ctx, prompts } = makeCtx("Yes");
  const result = await handler(
    { toolName: "bash", input: { command: "rm -rf ./practice07-test" } },
    ctx,
  );
  assert.equal(result, undefined);
  assert.equal(prompts.length, 1);
});

test("bash rm -r is blocked when the user picks No", async () => {
  const handler = loadExtension();
  const { ctx, prompts } = makeCtx("No");
  const result = (await handler(
    { toolName: "bash", input: { command: "rm -r ./practice07-test" } },
    ctx,
  )) as { block: boolean; reason: string };
  assert.equal(result.block, true);
  assert.match(result.reason, /^Blocked by user \(bash\)/);
  assert.equal(prompts.length, 1);
});

test("powershell Remove-Item -Recurse -LiteralPath is blocked when the user picks No", async () => {
  const handler = loadExtension();
  const { ctx, prompts } = makeCtx("No");
  const command = "Remove-Item -Recurse -LiteralPath ./practice07-test";
  const result = (await handler(
    { toolName: "powershell", input: { command } },
    ctx,
  )) as { block: boolean; reason: string };
  assert.equal(result.block, true);
  assert.match(result.reason, /^Blocked by user \(powershell\)/);
  assert.equal(prompts.length, 1);
});

test("bash PowerShell wrapper is blocked when the user picks No", async () => {
  const handler = loadExtension();
  const command = String.raw`powershell.exe -NoProfile -Command "Remove-Item -Recurse -LiteralPath 'C:\Temp\safe-test' -Force"`;
  const { ctx, prompts } = makeCtx("No");
  const result = (await handler(
    { toolName: "bash", input: { command } },
    ctx,
  )) as { block: boolean; reason: string };
  assert.equal(result.block, true);
  assert.match(result.reason, /^Blocked by user \(bash\)/);
  assert.equal(prompts.length, 1);
});

test("dangerous command is blocked when there is no interactive UI", async () => {
  const handler = loadExtension();
  const { ctx, prompts } = makeCtx("Yes", false);
  const result = (await handler(
    { toolName: "bash", input: { command: "rm -rf ./practice07-test" } },
    ctx,
  )) as { block: boolean; reason: string };
  assert.equal(result.block, true);
  assert.match(result.reason, /no interactive UI/);
  assert.equal(prompts.length, 0);
});