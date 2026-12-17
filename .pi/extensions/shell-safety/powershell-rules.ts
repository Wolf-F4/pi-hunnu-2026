export interface PowerShellRuleMatch {
  matched: boolean;
  matchedRule?: string;
}

// 首期仅识别单条 Remove-Item -Recurse -LiteralPath <路径>，允许尾随单个 -Force。
// 不承诺识别别名、参数换序、复合命令、变量展开等其他写法。
const REMOVE_ITEM_RECURSIVE_LITERAL_PATH =
  /^Remove-Item\s+-Recurse\s+-LiteralPath\s+(?:"[^"\r\n]+"|'[^'\r\n]+'|[^\s;|&]+)(?:\s+-Force)?\s*$/i;
export function matchPowerShellRule(command: string): PowerShellRuleMatch {
  if (REMOVE_ITEM_RECURSIVE_LITERAL_PATH.test(command.trim())) {
    return {
      matched: true,
      matchedRule: "remove-item-recursive-literal-path",
    };
  }

  return { matched: false };
}
