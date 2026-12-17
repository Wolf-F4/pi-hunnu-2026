import { matchPowerShellRule } from "./powershell-rules.ts";

export interface BashRuleMatch {
  matched: boolean;
  matchedRule?: string;
}

// 首期规则（Issue #3）：只识别 rm -r <目标> 与 rm -rf <目标>。
// 其他写法（如 rm -fr、rm -R、rm --recursive）不在首期范围内，不匹配。
const RULES: Array<{ name: string; pattern: RegExp }> = [
  { name: "rm-recursive-force", pattern: /^rm\s+-rf\s+\S/ },
  { name: "rm-recursive", pattern: /^rm\s+-r\s+\S/ },
];

// 按常见 shell 分隔符拆分，逐段检查，避免 "ls && rm -r x" 这类写法漏判。
function splitSegments(command: string): string[] {
  return command.split(/;|&&|\|\||\||\r?\n/);
}

function matchPowerShellWrapper(command: string): BashRuleMatch | undefined {
  const executableAndArgs = command.match(
    /^\s*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|(\S+))\s+([\s\S]*)$/,
  );
  if (!executableAndArgs) return undefined;

  const executable =
    executableAndArgs[1] ?? executableAndArgs[2] ?? executableAndArgs[3];
  if (
    !executable ||
    !/(?:^|[\\/])(?:powershell|pwsh)(?:\.exe)?$/i.test(executable)
  ) {
    return undefined;
  }

  const args = executableAndArgs[4];
  if (args === undefined) return undefined;

  const commandArgument = args.match(
    /(?:^|\s)-Command\s+(?:"([^"\r\n]*)"|'([^'\r\n]*)')\s*$/i,
  );
  if (!commandArgument) return undefined;

  const script = commandArgument[1] ?? commandArgument[2];
  if (script === undefined || !matchPowerShellRule(script).matched) {
    return undefined;
  }

  return {
    matched: true,
    matchedRule: "bash-powershell-remove-item-recursive-literal-path",
  };
}

export function matchBashRule(command: string): BashRuleMatch {
  for (const segment of splitSegments(command)) {
    const trimmed = segment.trim();

    const wrapperMatch = matchPowerShellWrapper(trimmed);
    if (wrapperMatch) return wrapperMatch;

    for (const rule of RULES) {
      if (rule.pattern.test(trimmed)) {
        return { matched: true, matchedRule: rule.name };
      }
    }
  }

  return { matched: false };
}