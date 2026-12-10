import type { ExtensionContext, ToolCallEventResult } from "@earendil-works/pi-coding-agent";

export interface DangerousCommandPromptInput {
toolName: string;
command: string;
matchedRule?: string;
}

export type ConfirmPolicyContext = Pick<ExtensionContext, "hasUI" | "ui">;

export function formatDangerousCommandPrompt(input: DangerousCommandPromptInput): string {
const lines = [
"⚠️ Dangerous command confirmation",
"",
`Tool: ${input.toolName}`,
`Command: ${input.command}`,
];
if (input.matchedRule) {
lines.push(`Rule: ${input.matchedRule}`);
}
lines.push("", "Select Yes to allow this single call, or No to block it.");
return lines.join("\n");
}

export async function confirmOrBlockDangerousCommand(
input: DangerousCommandPromptInput,
ctx: ConfirmPolicyContext,
): Promise<ToolCallEventResult | undefined> {
if (!ctx.hasUI) {
return {
block: true,
reason: `Dangerous ${input.toolName} command blocked (no interactive UI for confirmation): ${input.command}`,
};
}

const promptText = formatDangerousCommandPrompt(input);
const choice = await ctx.ui.select(promptText, ["Yes", "No"]);

if (choice !== "Yes") {
return {
block: true,
reason: `Blocked by user (${input.toolName}): ${input.command}`,
};
}

return undefined;
}