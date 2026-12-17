import assert from "node:assert/strict";
import test from "node:test";
import { matchPowerShellRule } from "./powershell-rules.ts";
import {
  type ConfirmPolicyContext,
  confirmOrBlockDangerousCommand,
} from "./confirm-policy.ts";

test("matches the required Remove-Item form", () => {
  assert.deepEqual(
    matchPowerShellRule('Remove-Item -Recurse -LiteralPath ".\\practice07-test"'),
    {
      matched: true,
      matchedRule: "remove-item-recursive-literal-path",
    },
  );
});

test("matches an unquoted path", () => {
  assert.equal(
    matchPowerShellRule("Remove-Item -Recurse -LiteralPath ./practice07-test").matched,
    true,
  );
});

test("matches case-insensitively", () => {
  assert.equal(
    matchPowerShellRule("remove-item -recurse -literalpath ./practice07-test").matched,
    true,
  );
});

test("does not match the safe Get-Location command", () => {
  assert.deepEqual(matchPowerShellRule("Get-Location"), { matched: false });
});

test("does not match a command without a target", () => {
  assert.deepEqual(
    matchPowerShellRule("Remove-Item -Recurse -LiteralPath"),
    { matched: false },
  );
});

test("does not match text that only mentions the command", () => {
  assert.deepEqual(
    matchPowerShellRule('Write-Output "Remove-Item -Recurse -LiteralPath ./x"'),
    { matched: false },
  );
});

test("a matched rule can be passed to the confirmation policy and blocked", async () => {
  const command = 'Remove-Item -Recurse -LiteralPath ".\\practice07-test"';
  const match = matchPowerShellRule(command);

  assert.equal(match.matched, true);

  const ctx: ConfirmPolicyContext = {
    hasUI: true,
    ui: {
      select: async () => "No",
    } as ConfirmPolicyContext["ui"],
  };

  const result = await confirmOrBlockDangerousCommand(
    {
      toolName: "powershell",
      command,
      matchedRule: match.matchedRule,
    },
    ctx,
  );

  assert.equal(result?.block, true);
});
test("matches the required form with a trailing -Force", () => {
  assert.deepEqual(
    matchPowerShellRule('Remove-Item -Recurse -LiteralPath ".\\practice07-test" -Force'),
    {
      matched: true,
      matchedRule: "remove-item-recursive-literal-path",
    },
  );
});