import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { matchBashRule } from "./bash-rules.ts";
import { confirmOrBlockDangerousCommand } from "./confirm-policy.ts";
import { matchPowerShellRule } from "./powershell-rules.ts";

// Project-level entry point. Pi loads .pi/extensions/*/index.ts after the project is trusted.
export default function shellSafety(pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    const toolName = event.toolName;

    // Only shell tools are checked. Other tools (read, write, edit, ...) pass through.
    if (toolName !== "bash" && toolName !== "powershell") {
      return undefined;
    }

    const command = (event.input as { command?: unknown }).command;
    if (typeof command !== "string") {
      return undefined;
    }

    const match = toolName === "bash" ? matchBashRule(command) : matchPowerShellRule(command);
    if (!match.matched) {
      return undefined;
    }

    return confirmOrBlockDangerousCommand(
      { toolName, command, matchedRule: match.matchedRule },
      ctx,
    );
  });
}