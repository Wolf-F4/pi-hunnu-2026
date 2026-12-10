import assert from "node:assert/strict";
import test from "node:test";
import { matchBashRule } from "./bash-rules.ts";

test("matches rm -r with a target", () => {
  assert.deepEqual(matchBashRule("rm -r ./.practice07-test/bash-deny"), {
    matched: true,
    matchedRule: "rm-recursive",
  });
});

test("matches rm -rf with a target", () => {
  assert.deepEqual(matchBashRule("rm -rf ./.practice07-test/bash-deny-rf"), {
    matched: true,
    matchedRule: "rm-recursive-force",
  });
});

test("does not match safe commands", () => {
  assert.deepEqual(matchBashRule("pwd"), { matched: false });
  assert.deepEqual(matchBashRule("ls"), { matched: false });
});

test("does not match rm -r without a target", () => {
  assert.deepEqual(matchBashRule("rm -r"), { matched: false });
});

test("matches a dangerous command after && separator", () => {
  assert.deepEqual(matchBashRule("ls && rm -r ./.practice07-test/bash-deny"), {
    matched: true,
    matchedRule: "rm-recursive",
  });
});

test("does not match when rm is only mentioned by echo", () => {
  assert.deepEqual(matchBashRule("echo rm -r ./x"), { matched: false });
});

test("does not match forms outside the first phase", () => {
  assert.deepEqual(matchBashRule("rm -fr ./x"), { matched: false });
});