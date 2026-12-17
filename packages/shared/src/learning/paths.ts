import type { LanguageId } from '../languages/registry.js';

export interface LessonDefinition {
  id: string;
  slug: string;
  title: string;
  summary: string;
  explanation: string;
  language: LanguageId;
  starterCode: string;
  exercisePrompt: string;
  expectedOutputContains?: string;
}

export interface LearningPathDefinition {
  slug: string;
  title: string;
  language: LanguageId;
  level: 'beginner' | 'intermediate' | 'advanced';
  description: string;
  lessons: LessonDefinition[];
}

export const LEARNING_PATH_CATALOG: LearningPathDefinition[] = [
  {
    slug: 'python-fundamentals',
    title: 'Python Fundamentals',
    language: 'python',
    level: 'beginner',
    description: 'Variables, loops, functions, lists, and real execution tracing in Python.',
    lessons: [
      {
        id: 'py-vars-loops',
        slug: 'variables-and-loops',
        title: '1. Variables & Accumulator Loops',
        summary: 'Watch how loop indices and accumulator state evolve step by step.',
        explanation:
          'In Python, assigning `total += x` rebinds the integer reference on every iteration. Trace this loop in VEXORA to inspect variable creation and updates line by line.',
        language: 'python',
        starterCode: `nums = [3, 7, 2, 9]\ntotal = 0\nfor n in nums:\n    total += n\nprint("Sum =", total)`,
        exercisePrompt: 'Modify `nums` so the printed output contains `Sum = 25`.',
        expectedOutputContains: 'Sum =',
      },
      {
        id: 'py-recursion-frames',
        slug: 'functions-and-call-frames',
        title: '2. Functions & Recursion Frames',
        summary: 'Explore call stack frames and return values during recursion.',
        explanation:
          'Each recursive invocation creates an isolated stack frame holding its own parameters until the base case returns.',
        language: 'python',
        starterCode: `def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\nprint("5! =", factorial(5))`,
        exercisePrompt: 'Run or visualize `factorial(5)` and verify it outputs `5! = 120`.',
        expectedOutputContains: '120',
      },
    ],
  },
  {
    slug: 'algorithms-core',
    title: 'Algorithms & Complexity',
    language: 'javascript',
    level: 'intermediate',
    description: 'Sorting, searching, recursion trees, graphs, and dynamic programming.',
    lessons: [
      {
        id: 'algo-binary-search',
        slug: 'binary-search-invariants',
        title: '1. Binary Search Invariants',
        summary: 'Halve the search space in O(log n) iterations.',
        explanation:
          'Maintaining closed bounds `[left, right]` and computing `mid = (left + right) >> 1` avoids infinite loops when shrinking boundaries.',
        language: 'javascript',
        starterCode: `function binarySearch(arr, target) {\n  let left = 0;\n  let right = arr.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}\nconsole.log("index =", binarySearch([2, 5, 8, 12, 16, 23, 38], 23));`,
        exercisePrompt: 'Run the binary search and observe how few iterations it takes to locate 23.',
        expectedOutputContains: 'index = 5',
      },
      {
        id: 'algo-dp-tabulation',
        slug: 'dp-tabulation',
        title: '2. Bottom-Up Dynamic Programming',
        summary: 'Replace exponential recursion with linear O(n) tabulation.',
        explanation:
          'Storing subproblem solutions in an array converts overlapping recursive branches into a single linear pass.',
        language: 'javascript',
        starterCode: `function fibTab(n) {\n  const dp = [0, 1];\n  for (let i = 2; i <= n; i++) {\n    dp[i] = dp[i - 1] + dp[i - 2];\n  }\n  return dp[n];\n}\nconsole.log("fib(10) =", fibTab(10));`,
        exercisePrompt: 'Compute `fib(10)` and verify it prints `fib(10) = 55`.',
        expectedOutputContains: '55',
      },
    ],
  },
  {
    slug: 'sql-queries',
    title: 'SQL & Relational Queries',
    language: 'sql',
    level: 'beginner',
    description: 'Practice relational table queries, aggregations, and joins in browser SQLite WASM.',
    lessons: [
      {
        id: 'sql-agg-joins',
        slug: 'grouping-and-aggregation',
        title: '1. Filtering & Aggregation',
        summary: 'Group submissions by verdict and compute summary statistics.',
        explanation:
          'SQLite executes in-memory inside WebAssembly on VEXORA so learners can query real relational tables without provisioning a server.',
        language: 'sql',
        starterCode: `CREATE TABLE runs (id INTEGER PRIMARY KEY, lang TEXT, verdict TEXT, ms INTEGER);\nINSERT INTO runs VALUES (1, 'python', 'accepted', 45), (2, 'python', 'tle', 2000), (3, 'cpp', 'accepted', 12);\nSELECT lang, COUNT(*) AS accepted_count, AVG(ms) AS avg_ms FROM runs WHERE verdict = 'accepted' GROUP BY lang;`,
        exercisePrompt: 'Run the SQLite query to aggregate accepted runs per language.',
        expectedOutputContains: 'python',
      },
    ],
  },
];

export interface ContentDraftInput {
  kind: 'coding_tip' | 'algorithm_spotlight' | 'campaign_announcement' | 'release_notes';
  topic: string;
  targetRoute: string;
}

export function buildContentDraftTemplate(input: ContentDraftInput): string {
  const topic = input.topic.trim() || 'Interactive Code Execution Tracing';
  const url = `https://vexora.dev${input.targetRoute.startsWith('/') ? input.targetRoute : `/${input.targetRoute}`}`;
  if (input.kind === 'coding_tip') {
    return `# Draft Coding Tip (Owner Approval Required)\n\n**Topic:** ${topic}\n\nWhen debugging subtle loop bounds or recursion bugs, don't guess from console logs alone. Step forward and backward through live variable mutations and stack frames in VEXORA.\n\nTry it interactive in the browser (no account required): ${url}\n\n*Status: Unapproved Draft — review carefully before publishing externally.*`;
  }
  if (input.kind === 'campaign_announcement') {
    return `# Draft Campaign Announcement (Owner Approval Required)\n\n**Campaign:** ${topic}\n\nJoin this week's VEXORA learning and problem-solving challenge. Complete verified exercises, visualize every algorithm step, and earn your digital badge and streak progress.\n\nExplore here: ${url}\n\n*Status: Unapproved Draft — verify dates and eligibility before posting.*`;
  }
  if (input.kind === 'release_notes') {
    return `# Draft Release Update (Owner Approval Required)\n\n**Highlight:** ${topic}\n\nWe just shipped improvements to VEXORA's execution engine, visualizer timeline, and multiplayer challenge experience.\n\nOpen VEXORA: ${url}\n\n*Status: Unapproved Draft — owner review required.*`;
  }
  return `# Draft Algorithm Spotlight (Owner Approval Required)\n\n**Algorithm:** ${topic}\n\nCompare theoretical Big O complexity with real observed step counts and inspect the live recursion tree in VEXORA's Visualizer.\n\nInteractive demo: ${url}\n\n*Status: Unapproved Draft — owner review required.*`;
}
