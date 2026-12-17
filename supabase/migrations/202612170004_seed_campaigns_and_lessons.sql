-- VEXORA Phase 8 Seed Data: Learning Lessons & Non-Fabricated Campaigns

insert into public.campaigns (slug, title, description, starts_at, ends_at, rewards)
values
  (
    '7-days-of-python',
    '7 Days of Python Tracing',
    'Solve and visualize one Python fundamentals exercise per day for 7 days to earn the Python Explorer digital badge.',
    now() - interval '1 day',
    now() + interval '29 days',
    '{"xp": 200, "badge": "Python Explorer"}'::jsonb
  ),
  (
    '30-days-of-algorithms',
    '30 Days of Algorithms',
    'Master sorting, binary search, recursion trees, and dynamic programming with verified executions.',
    now() - interval '1 day',
    now() + interval '45 days',
    '{"xp": 500, "badge": "Algorithm Pathfinder"}'::jsonb
  )
on conflict (slug) do nothing;

insert into public.lessons (path_id, slug, title, content_markdown, starter_code, language, order_index)
select lp.id, 'variables-and-loops', 'Variables & Accumulator Loops',
  'Observe how loop variables and accumulators evolve step by step in VEXORA.',
  E'nums = [3, 7, 2, 9]\ntotal = 0\nfor n in nums:\n    total += n\nprint("Sum =", total)',
  'python', 1
from public.learning_paths lp
where lp.slug = 'python-fundamentals'
on conflict (path_id, slug) do nothing;

insert into public.lessons (path_id, slug, title, content_markdown, starter_code, language, order_index)
select lp.id, 'binary-search-invariants', 'Binary Search Invariants',
  'Maintain closed search bounds [left, right] in O(log n) steps.',
  E'function binarySearch(arr, target) {\n  let left = 0, right = arr.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}\nconsole.log(binarySearch([2, 5, 8, 12, 16, 23, 38], 23));',
  'javascript', 1
from public.learning_paths lp
where lp.slug = 'algorithms-core'
on conflict (path_id, slug) do nothing;
