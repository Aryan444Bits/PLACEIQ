import { useState } from 'react';
import { Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { toISOWithOffset } from '../../lib/date';
import { CHALLENGE_DIFFICULTY_TO_VALUE, toBackendEnum } from '../../lib/enums';
import FormError from './FormError';

const AVAILABLE_LANGUAGES = ['javascript', 'python', 'cpp', 'java'];

export default function ChallengeForm({
  onSubmit,
  isPending = false,
  error = null,
  submitLabel = 'Add Problem',
}) {
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [supportedLanguages, setSupportedLanguages] = useState(['javascript', 'python']);
  const [starterCode, setStarterCode] = useState('');
  const [testCasesInput, setTestCasesInput] = useState('');
  const [status, setStatus] = useState('published');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [localError, setLocalError] = useState(null);

  const toggleLanguage = (lang) => {
    setSupportedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const fieldErrors = {};
    if (!title.trim()) fieldErrors.title = 'Title is required.';
    if (!description.trim()) fieldErrors.description = 'Description is required.';
    if (!problemStatement.trim()) fieldErrors.problemStatement = 'Problem statement is required.';

    let parsedTestCases;
    if (testCasesInput.trim()) {
      try {
        const parsed = JSON.parse(testCasesInput);
        if (!Array.isArray(parsed)) {
          fieldErrors.testCases = 'Test cases must be a JSON array.';
        } else {
          parsedTestCases = parsed.map((tc) => ({
            input: String(tc.input ?? ''),
            expectedOutput: String(tc.expectedOutput ?? ''),
            visibility: tc.visibility || (tc.isHidden ? 'hidden' : 'sample'),
          }));
        }
      } catch {
        fieldErrors.testCases = 'Test cases must be valid JSON.';
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      setLocalError({ message: 'Please fix the highlighted fields.', fieldErrors });
      return;
    }

    setLocalError(null);

    const payload = {
      title: title.trim(),
      difficulty: toBackendEnum(CHALLENGE_DIFFICULTY_TO_VALUE, difficulty, 'medium'),
      topic: topic.trim() || 'Algorithms',
      description: description.trim(),
      problemStatement: problemStatement.trim(),
    };

    if (supportedLanguages.length > 0) {
      payload.supportedLanguages = supportedLanguages;
    }
    if (starterCode.trim()) {
      const langs = supportedLanguages.length > 0 ? supportedLanguages : ['javascript'];
      payload.starterCode = langs.map((lang) => ({
        language: lang,
        template: starterCode,
      }));
    }
    if (parsedTestCases) payload.testCases = parsedTestCases;
    if (status) payload.status = status;

    const startIso = toISOWithOffset(startDate);
    const endIso = toISOWithOffset(endDate);
    if (startIso) payload.startDate = startIso;
    if (endIso) payload.endDate = endIso;

    onSubmit(payload, () => {
      setTitle('');
      setDescription('');
      setProblemStatement('');
      setStarterCode('');
      setTestCasesInput('');
      setStartDate('');
      setEndDate('');
    });
  };

  const activeError = localError || error;
  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#16161A] border border-[#E5E1D8] dark:border-white/10 text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15';

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-[#111114] border border-[#E5E1D8] dark:border-white/10 rounded-2xl p-5 space-y-4"
    >
      <FormError error={activeError} />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Challenge title (e.g., Course Schedule II) *"
            className={inputClass}
          />
          <FormError error={activeError} field="title" />
        </div>
        <div>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className={inputClass}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <FormError error={activeError} field="difficulty" />
        </div>
        <div>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (e.g., Graphs)"
            className={inputClass}
          />
          <FormError error={activeError} field="topic" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary / description *"
            className={inputClass}
          />
          <FormError error={activeError} field="description" />
        </div>
        <div>
          <textarea
            rows={2}
            value={problemStatement}
            onChange={(e) => setProblemStatement(e.target.value)}
            placeholder="Full problem statement, constraints & examples *"
            className={inputClass}
          />
          <FormError error={activeError} field="problemStatement" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C544E] dark:text-zinc-400 hover:text-[#1C1510] dark:hover:text-white cursor-pointer"
        >
          {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {showAdvanced ? 'Hide' : 'Show'} optional fields (languages, starter code, test cases, schedule)
        </button>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#C2410C] hover:bg-[#A83204] text-white dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {isPending ? 'Saving...' : submitLabel}
        </button>
      </div>

      {showAdvanced && (
        <div className="pt-3 border-t border-[#E5E1D8]/60 dark:border-white/10 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={inputClass}
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1">
                Start Date
              </label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
              <FormError error={activeError} field="startDate" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1">
                End Date
              </label>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputClass}
              />
              <FormError error={activeError} field="endDate" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1.5">
              Supported Languages
            </label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_LANGUAGES.map((lang) => {
                const active = supportedLanguages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleLanguage(lang)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#FDF3EB] text-[#C2410C] border-[#FAD3B4] dark:bg-[#22C55E]/15 dark:text-[#22C55E] dark:border-[#22C55E]/30'
                        : 'bg-[#FAF6F0] text-[#5C544E] border-[#E5E1D8] dark:bg-white/[0.04] dark:text-zinc-400 dark:border-white/10'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1">
                Starter Code (optional)
              </label>
              <textarea
                rows={3}
                value={starterCode}
                onChange={(e) => setStarterCode(e.target.value)}
                placeholder="function solve(input) { ... }"
                className={`${inputClass} font-mono text-xs`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C544E] dark:text-zinc-400 mb-1">
                Test Cases JSON (optional)
              </label>
              <textarea
                rows={3}
                value={testCasesInput}
                onChange={(e) => setTestCasesInput(e.target.value)}
                placeholder='[{"input":"2 7","expectedOutput":"9","visibility":"sample"}]'
                className={`${inputClass} font-mono text-xs`}
              />
              <FormError error={activeError} field="testCases" />
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
