-- VEXORA Seed Data: Achievements & Starter Learning Paths

insert into public.achievements (id, title, description, category, icon, xp_reward)
values
  ('first_run', 'First Execution', 'Execute your first program in the VEXORA IDE.', 'ide', 'terminal', 25),
  ('first_trace', 'Trace Explorer', 'Record and inspect an execution trace in the Visualizer.', 'visualizer', 'eye', 40),
  ('first_ac', 'First Accepted', 'Solve your first competitive programming problem.', 'competitive', 'trophy', 75),
  ('streak_7', 'Seven-Day Streak', 'Maintain a 7-day validated coding streak.', 'streak', 'flame', 150),
  ('first_match', 'Arena Challenger', 'Complete a multiplayer coding match.', 'multiplayer', 'swords', 100)
on conflict (id) do nothing;

insert into public.learning_paths (slug, title, language, level, description, order_index)
values
  ('python-fundamentals', 'Python Fundamentals', 'python', 'beginner', 'Variables, loops, functions, lists, and execution tracing in Python.', 1),
  ('algorithms-core', 'Algorithms & Complexity', 'javascript', 'intermediate', 'Sorting, searching, recursion trees, graphs, and dynamic programming.', 2),
  ('data-structures-memory', 'Data Structures & Memory', 'cpp', 'intermediate', 'Arrays, linked lists, stacks, queues, trees, and memory models.', 3)
on conflict (slug) do nothing;
