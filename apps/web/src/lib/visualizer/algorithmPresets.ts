import type { LanguageId } from '@vexora/shared';

export interface AlgorithmPreset {
  id: string;
  name: string;
  category: 'Sorting' | 'Searching' | 'Graphs' | 'Dynamic Programming' | 'Backtracking';
  language: LanguageId;
  theoreticalTime: string;
  theoreticalSpace: string;
  description: string;
  code: string;
}

export const ALGORITHM_PRESETS: AlgorithmPreset[] = [
  {
    id: 'bubble-sort',
    name: 'Bubble Sort',
    category: 'Sorting',
    language: 'javascript',
    theoreticalTime: 'O(n²) worst/avg, O(n) best',
    theoreticalSpace: 'O(1)',
    description: 'Repeatedly compares adjacent pairs and bubbles the largest value to the end.',
    code: `function bubbleSort(arr) {
  const n = arr.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      if (arr[j] > arr[j + 1]) {
        const tmp = arr[j];
        arr[j] = arr[j + 1];
        arr[j + 1] = tmp;
      }
    }
  }
  return arr;
}

const data = [24, 11, 38, 16, 7];
console.log(bubbleSort(data));`,
  },
  {
    id: 'selection-sort',
    name: 'Selection Sort',
    category: 'Sorting',
    language: 'javascript',
    theoreticalTime: 'O(n²)',
    theoreticalSpace: 'O(1)',
    description: 'Selects the minimum element from the unsorted suffix and swaps it into place.',
    code: `function selectionSort(arr) {
  for (let i = 0; i < arr.length; i++) {
    let minIdx = i;
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[j] < arr[minIdx]) minIdx = j;
    }
    const tmp = arr[i];
    arr[i] = arr[minIdx];
    arr[minIdx] = tmp;
  }
  return arr;
}

console.log(selectionSort([29, 10, 14, 37, 13]));`,
  },
  {
    id: 'insertion-sort',
    name: 'Insertion Sort',
    category: 'Sorting',
    language: 'javascript',
    theoreticalTime: 'O(n²) worst, O(n) nearly sorted',
    theoreticalSpace: 'O(1)',
    description: 'Builds the sorted prefix one element at a time by shifting larger elements right.',
    code: `function insertionSort(arr) {
  for (let i = 1; i < arr.length; i++) {
    const key = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j];
      j = j - 1;
    }
    arr[j + 1] = key;
  }
  return arr;
}

console.log(insertionSort([12, 11, 13, 5, 6]));`,
  },
  {
    id: 'merge-sort',
    name: 'Merge Sort',
    category: 'Sorting',
    language: 'javascript',
    theoreticalTime: 'O(n log n)',
    theoreticalSpace: 'O(n)',
    description: 'Divide-and-conquer sort demonstrating recursion tree expansion and merging.',
    code: `function merge(left, right) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) {
      out.push(left[i]);
      i = i + 1;
    } else {
      out.push(right[j]);
      j = j + 1;
    }
  }
  return out.concat(left.slice(i)).concat(right.slice(j));
}

function mergeSort(arr) {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  return merge(left, right);
}

console.log(mergeSort([38, 27, 43, 3, 9, 82, 10]));`,
  },
  {
    id: 'quick-sort',
    name: 'Quick Sort',
    category: 'Sorting',
    language: 'javascript',
    theoreticalTime: 'O(n log n) avg, O(n²) worst',
    theoreticalSpace: 'O(log n) stack',
    description: 'Partitions around a pivot and recursively sorts left and right subarrays.',
    code: `function quickSort(arr) {
  if (arr.length <= 1) return arr;
  const pivot = arr[arr.length - 1];
  const left = [];
  const right = [];
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] < pivot) left.push(arr[i]);
    else right.push(arr[i]);
  }
  return [...quickSort(left), pivot, ...quickSort(right)];
}

console.log(quickSort([10, 7, 8, 9, 1, 5]));`,
  },
  {
    id: 'heap-sort',
    name: 'Heap Sort',
    category: 'Sorting',
    language: 'javascript',
    theoreticalTime: 'O(n log n)',
    theoreticalSpace: 'O(1)',
    description: 'Builds a max-heap in place and repeatedly extracts the maximum element.',
    code: `function heapify(arr, n, i) {
  let largest = i;
  const l = 2 * i + 1;
  const r = 2 * i + 2;
  if (l < n && arr[l] > arr[largest]) largest = l;
  if (r < n && arr[r] > arr[largest]) largest = r;
  if (largest !== i) {
    const tmp = arr[i];
    arr[i] = arr[largest];
    arr[largest] = tmp;
    heapify(arr, n, largest);
  }
}

function heapSort(arr) {
  const n = arr.length;
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) heapify(arr, n, i);
  for (let i = n - 1; i > 0; i--) {
    const tmp = arr[0];
    arr[0] = arr[i];
    arr[i] = tmp;
    heapify(arr, i, 0);
  }
  return arr;
}

console.log(heapSort([12, 11, 13, 5, 6, 7]));`,
  },
  {
    id: 'binary-search',
    name: 'Binary Search',
    category: 'Searching',
    language: 'javascript',
    theoreticalTime: 'O(log n)',
    theoreticalSpace: 'O(1)',
    description: 'Halves the search interval each iteration on a sorted array.',
    code: `function binarySearch(nums, target) {
  let left = 0;
  let right = nums.length - 1;
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}

const sorted = [2, 5, 8, 12, 16, 23, 38, 56];
console.log('Index:', binarySearch(sorted, 23));`,
  },
  {
    id: 'linear-search',
    name: 'Linear Search',
    category: 'Searching',
    language: 'javascript',
    theoreticalTime: 'O(n)',
    theoreticalSpace: 'O(1)',
    description: 'Scans sequentially until the target value is located.',
    code: `function linearSearch(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === target) return i;
  }
  return -1;
}

console.log('Index:', linearSearch([9, 3, 14, 7, 21], 7));`,
  },
  {
    id: 'bfs-graph',
    name: 'Breadth-First Search (BFS)',
    category: 'Graphs',
    language: 'javascript',
    theoreticalTime: 'O(V + E)',
    theoreticalSpace: 'O(V)',
    description: 'Explores graph vertices level-by-level using a FIFO queue.',
    code: `function bfs(graph, start) {
  const visited = [start];
  const queue = [start];
  const order = [];
  while (queue.length > 0) {
    const node = queue.shift();
    order.push(node);
    const neighbors = graph[node] || [];
    for (let i = 0; i < neighbors.length; i++) {
      const next = neighbors[i];
      if (!visited.includes(next)) {
        visited.push(next);
        queue.push(next);
      }
    }
  }
  return order;
}

const graph = { A: ['B', 'C'], B: ['D', 'E'], C: ['F'], D: [], E: [], F: [] };
console.log('BFS:', bfs(graph, 'A'));`,
  },
  {
    id: 'dfs-graph',
    name: 'Depth-First Search (DFS)',
    category: 'Graphs',
    language: 'javascript',
    theoreticalTime: 'O(V + E)',
    theoreticalSpace: 'O(V)',
    description: 'Traverses as deep as possible along each branch before backtracking.',
    code: `function dfs(graph, node, visited, order) {
  visited.push(node);
  order.push(node);
  const neighbors = graph[node] || [];
  for (let i = 0; i < neighbors.length; i++) {
    const next = neighbors[i];
    if (!visited.includes(next)) {
      dfs(graph, next, visited, order);
    }
  }
  return order;
}

const graph = { A: ['B', 'C'], B: ['D', 'E'], C: ['F'], D: [], E: [], F: [] };
console.log('DFS:', dfs(graph, 'A', [], []));`,
  },
  {
    id: 'dp-fib',
    name: 'Dynamic Programming (Tabulation)',
    category: 'Dynamic Programming',
    language: 'javascript',
    theoreticalTime: 'O(n)',
    theoreticalSpace: 'O(n)',
    description: 'Bottom-up Fibonacci DP table showing overlapping subproblem reuse.',
    code: `function fibDP(n) {
  const dp = [0, 1];
  for (let i = 2; i <= n; i++) {
    dp[i] = dp[i - 1] + dp[i - 2];
  }
  return dp;
}

console.log('DP Table:', fibDP(7));`,
  },
  {
    id: 'backtracking-subsets',
    name: 'Backtracking (Subsets)',
    category: 'Backtracking',
    language: 'javascript',
    theoreticalTime: 'O(n · 2ⁿ)',
    theoreticalSpace: 'O(n)',
    description: 'Explores include/exclude recursion branches and backtracks via pop().',
    code: `function subsets(nums) {
  const res = [];
  function backtrack(idx, path) {
    if (idx === nums.length) {
      res.push([...path]);
      return;
    }
    path.push(nums[idx]);
    backtrack(idx + 1, path);
    path.pop();
    backtrack(idx + 1, path);
  }
  backtrack(0, []);
  return res;
}

console.log('Subsets:', subsets([1, 2, 3]));`,
  },
];
