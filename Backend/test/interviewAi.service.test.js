import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.OPENROUTER_API_KEY = 'test-key';
process.env.OPENROUTER_MODEL = 'test/model';
process.env.OPENROUTER_STREAMING = 'true';
process.env.OPENROUTER_MAX_RETRIES = '2';

const { interviewAiService } = await import('../src/services/interviewAi.service.js');
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

const sseResponse = (content) => {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (const fragment of content) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          choices: [{ delta: { content: fragment } }],
        })}\n\n`));
      }
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
};

const jsonResponse = (content) => new Response(JSON.stringify({
  choices: [{ message: { content: JSON.stringify(content) } }],
  usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 },
}), { status: 200, headers: { 'Content-Type': 'application/json' } });

const interview = {
  targetRole: 'Backend Engineer',
  category: 'technical',
  difficulty: 'hard',
  currentQuestionNumber: 1,
  totalQuestions: 3,
  interviewContext: {
    skills: ['Node.js', 'MongoDB'],
    projects: [{ title: 'CareerSync', description: 'Interview platform', technologies: 'Node.js' }],
    experience: [],
    education: [],
  },
};

describe('OpenRouter interview generation', () => {
  test('streams question text but returns only a validated structured question', async () => {
    const body = '{"questionText":"How would you isolate failures in this service?","questionType":"technical"}';
    const fragments = [];
    let requestBody;
    globalThis.fetch = async (_url, options) => {
      requestBody = JSON.parse(options.body);
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      return sseResponse([body.slice(0, 29), body.slice(29)]);
    };

    const result = await interviewAiService.generateQuestion({
      interview,
      history: [],
      onQuestionDelta: ({ delta }) => fragments.push(delta),
    });

    assert.deepEqual(result, {
      questionText: 'How would you isolate failures in this service?',
      questionType: 'technical',
    });
    assert.equal(requestBody.stream, true);
    assert.equal(fragments.join(''), result.questionText);
  });

  test('falls back to a non-streaming response if the stream fails', async () => {
    let calls = 0;
    const events = [];
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('not an event stream', { status: 200 });
      return jsonResponse({
        questionText: 'What trade-offs shaped your project architecture?',
        questionType: 'project',
      });
    };

    const result = await interviewAiService.generateQuestion({
      interview,
      history: [],
      onQuestionDelta: (event) => events.push(event),
    });

    assert.equal(calls, 2);
    assert.equal(result.questionType, 'project');
    assert.ok(events.some((event) => event.reset));
  });

  test('retries a rate-limited streaming request', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('{}', {
        status: 429,
        headers: { 'retry-after': '0' },
      });
      return sseResponse(['{"questionText":"How do you model consistency?","questionType":"technical"}']);
    };

    const result = await interviewAiService.generateQuestion({ interview, history: [] });
    assert.equal(calls, 2);
    assert.equal(result.questionText, 'How do you model consistency?');
  });

  test('rejects invalid structured follow-up decisions', async () => {
    globalThis.fetch = async () => jsonResponse({
      shouldFollowUp: 'yes',
      evaluation: { score: 8, correctness: 8, clarity: 8, depth: 8, feedback: '' },
      nextQuestion: null,
    });

    await assert.rejects(
      interviewAiService.evaluateAnswerAndGenerateNext({
        interview,
        history: [{ questionText: 'How do you model data?', userAnswer: 'With indexes.' }],
      }),
      (error) => error.code === 'INVALID_INTERVIEW_AI_RESPONSE'
    );
  });
});
