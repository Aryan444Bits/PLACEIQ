const TERMINAL_STATUSES = new Set([
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Compilation Error',
  'Runtime Error (SIGSEGV)',
  'Runtime Error (SIGXFSZ)',
  'Runtime Error (SIGFPE)',
  'Runtime Error (SIGABRT)',
  'Runtime Error (NZEC)',
  'Runtime Error (Other)',
  'Internal Error',
  'Exec Format Error',
]);

const STATUS_CODES = Object.freeze({
  Accepted: 'completed',
  'Wrong Answer': 'wrong_answer',
  'Time Limit Exceeded': 'time_limit_exceeded',
  'Memory Limit Exceeded': 'memory_limit_exceeded',
  'Compilation Error': 'compilation_error',
  'Runtime Error (SIGSEGV)': 'runtime_error',
  'Runtime Error (SIGXFSZ)': 'runtime_error',
  'Runtime Error (SIGFPE)': 'runtime_error',
  'Runtime Error (SIGABRT)': 'runtime_error',
  'Runtime Error (NZEC)': 'runtime_error',
  'Runtime Error (Other)': 'runtime_error',
  'Internal Error': 'runtime_error',
  'Exec Format Error': 'runtime_error',
});

const truncateUtf8 = (value, maxBytes) => {
  const buffer = Buffer.from(value, 'utf8');
  if (buffer.length <= maxBytes) return { value, truncated: false };
  let end = maxBytes;
  while (end > 0 && (buffer[end] & 0xC0) === 0x80) end -= 1;
  return { value: buffer.subarray(0, end).toString('utf8'), truncated: true };
};

export const isTerminalStatus = (status) => TERMINAL_STATUSES.has(status);

export const normalizeResult = (result, maxOutputBytes) => {
  if (!result || typeof result !== 'object'
      || !result.status || typeof result.status.description !== 'string'
      || !isTerminalStatus(result.status.description)) {
    return null;
  }

  let remainingBytes = maxOutputBytes;
  const stdout = truncateUtf8(typeof result.stdout === 'string' ? result.stdout : '', remainingBytes);
  remainingBytes -= Buffer.byteLength(stdout.value, 'utf8');
  const stderr = truncateUtf8(typeof result.stderr === 'string' ? result.stderr : '', remainingBytes);
  remainingBytes -= Buffer.byteLength(stderr.value, 'utf8');
  const compileOutput = truncateUtf8(
    typeof result.compile_output === 'string' ? result.compile_output : '',
    remainingBytes
  );
  const status = STATUS_CODES[result.status.description];

  return {
    status,
    stdout: stdout.value,
    stderr: stderr.value,
    compileOutput: compileOutput.value,
    message: typeof result.message === 'string' ? result.message : null,
    runtimeMs: result.time !== null && result.time !== undefined
      && Number.isFinite(Number(result.time)) ? Number(result.time) * 1000 : null,
    memoryKb: result.memory !== null && result.memory !== undefined
      && Number.isFinite(Number(result.memory)) ? Number(result.memory) : null,
    outputTruncated: stdout.truncated || stderr.truncated || compileOutput.truncated,
  };
};

export default normalizeResult;
