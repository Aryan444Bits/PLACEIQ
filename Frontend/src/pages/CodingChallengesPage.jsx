import { useState } from 'react';
import {
  CheckCircle2,
  CircleDot,
  Circle,
  ChevronRight,
  Play,
  Send,
  X,
  Code2,
} from 'lucide-react';
import { cn } from '../lib/utils';

const INITIAL_CHALLENGES = [
  {
    name: 'Two Sum',
    difficulty: 'EASY',
    status: 'Accepted',
    category: 'Array',
    prompt:
      'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
    example: 'Input: nums = [2,7,11,15], target = 9  →  Output: [0,1]',
    starter: `function twoSum(nums, target) {\n  const map = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const comp = target - nums[i];\n    if (map.has(comp)) return [map.get(comp), i];\n    map.set(nums[i], i);\n  }\n}`,
  },
  {
    name: 'Reverse Linked List',
    difficulty: 'EASY',
    status: 'Attempted',
    category: 'Linked List',
    prompt: 'Given the head of a singly linked list, reverse the list, and return the reversed list.',
    example: 'Input: head = [1,2,3,4,5]  →  Output: [5,4,3,2,1]',
    starter: `function reverseList(head) {\n  let prev = null, curr = head;\n  while (curr) {\n    const next = curr.next;\n    curr.next = prev;\n    prev = curr;\n    curr = next;\n  }\n  return prev;\n}`,
  },
  {
    name: 'LRU Cache',
    difficulty: 'MEDIUM',
    status: 'Accepted',
    category: 'Design',
    prompt: 'Design a data structure that follows the constraints of a Least Recently Used (LRU) cache with O(1) get and put.',
    example: 'LRUCache(2) → put(1,1), put(2,2), get(1) => 1, put(3,3) evicts key 2',
    starter: `class LRUCache {\n  constructor(capacity) {\n    this.capacity = capacity;\n    this.cache = new Map();\n  }\n  get(key) {\n    if (!this.cache.has(key)) return -1;\n    const val = this.cache.get(key);\n    this.cache.delete(key);\n    this.cache.set(key, val);\n    return val;\n  }\n}`,
  },
  {
    name: 'Binary Tree Level Order',
    difficulty: 'MEDIUM',
    status: 'Pending',
    category: 'Tree',
    prompt: 'Given the root of a binary tree, return the level order traversal of its nodes values (from left to right, level by level).',
    example: 'Input: root = [3,9,20,null,null,15,7]  →  Output: [[3],[9,20],[15,7]]',
    starter: `function levelOrder(root) {\n  if (!root) return [];\n  const res = [], q = [root];\n  while (q.length) {\n    const size = q.length, level = [];\n    for (let i = 0; i < size; i++) {\n      const node = q.shift();\n      level.push(node.val);\n      if (node.left) q.push(node.left);\n      if (node.right) q.push(node.right);\n    }\n    res.push(level);\n  }\n  return res;\n}`,
  },
  {
    name: 'Merge K Sorted Lists',
    difficulty: 'HARD',
    status: 'Pending',
    category: 'Heap',
    prompt: 'You are given an array of k linked-lists, each sorted in ascending order. Merge all into one sorted linked-list.',
    example: 'Input: lists = [[1,4,5],[1,3,4],[2,6]]  →  Output: [1,1,2,3,4,4,5,6]',
    starter: `function mergeKLists(lists) {\n  // Min-heap or divide-and-conquer merge\n  return null;\n}`,
  },
  {
    name: 'Trapping Rain Water',
    difficulty: 'HARD',
    status: 'Pending',
    category: 'Stack',
    prompt: 'Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.',
    example: 'Input: height = [0,1,0,2,1,0,1,3,2,1,2,1]  →  Output: 6',
    starter: `function trap(height) {\n  let left = 0, right = height.length - 1;\n  let leftMax = 0, rightMax = 0, water = 0;\n  // Two-pointer scan\n  return water;\n}`,
  },
];

