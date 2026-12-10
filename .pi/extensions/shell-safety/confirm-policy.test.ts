import assert from "node:assert/strict";
import test from "node:test";
import { type ConfirmPolicyContext, confirmOrBlockDangerousCommand } from "./confirm-policy.ts";

test("allows execution only when interactive user selects Yes and shows tool type and full command", async () => {
let capturedPrompt = "";
let capturedOptions: string[] = [];

const ctx: ConfirmPolicyContext = {
hasUI: true,
ui: {
select: async (title, options) => {
capturedPrompt = title;
capturedOptions = options;
return "Yes";
},
} as ConfirmPolicyContext["ui"],
};

const result = await confirmOrBlockDangerousCommand(
{
toolName: "bash",
command: "rm -r ./.practice07-yes-test",
matchedRule: "rm-recursive",
},
ctx,
);

assert.equal(result, undefined);
assert.match(capturedPrompt, /Tool: bash/);
assert.match(capturedPrompt, /Command: rm -r \.\/\.practice07-yes-test/);
assert.deepEqual(capturedOptions, ["Yes", "No"]);
});

test("blocks execution when interactive user selects No", async () => {
const ctx: ConfirmPolicyContext = {
hasUI: true,
ui: {
select: async () => "No",
} as ConfirmPolicyContext["ui"],
};

const command = 'Remove-Item -Recurse -LiteralPath ".\\.practice07-no-test"';
const result = await confirmOrBlockDangerousCommand(
{
toolName: "powershell",
command,
},
ctx,
);

assert.equal(result?.block, true);
assert.match(result?.reason ?? "", /Blocked by user/);
assert.match(result?.reason ?? "", /powershell/);
});

test("blocks execution when interactive dialog is dismissed without Yes", async () => {
const ctx: ConfirmPolicyContext = {
hasUI: true,
ui: {
select: async () => undefined,
} as ConfirmPolicyContext["ui"],
};

const result = await confirmOrBlockDangerousCommand(
{
toolName: "bash",
command: "rm -rf ./.practice07-esc-test",
},
ctx,
);

assert.equal(result?.block, true);
assert.match(result?.reason ?? "", /Blocked by user/);
});

test("blocks dangerous command by default when hasUI is false (non-interactive mode)", async () => {
let uiCalled = false;
const ctx: ConfirmPolicyContext = {
hasUI: false,
ui: {
select: async () => {
uiCalled = true;
return "Yes";
},
} as ConfirmPolicyContext["ui"],
};

const result = await confirmOrBlockDangerousCommand(
{
toolName: "bash",
command: "rm -r ./.practice07-print-test",
},
ctx,
);

assert.equal(uiCalled, false);
assert.equal(result?.block, true);
assert.match(result?.reason ?? "", /no interactive UI/i);
});