-- Seed initial curated competitive programming problems (samples public via RLS; hidden cases protected via is_hidden = true)

with p1 as (
  insert into public.problems (
    slug, title, description, difficulty, tags, constraints,
    examples, input_format, output_format, supported_languages,
    editorial, hints, time_limit_ms, memory_limit_mb, is_published
  )
  values (
    'two-sum-indices',
    'Two Sum Indices',
    'Given an array of integers nums and an integer target, output the 0-based indices i < j such that nums[i] + nums[j] == target. Assume exactly one valid pair exists.',
    'easy',
    array['Arrays', 'Hash Table'],
    '2 <= n <= 10^4, -10^9 <= nums[i], target <= 10^9',
    '[{"input":"4\n2 7 11 15\n9","output":"0 1","explanation":"nums[0] + nums[1] = 2 + 7 = 9"}]'::jsonb,
    'Line 1: integer n. Line 2: n space-separated integers. Line 3: integer target.',
    'Two space-separated 0-based indices i and j.',
    array['python', 'javascript', 'typescript', 'c', 'cpp', 'java'],
    'Use a hash map storing value -> index as you scan left-to-right in O(n) time and O(n) space.',
    array['Check if (target - nums[i]) has already been seen before inserting nums[i].'],
    2000,
    128,
    true
  )
  on conflict (slug) do update set is_published = true
  returning id
),
p2 as (
  insert into public.problems (
    slug, title, description, difficulty, tags, constraints,
    examples, input_format, output_format, supported_languages,
    editorial, hints, time_limit_ms, memory_limit_mb, is_published
  )
  values (
    'valid-parentheses',
    'Balanced Brackets',
    'Given a string consisting solely of (), [], and {}, print YES if every opening bracket is closed in the correct nested order, otherwise print NO.',
    'beginner',
    array['Strings', 'Data structures', 'Stacks'],
    '1 <= |s| <= 10^5',
    '[{"input":"{[()]}","output":"YES","explanation":"All brackets match in LIFO order."}]'::jsonb,
    'A single line containing the bracket string s.',
    'YES or NO.',
    array['python', 'javascript', 'typescript', 'c', 'cpp', 'java'],
    'Push opening brackets onto a stack and verify each closing bracket matches the top of the stack in O(n) time.',
    array['If the stack is empty when encountering a closing bracket, return NO immediately.'],
    2000,
    128,
    true
  )
  on conflict (slug) do update set is_published = true
  returning id
),
p3 as (
  insert into public.problems (
    slug, title, description, difficulty, tags, constraints,
    examples, input_format, output_format, supported_languages,
    editorial, hints, time_limit_ms, memory_limit_mb, is_published
  )
  values (
    'binary-search-lower-bound',
    'First Occurrence Binary Search',
    'Given a sorted array of n integers and a target x, find the smallest 0-based index where nums[idx] == x, or print -1 if absent.',
    'medium',
    array['Searching', 'Arrays', 'Binary Search'],
    '1 <= n <= 10^5, -10^9 <= nums[i], x <= 10^9',
    '[{"input":"6\n1 2 2 2 5 9\n2","output":"1","explanation":"First 2 appears at index 1."}]'::jsonb,
    'Line 1: n. Line 2: n sorted integers. Line 3: target x.',
    'Smallest 0-based index or -1.',
    array['python', 'javascript', 'typescript', 'c', 'cpp', 'java'],
    'Maintain candidate answer ans = -1; whenever nums[mid] == target, record ans = mid and continue searching left (right = mid - 1).',
    array['Standard binary search may stop at any matching index; keep narrowing left to find the first occurrence.'],
    2000,
    128,
    true
  )
  on conflict (slug) do update set is_published = true
  returning id
)
insert into public.problem_test_cases (problem_id, input, expected_output, is_hidden, order_index)
select id, '4\n2 7 11 15\n9', '0 1', false, 1 from p1
union all
select id, '3\n3 2 4\n6', '1 2', true, 2 from p1
union all
select id, '2\n3 3\n6', '0 1', true, 3 from p1
union all
select id, '{[()]}', 'YES', false, 1 from p2
union all
select id, '([)]', 'NO', true, 2 from p2
union all
select id, '((()))[]', 'YES', true, 3 from p2
union all
select id, '6\n1 2 2 2 5 9\n2', '1', false, 1 from p3
union all
select id, '5\n1 3 5 7 9\n4', '-1', true, 2 from p3
union all
select id, '4\n5 5 5 5\n5', '0', true, 3 from p3;
