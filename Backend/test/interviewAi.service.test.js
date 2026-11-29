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

const streamingJsonResponse = (content) => sseResponse([JSON.stringify(content)]);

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

  test('calculates the final score from the validated weighted question rubric', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return streamingJsonResponse({
        questionNumber: 1,
        technicalCorrectness: 8,
        conceptualUnderstanding: 8,
        problemSolving: 8,
        completeness: 8,
        relevance: 8,
        clarity: 8,
        communication: 8,
        resumeProjectKnowledge: 8,
        confidence: 7,
        confidenceEvidence: 'I would start with a timeout.',
        feedback: 'Clear, correct answer.',
        strengths: ['Clear reasoning'],
        improvements: [],
        incorrectConcepts: [],
        topicsToStudy: [],
      });
      if (calls === 2) return streamingJsonResponse({
        questionNumber: 2,
        technicalCorrectness: 6,
        conceptualUnderstanding: 6,
        problemSolving: 6,
        completeness: 6,
        relevance: 6,
        clarity: 6,
        communication: 6,
        resumeProjectKnowledge: 6,
        confidence: null,
        confidenceEvidence: null,
        feedback: 'The answer missed an important trade-off.',
        strengths: [],
        improvements: ['Discuss trade-offs'],
        incorrectConcepts: ['Retries can be unbounded'],
        topicsToStudy: ['Retry policies'],
      });
      return streamingJsonResponse({
        strengths: ['Clear reasoning'],
        weaknesses: ['Some missing trade-offs'],
        incorrectConcepts: ['Retries can be unbounded'],
        recommendations: ['Discuss failure modes'],
        topicsToStudy: ['Retry policies'],
        overallSummary: 'The candidate communicated clearly and showed core understanding.',
      });
    };

    const result = await interviewAiService.evaluateInterview({
      interview,
      history: [
        {
          questionIndex: 1,
          questionType: 'technical',
          questionText: 'How do you handle a slow dependency?',
          userAnswer: 'I would start with a timeout.',
        },
        {
          questionIndex: 2,
          questionType: 'technical',
          questionText: 'How would you retry failed requests?',
          userAnswer: 'I would retry a few times.',
        },
      ],
    });

    assert.equal(result.score, 70);
    assert.equal(result.questionEvaluations[0].score, 80);
    assert.equal(result.questionEvaluations[0].confidenceEvidence, 'I would start with a timeout.');
    assert.equal(result.questionEvaluations[1].score, 60);
    assert.equal(calls, 3);
  });

  test('rejects confidence claims without an exact answer-text quote', async () => {
    globalThis.fetch = async () => streamingJsonResponse({
      questionNumber: 1,
      technicalCorrectness: 8,
      conceptualUnderstanding: 8,
      problemSolving: 8,
      completeness: 8,
      relevance: 8,
      clarity: 8,
      communication: 8,
      resumeProjectKnowledge: 8,
      confidence: 8,
      confidenceEvidence: 'I am certain.',
      feedback: 'Clear answer.',
      strengths: [],
      improvements: [],
      incorrectConcepts: [],
      topicsToStudy: [],
    });

    await assert.rejects(
      interviewAiService.evaluateInterview({
        interview,
        history: [{
          questionIndex: 1,
          questionType: 'technical',
          questionText: 'Explain a cache.',
          userAnswer: 'A cache stores frequently accessed data.',
        }],
      }),
      (error) => error.code === 'INVALID_INTERVIEW_AI_RESPONSE'
    );
  });
});
