# VEXORA — Code Visualizer Engine

## 1. Core Architecture: Deterministic Event Replay

Instead of mutating live UI state during execution, the Visualizer operates over a recorded, validated `ExecutionTrace`. This guarantees instant **step-forward**, **step-backward**, **restart**, and **timeline scrubbing** at any playback speed.

### Checkpoint-Indexed State Reconstruction
For large traces (up to 5,000+ events):
- A pure reducer `applyTraceEvent(state, event)` computes the `VisualizerFrameState` (`activeFile`, `activeLine`, `callStack`, `scopes`, `heapObjects`, `recursionNodes`, `stdoutBuffer`, `operationCounts`).
- On trace load, the engine caches snapshots every `K = 50` events (`checkpoints: Map<number, VisualizerFrameState>`).
- Seeking to any step `S` jumps to `floor(S / K) * K` and replays at most `K - 1` events in <2 ms, keeping UI scrubbing at 60 fps.

## 2. Visualizer Subsystems (Features A–J)

| Feature | Component | Rendering Tech | Key Behavior |
| :--- | :--- | :--- | :--- |
| **A. Line Execution** | `TimelineBar` + Monaco Decorator | React + Monaco `deltaDecorations` | Current line highlight, step forward/back, play/pause, speed (`0.25x`–`4x`), scrubber, event log |
| **B. Variable Inspector** | `VariableInspector` | React + Motion diff badges | Name, type, scope, previous vs current value, pulse highlight on create/update/destroy |
| **C. Call Stack** | `CallStackPanel` | React + Motion layout | Active frames, parameters, locals, recursion depth badges |
| **D. Memory Explorer** | `MemoryExplorer` | SVG + D3 force/layered layout | Stack frames pointing to heap objects/arrays; explicit banner distinguishing educational object-reference diagrams from physical memory |
| **E. Data Structures** | `DataStructureCanvas` | SVG / Canvas + D3 transitions | Auto-detected or annotated views for Arrays, Linked Lists, Stacks, Queues, Hash Tables, Trees/BSTs, Heaps, Graphs, Tries |
| **F. Recursion Tree** | `RecursionTreeView` | D3 `tree()` SVG | Parent-child call nodes, arguments, return values, active/completed state |
| **G. Control Flow** | `ControlFlowGraph` | Static AST CFG + SVG | Highlighted basic blocks, branches, loop edges synced to current step |
| **H. Pointers** | `PointerOverlay` | SVG Bezier arrows | Rendered only when `trace.coverage.pointers === true` |
| **I. Algorithm Library** | `/algorithms` + Presets | Curated traces + live editable code | Bubble, Selection, Insertion, Merge, Quick, Heap sort; Linear, Binary search; BFS, DFS; DP, Backtracking |
| **J. Complexity Panel** | `ComplexityPanel` | React + Recharts/SVG | Displays *Theoretical Big-O* separately from *Measured Step/Comparison/Swap Counts* |

## 3. Accessibility & Performance Guardrails

- **Reduced Motion**: Respects `prefers-reduced-motion: reduce` and provides an in-app motion toggle; replaces spring translations with instant opacity/border highlights.
- **Large Trace Safety**: Canvas fallback for arrays > 100 elements or graphs > 60 nodes; virtualized event history list.
- **Coverage Transparency**: Reads `trace.coverage` and displays an info pill listing exact limitations (e.g., *"Python educational reference model — raw memory addresses are object IDs"*).