export default function CodingChallengesPage() {
  const [challenges, setChallenges] = useState(INITIAL_CHALLENGES);
  const [filter, setFilter] = useState('All');
  const [activeProblem, setActiveProblem] = useState(null);
  const [code, setCode] = useState('');
  const [testOutput, setTestOutput] = useState(null);

  const filteredChallenges = challenges.filter((c) => {
    if (filter === 'All') return true;
    return c.difficulty.toLowerCase() === filter.toLowerCase();
  });

  const openProblem = (problem) => {
    setActiveProblem(problem);
    setCode(problem.starter);
    setTestOutput(null);
  };

  const handleRunTests = () => {
    const hasLogic = code.trim().length > 40 && !code.includes('// Min-heap');
    setTestOutput(
      hasLogic
        ? { passed: true, text: 'Sample Test Cases Passed (3/3) · Runtime: 52ms' }
        : { passed: false, text: 'Sample Case 1 Failed: Expected non-empty return value.' }
    );
  };

  const handleSubmit = () => {
    if (!activeProblem) return;
    const hasLogic = code.trim().length > 40 && !code.includes('// Min-heap');
    const newStatus = hasLogic ? 'Accepted' : 'Attempted';
    setChallenges((prev) =>
      prev.map((c) => (c.name === activeProblem.name ? { ...c, status: newStatus } : c))
    );
    setActiveProblem((prev) => (prev ? { ...prev, status: newStatus } : null));
    setTestOutput({
      passed: hasLogic,
      text: hasLogic
        ? 'Accepted! All hidden test cases passed (18/18).'
        : 'Attempt recorded. Complete the implementation to pass all hidden cases.',
    });
  };

  const solvedCount = challenges.filter((c) => c.status === 'Accepted').length + 10;
  const attemptedCount = challenges.filter((c) => c.status === 'Attempted').length + 2;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1510] dark:text-white">
            Coding Challenges
          </h2>
          <p className="text-sm text-[#5C544E] dark:text-slate-400 mt-1">
            Sharpen algorithms, data structures, and problem-solving skills.
          </p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm">
          <p className="text-3xl font-bold tracking-tight text-[#C2410C] dark:text-[#22C55E] font-mono">
            {solvedCount}
          </p>
          <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">Solved</p>
        </div>
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm">
          <p className="text-3xl font-bold tracking-tight text-[#D97706] dark:text-[#F59E0B] font-mono">
            {attemptedCount}
          </p>
          <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">Attempted</p>
        </div>
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 text-center space-y-1 shadow-sm">
          <p className="text-3xl font-bold tracking-tight text-[#1C1510] dark:text-white font-mono">
            50
          </p>
          <p className="text-sm font-medium text-[#5C544E] dark:text-slate-400">Total</p>
        </div>
      </div>

      {/* Interactive Problem Workspace */}
      {activeProblem && (
        <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E5E1D8]/60 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FDF3EB] dark:bg-[#22C55E]/15 flex items-center justify-center text-[#C2410C] dark:text-[#22C55E]">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1C1510] dark:text-white">
                  {activeProblem.name}
                </h3>
                <p className="text-xs text-[#5C544E] dark:text-zinc-400">
                  {activeProblem.category} · {activeProblem.difficulty} · Status: {activeProblem.status}
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveProblem(null)}
              className="p-1.5 rounded-lg text-[#5C544E] hover:bg-[#FAF6F0] dark:text-zinc-400 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-[#1C1510] dark:text-zinc-200">{activeProblem.prompt}</p>
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-xs font-mono text-[#5C544E] dark:text-zinc-300">
            {activeProblem.example}
          </div>

          <textarea
            rows={8}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full p-4 rounded-xl font-mono text-xs bg-[#1C1510] text-stone-100 dark:bg-[#09090B] border border-[#E5E1D8] dark:border-white/10 focus:outline-none focus:border-[#C2410C]"
          />

          {testOutput && (
            <div
              className={cn(
                'px-4 py-2.5 rounded-xl text-xs font-medium border',
                testOutput.passed
                  ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                  : 'bg-amber-50 text-[#D97706] border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30'
              )}
            >
              {testOutput.text}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              onClick={handleRunTests}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-zinc-200 hover:bg-[#FAF6F0] dark:hover:bg-white/5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Run Tests
            </button>
            <button
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Submit Code
            </button>
          </div>
        </div>
      )}

      {/* Problem List Card */}
      <div className="rounded-2xl border border-[#E5E1D8] dark:border-white/10 bg-white dark:bg-[#111114] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E1D8]/60 dark:border-white/5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-[#1C1510] dark:text-white">Problem List</h3>

          <div className="flex items-center gap-1.5 bg-[#FAF6F0] dark:bg-white/5 p-1 rounded-xl border border-[#E5E1D8]/60 dark:border-transparent">
            {['All', 'Easy', 'Medium', 'Hard'].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  filter === tab
                    ? 'bg-white dark:bg-[#09090B] text-[#C2410C] dark:text-white shadow-2xs'
                    : 'text-[#5C544E] dark:text-slate-400 hover:text-[#1C1510] dark:hover:text-white'
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#E5E1D8]/60 dark:divide-white/5">
          {filteredChallenges.map((c) => (
            <div
              key={c.name}
              onClick={() => openProblem(c)}
              className="px-6 py-4 border-b border-[#E5E1D8]/60 dark:border-white/5 last:border-0 flex items-center justify-between gap-4 hover:bg-[#FAF6F0]/70 dark:hover:bg-white/5 transition cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {c.status === 'Accepted' && (
                  <CheckCircle2 className="w-5 h-5 text-[#C2410C] dark:text-[#22C55E] shrink-0" />
                )}
                {c.status === 'Attempted' && (
                  <CircleDot className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                )}
                {c.status === 'Pending' && (
                  <Circle className="w-5 h-5 text-[#E5E1D8] dark:text-slate-600 shrink-0" />
                )}

                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1C1510] dark:text-white truncate">
                    {c.name}
                  </p>
                  <p className="text-xs text-[#5C544E] dark:text-slate-400 mt-0.5">{c.category}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap font-mono',
                    c.difficulty === 'EASY' &&
                      'bg-[#FDF3EB] text-[#C2410C] border border-[#FAD3B4] dark:bg-[#22C55E]/10 dark:text-[#22C55E] dark:border-transparent',
                    c.difficulty === 'MEDIUM' &&
                      'bg-[#FEF6E9] text-[#D97706] border border-[#F9E1B8] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B] dark:border-transparent',
                    c.difficulty === 'HARD' &&
                      'bg-rose-50 text-[#B91C1C] border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-transparent'
                  )}
                >
                  {c.difficulty}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5C544E]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
