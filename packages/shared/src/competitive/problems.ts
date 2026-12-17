import type { LanguageId } from '../languages/registry.js';

export type ProblemDifficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

export type JudgeVerdict =
  | 'pending'
  | 'accepted'
  | 'wrong_answer'
  | 'tle'
  | 'mle'
  | 'compile_error'
  | 'runtime_error'
  | 'unavailable';

export interface ProblemExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface PublicProblem {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: ProblemDifficulty;
  tags: string[];
  constraints: string;
  examples: ProblemExample[];
  inputFormat: string;
  outputFormat: string;
  supportedLanguages: LanguageId[];
  editorial: string;
  hints: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface JudgeRequest {
  problemId: string;
  language: LanguageId;
  sourceCode: string;
  matchId?: string;
  contestId?: string;
}

export interface JudgeResponse {
  verdict: JudgeVerdict;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  message: string;
  submissionId?: string;
}

export const PROBLEM_CATEGORIES = [
  'Arrays',
  'Strings',
  'Searching',
  'Sorting',
  'Dynamic programming',
  'Greedy algorithms',
  'Graphs',
  'Trees',
  'Recursion',
  'Mathematics',
  'Number theory',
  'Data structures',
] as const;

export function normalizeJudgeOutput(output: string): string {
  return output
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

export const STARTER_PROBLEMS_REFERENCE: PublicProblem[] = [
  {
    id: 'ref-two-sum',
    slug: 'two-sum-indices',
    title: 'Two Sum Indices',
    description:
      'Given an array of integers nums and an integer target, output the 0-based indices i < j such that nums[i] + nums[j] == target.',
    difficulty: 'easy',
    tags: ['Arrays', 'Data structures'],
    constraints: '2 <= n <= 10^4, -10^9 <= nums[i], target <= 10^9',
    examples: [
      {
        input: '4\n2 7 11 15\n9',
        output: '0 1',
        explanation: 'nums[0] + nums[1] = 2 + 7 = 9',
      },
    ],
    inputFormat: 'Line 1: integer n. Line 2: n space-separated integers. Line 3: integer target.',
    outputFormat: 'Two space-separated 0-based indices i and j.',
    supportedLanguages: ['python', 'javascript', 'typescript', 'c', 'cpp', 'java'],
    editorial: 'Use a hash map storing value -> index in a single pass for O(n) time and O(n) space.',
    hints: ['Store previously visited values in a dictionary/Map as you iterate.'],
    timeLimitMs: 2000,
    memoryLimitMb: 128,
  },
  {
    id: 'ref-balanced-brackets',
    slug: 'valid-parentheses',
    title: 'Balanced Brackets',
    description:
      'Given a string consisting solely of (), [], and {}, print YES if every opening bracket is closed in the correct nested order, otherwise print NO.',
    difficulty: 'beginner',
    tags: ['Strings', 'Data structures'],
    constraints: '1 <= |s| <= 10^5',
    examples: [
      {
        input: '{[()]}',
        output: 'YES',
        explanation: 'All brackets match in LIFO stack order.',
      },
    ],
    inputFormat: 'A single line containing the bracket string s.',
    outputFormat: 'YES or NO.',
    supportedLanguages: ['python', 'javascript', 'typescript', 'c', 'cpp', 'java'],
    editorial: 'Push opening brackets onto a stack and pop on each matching closing bracket.',
    hints: ['Check that the stack is empty at the end of the string.'],
    timeLimitMs: 2000,
    memoryLimitMb: 128,
  },
  {
    id: 'ref-lower-bound',
    slug: 'binary-search-lower-bound',
    title: 'First Occurrence Binary Search',
    description:
      'Given a sorted array of n integers and a target x, find the smallest 0-based index where nums[idx] == x, or print -1 if absent.',
    difficulty: 'medium',
    tags: ['Searching', 'Arrays'],
    constraints: '1 <= n <= 10^5, -10^9 <= nums[i], x <= 10^9',
    examples: [
      {
        input: '6\n1 2 2 2 5 9\n2',
        output: '1',
        explanation: 'First 2 appears at index 1.',
      },
    ],
    inputFormat: 'Line 1: n. Line 2: n sorted integers. Line 3: target x.',
    outputFormat: 'Smallest 0-based index or -1.',
    supportedLanguages: ['python', 'javascript', 'typescript', 'c', 'cpp', 'java'],
    editorial: 'When nums[mid] == target, record ans = mid and continue searching the left half.',
    hints: ['Do not return immediately on first match; narrow right = mid - 1.'],
    timeLimitMs: 2000,
    memoryLimitMb: 128,
  },
];
