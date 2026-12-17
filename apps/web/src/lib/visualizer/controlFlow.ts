import type { LanguageId } from '@vexora/shared';

export interface ControlFlowNode {
  id: string;
  line: number;
  kind: 'function' | 'branch' | 'loop' | 'return';
  label: string;
}

export function extractControlFlowSummary(
  source: string,
  language: LanguageId
): ControlFlowNode[] {
  const nodes: ControlFlowNode[] = [];
  const lines = source.split('\n');

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) return;

    if (
      (language === 'python' && /^def\s+([A-Za-z_]\w*)/.test(trimmed)) ||
      ((language === 'javascript' || language === 'typescript') &&
        /^(export\s+)?(async\s+)?function\s+([A-Za-z_]\w*)/.test(trimmed))
    ) {
      nodes.push({
        id: `cfg-${lineNum}`,
        line: lineNum,
        kind: 'function',
        label: trimmed.slice(0, 48),
      });
    } else if (/^(if|elif|else\s+if|else|switch)\b/.test(trimmed)) {
      nodes.push({
        id: `cfg-${lineNum}`,
        line: lineNum,
        kind: 'branch',
        label: trimmed.slice(0, 48),
      });
    } else if (/^(for|while)\b/.test(trimmed)) {
      nodes.push({
        id: `cfg-${lineNum}`,
        line: lineNum,
        kind: 'loop',
        label: trimmed.slice(0, 48),
      });
    } else if (/^return\b/.test(trimmed)) {
      nodes.push({
        id: `cfg-${lineNum}`,
        line: lineNum,
        kind: 'return',
        label: trimmed.slice(0, 48),
      });
    }
  });

  return nodes;
}
