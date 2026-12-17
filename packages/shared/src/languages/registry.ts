export type LanguageId =
  | 'python'
  | 'c'
  | 'cpp'
  | 'java'
  | 'html'
  | 'css'
  | 'javascript'
  | 'typescript'
  | 'kotlin'
  | 'swift'
  | 'sql';

export type RuntimeTarget =
  | 'browser-wasm'
  | 'browser-worker'
  | 'browser-iframe'
  | 'native-sandbox'
  | 'unconfigured';

export interface LanguageCapabilities {
  syntax: boolean;
  compile: boolean;
  execute: boolean;
  livePreview: boolean;
  trace: boolean;
  traceDepth: 'full' | 'basic' | 'none';
  runtimeTarget: RuntimeTarget;
  unavailableReason?: string;
}

export interface LanguageDefinition {
  id: LanguageId;
  name: string;
  shortName: string;
  extension: string;
  monacoLanguage: string;
  defaultFileName: string;
  starterTemplate: string;
  capabilities: LanguageCapabilities;
  category: 'scripting' | 'systems' | 'web' | 'database' | 'mobile';
}

export const LANGUAGE_REGISTRY: Record<LanguageId, LanguageDefinition> = {
  python: {
    id: 'python',
    name: 'Python',
    shortName: 'PY',
    extension: '.py',
    monacoLanguage: 'python',
    defaultFileName: 'main.py',
    category: 'scripting',
    starterTemplate: `def binary_search(nums: list[int], target: int) -> int:
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = (left + right) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1


data = [2, 5, 8, 12, 16, 23, 38, 56]
idx = binary_search(data, 23)
print(f"Found 23 at index {idx}")
`,
    capabilities: {
      syntax: true,
      compile: false,
      execute: true,
      livePreview: false,
      trace: true,
      traceDepth: 'full',
      runtimeTarget: 'browser-wasm',
    },
  },
  javascript: {
    id: 'javascript',
    name: 'JavaScript',
    shortName: 'JS',
    extension: '.js',
    monacoLanguage: 'javascript',
    defaultFileName: 'index.js',
    category: 'web',
    starterTemplate: `function mergeSort(arr) {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  return merge(left, right);
}

function merge(left, right) {
  const result = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) {
      result.push(left[i++]);
    } else {
      result.push(right[j++]);
    }
  }
  return result.concat(left.slice(i)).concat(right.slice(j));
}

console.log(mergeSort([38, 27, 43, 3, 9, 82, 10]));
`,
    capabilities: {
      syntax: true,
      compile: false,
      execute: true,
      livePreview: false,
      trace: true,
      traceDepth: 'full',
      runtimeTarget: 'browser-worker',
    },
  },
  typescript: {
    id: 'typescript',
    name: 'TypeScript',
    shortName: 'TS',
    extension: '.ts',
    monacoLanguage: 'typescript',
    defaultFileName: 'main.ts',
    category: 'web',
    starterTemplate: `interface TreeNode {
  val: number;
  left?: TreeNode;
  right?: TreeNode;
}

function inorder(node: TreeNode | undefined, out: number[] = []): number[] {
  if (!node) return out;
  inorder(node.left, out);
  out.push(node.val);
  inorder(node.right, out);
  return out;
}

const root: TreeNode = {
  val: 8,
  left: { val: 3, left: { val: 1 }, right: { val: 6 } },
  right: { val: 10, right: { val: 14 } },
};

console.log('Inorder traversal:', inorder(root));
`,
    capabilities: {
      syntax: true,
      compile: true,
      execute: true,
      livePreview: false,
      trace: true,
      traceDepth: 'full',
      runtimeTarget: 'browser-worker',
    },
  },
  c: {
    id: 'c',
    name: 'C',
    shortName: 'C',
    extension: '.c',
    monacoLanguage: 'c',
    defaultFileName: 'main.c',
    category: 'systems',
    starterTemplate: `#include <stdio.h>

void swap(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void) {
    int arr[] = {5, 2, 9, 1, 5, 6};
    int n = 6;
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - i - 1; j++) {
            if (arr[j] > arr[j + 1]) {
                swap(&arr[j], &arr[j + 1]);
            }
        }
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", arr[i]);
    }
    printf("\\n");
    return 0;
}
`,
    capabilities: {
      syntax: true,
      compile: true,
      execute: false,
      livePreview: false,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'native-sandbox',
      unavailableReason: 'Requires isolated native C sandbox service (Phase 2).',
    },
  },
  cpp: {
    id: 'cpp',
    name: 'C++',
    shortName: 'C++',
    extension: '.cpp',
    monacoLanguage: 'cpp',
    defaultFileName: 'main.cpp',
    category: 'systems',
    starterTemplate: `#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> values = {14, 3, 27, 8, 19};
    std::sort(values.begin(), values.end());
    for (int v : values) {
        std::cout << v << ' ';
    }
    std::cout << '\\n';
    return 0;
}
`,
    capabilities: {
      syntax: true,
      compile: true,
      execute: false,
      livePreview: false,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'native-sandbox',
      unavailableReason: 'Requires isolated native C++ sandbox service (Phase 2).',
    },
  },
  java: {
    id: 'java',
    name: 'Java',
    shortName: 'JAVA',
    extension: '.java',
    monacoLanguage: 'java',
    defaultFileName: 'Main.java',
    category: 'systems',
    starterTemplate: `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] nums = {10, 4, 7, 2, 15};
        Arrays.sort(nums);
        System.out.println(Arrays.toString(nums));
    }
}
`,
    capabilities: {
      syntax: true,
      compile: true,
      execute: false,
      livePreview: false,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'native-sandbox',
      unavailableReason: 'Requires isolated Java sandbox service (Phase 2).',
    },
  },
  html: {
    id: 'html',
    name: 'HTML',
    shortName: 'HTML',
    extension: '.html',
    monacoLanguage: 'html',
    defaultFileName: 'index.html',
    category: 'web',
    starterTemplate: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>VEXORA Preview</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="card">
      <h1>VEXORA Live Sandbox</h1>
      <p>Sandboxed HTML &amp; CSS rendering inside an isolated iframe.</p>
    </main>
  </body>
</html>
`,
    capabilities: {
      syntax: true,
      compile: false,
      execute: true,
      livePreview: true,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'browser-iframe',
    },
  },
  css: {
    id: 'css',
    name: 'CSS',
    shortName: 'CSS',
    extension: '.css',
    monacoLanguage: 'css',
    defaultFileName: 'styles.css',
    category: 'web',
    starterTemplate: `:root {
  color-scheme: dark;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0d1017;
  color: #f3f4f6;
  font-family: system-ui, sans-serif;
}

.card {
  padding: 2rem;
  border-radius: 1rem;
  border: 1px solid rgba(139, 92, 246, 0.35);
  background: rgba(20, 24, 36, 0.9);
}
`,
    capabilities: {
      syntax: true,
      compile: false,
      execute: true,
      livePreview: true,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'browser-iframe',
    },
  },
  sql: {
    id: 'sql',
    name: 'SQL',
    shortName: 'SQL',
    extension: '.sql',
    monacoLanguage: 'sql',
    defaultFileName: 'query.sql',
    category: 'database',
    starterTemplate: `CREATE TABLE problems (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  acceptance_rate REAL
);

INSERT INTO problems (id, title, difficulty, acceptance_rate) VALUES
  (1, 'Two Sum', 'Easy', 52.4),
  (2, 'Merge Intervals', 'Medium', 47.1),
  (3, 'Word Ladder', 'Hard', 38.9);

SELECT title, difficulty, acceptance_rate
FROM problems
ORDER BY acceptance_rate DESC;
`,
    capabilities: {
      syntax: true,
      compile: false,
      execute: true,
      livePreview: false,
      trace: true,
      traceDepth: 'basic',
      runtimeTarget: 'browser-wasm',
    },
  },
  kotlin: {
    id: 'kotlin',
    name: 'Kotlin',
    shortName: 'KT',
    extension: '.kt',
    monacoLanguage: 'kotlin',
    defaultFileName: 'Main.kt',
    category: 'mobile',
    starterTemplate: `fun main() {
    val nums = listOf(1, 2, 3, 4, 5)
    println("Sum = \${nums.sum()}")
}
`,
    capabilities: {
      syntax: true,
      compile: true,
      execute: false,
      livePreview: false,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'unconfigured',
      unavailableReason: 'Kotlin runtime adapter prepared; execution scheduled for subsequent release.',
    },
  },
  swift: {
    id: 'swift',
    name: 'Swift',
    shortName: 'SWIFT',
    extension: '.swift',
    monacoLanguage: 'swift',
    defaultFileName: 'main.swift',
    category: 'mobile',
    starterTemplate: `let values = [4, 8, 15, 16, 23, 42]
let total = values.reduce(0, +)
print("Total: \\(total)")
`,
    capabilities: {
      syntax: true,
      compile: true,
      execute: false,
      livePreview: false,
      trace: false,
      traceDepth: 'none',
      runtimeTarget: 'unconfigured',
      unavailableReason: 'Swift runtime adapter prepared; execution scheduled for subsequent release.',
    },
  },
};

export const ALL_LANGUAGES: LanguageDefinition[] = Object.values(LANGUAGE_REGISTRY);

export function detectLanguageFromFilename(filename: string): LanguageId {
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return 'python';
  const ext = lower.slice(dotIdx);
  const found = ALL_LANGUAGES.find((lang) => lang.extension === ext);
  return found ? found.id : 'python';
}

export function getLanguageDefinition(id: LanguageId): LanguageDefinition {
  return LANGUAGE_REGISTRY[id];
}
