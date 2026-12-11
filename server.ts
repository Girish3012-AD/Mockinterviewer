import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import next from 'next';

const PORT = 3000;
const dev = process.env.NODE_ENV !== 'production';
const nextApp = next({ dev });
const handle = nextApp.getRequestHandler();

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    return 'Gemini API authentication failed. Please verify your API key in Settings > Secrets.';
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return 'Gemini API rate limit reached. Please wait a moment or check your API key quota in Settings > Secrets.';
  }
  return message || 'Failed to generate AI response.';
}

interface SessionRecord {
  id: string;
  job_description: string;
  resume: string;
  status: 'pending' | 'active' | 'completed';
  created_at: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  interview_plan: Array<{
    id: number;
    question: string;
    type: 'behavioral' | 'technical';
    focus_area: string;
  }>;
  claims: Array<{
    id: string;
    statement: string;
    category: string;
    interview_risk: 'High' | 'Medium' | 'Low';
    importance: number;
    probe_suggestion: string;
  }>;
  job_fit?: {
    readiness_score_percentage: number;
    summary: string;
    skill_gaps: Array<{ skill: string; gap_type: string; explanation: string }>;
  };
  code_submissions: Array<{ question: string; code: string; result: string }>;
  readiness_score?: number | null;
  evaluation?: {
    overall_score: number;
    technical_score: number;
    behavioral_score: number;
    communication_score: number;
    strengths: string[];
    areas_for_improvement: string[];
    detailed_feedback: string;
  } | null;
}

const sessionsStore = new Map<string, SessionRecord>();

async function evaluateSession(session: SessionRecord) {
  if (session.evaluation && session.status === 'completed') {
    return session.evaluation;
  }

  const ai = getGeminiClient();
  const transcript = session.history
    .map((h) => `${h.role === 'assistant' ? 'Alex' : 'Candidate'}: ${h.content}`)
    .join('\n');

  const codeContext =
    session.code_submissions.length > 0
      ? `\n\nCode Submissions:\n${session.code_submissions
          .map((c, i) => `Submission ${i + 1} (${c.question}):\n${c.code}\nResult: ${c.result}`)
          .join('\n\n')}`
      : '';

  const prompt = `You are an expert technical hiring manager evaluating a completed mock interview.
Job Description:
${session.job_description}

Candidate Resume:
${session.resume}

Interview Transcript:
${transcript || '(The candidate ended the interview before answering questions.)'}
${codeContext}

Evaluate the candidate fairly based ONLY on the evidence in the transcript and code submissions. If the interview ended early with few answers, score realistically and note that limited evidence was provided.`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overall_score: { type: Type.INTEGER, description: 'Overall score from 0 to 100' },
          technical_score: { type: Type.INTEGER, description: 'Technical score from 0 to 100' },
          behavioral_score: { type: Type.INTEGER, description: 'Behavioral/STAR score from 0 to 100' },
          communication_score: { type: Type.INTEGER, description: 'Communication score from 0 to 100' },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 4 concrete strengths demonstrated',
          },
          areas_for_improvement: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 4 actionable areas to improve',
          },
          detailed_feedback: {
            type: Type.STRING,
            description: 'Concise paragraph of constructive, specific feedback',
          },
        },
        required: [
          'overall_score',
          'technical_score',
          'behavioral_score',
          'communication_score',
          'strengths',
          'areas_for_improvement',
          'detailed_feedback',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  session.status = 'completed';
  session.readiness_score = parsed.overall_score;
  session.evaluation = parsed;
  return parsed;
}

nextApp.prepare().then(() => {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const httpServer = createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  // --- REST API ENDPOINTS ---

  app.post('/api/sessions', (req, res) => {
    const { job_description, resume } = req.body ?? {};
    if (!job_description || !resume) {
      return res.status(400).json({ error: 'Both job_description and resume are required.' });
    }
    const sessionId = uuidv4();

    sessionsStore.set(sessionId, {
      id: sessionId,
      job_description: String(job_description),
      resume: String(resume),
      status: 'pending',
      created_at: new Date().toISOString(),
      history: [],
      interview_plan: [],
      claims: [],
      code_submissions: [],
      readiness_score: null,
      evaluation: null,
    });

    res.json({ session_id: sessionId, status: 'created' });
  });

  app.post('/api/sessions/:sessionId/start', (req, res) => {
    const session = sessionsStore.get(req.params.sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    session.status = 'active';
    res.json({ status: 'started' });
  });

  app.post('/api/sessions/:sessionId/end', async (req, res) => {
    const session = sessionsStore.get(req.params.sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    try {
      const evaluation = await evaluateSession(session);
      res.json(evaluation);
    } catch (err) {
      console.error('Error evaluating session:', err);
      res.status(502).json({ error: formatGeminiError(err) });
    }
  });

  app.get('/api/sessions', (_req, res) => {
    const list = Array.from(sessionsStore.values())
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((s) => ({
        id: s.id,
        created_at: s.created_at,
        status: s.status,
        readiness_score: s.readiness_score ?? null,
      }));
    res.json(list);
  });

  app.get('/api/sessions/:sessionId', (req, res) => {
    const session = sessionsStore.get(req.params.sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    res.json(session);
  });

  app.delete('/api/sessions/:sessionId', (req, res) => {
    if (sessionsStore.has(req.params.sessionId)) {
      sessionsStore.delete(req.params.sessionId);
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Session not found' });
    }
  });

  app.post('/api/extract-claims', async (req, res) => {
    const { session_id, resume } = req.body ?? {};
    if (!resume) {
      return res.status(400).json({ error: 'resume is required.' });
    }

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Extract 4 to 6 atomic, independently testable claims from the candidate's resume below. Preserve exact meaning without inventing achievements. Prefer concrete actions, technologies, ownership, and measurable outcomes.\n\nResume:\n${resume}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              claims: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    statement: { type: Type.STRING },
                    category: { type: Type.STRING },
                    interview_risk: {
                      type: Type.STRING,
                      description: 'Must be one of High, Medium, or Low',
                    },
                    importance: { type: Type.INTEGER, description: '1 to 5' },
                    probe_suggestion: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'statement',
                    'category',
                    'interview_risk',
                    'importance',
                    'probe_suggestion',
                  ],
                },
              },
            },
            required: ['claims'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"claims":[]}').trim());
      const claims = Array.isArray(parsed.claims) ? parsed.claims : [];
      const session = sessionsStore.get(session_id);
      if (session) session.claims = claims;

      res.json({ session_id, claims });
    } catch (err) {
      console.error('Error extracting claims:', err);
      res.status(502).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/analyze-job-fit', async (req, res) => {
    const { session_id, job_description, claims } = req.body ?? {};
    if (!job_description) {
      return res.status(400).json({ error: 'job_description is required.' });
    }

    try {
      const ai = getGeminiClient();
      const claimsText = Array.isArray(claims)
        ? claims.map((c: { statement?: string }) => `- ${c.statement}`).join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Analyze how well the candidate's resume claims match the target job description. Identify realistic skill gaps and assign a readiness score from 0 to 100.\n\nJob Description:\n${job_description}\n\nCandidate Claims:\n${claimsText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              readiness_score_percentage: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              skill_gaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skill: { type: Type.STRING },
                    gap_type: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['skill', 'gap_type', 'explanation'],
                },
              },
            },
            required: ['readiness_score_percentage', 'summary', 'skill_gaps'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const session = sessionsStore.get(session_id);
      if (session) session.job_fit = parsed;
      res.json(parsed);
    } catch (err) {
      console.error('Error analyzing job fit:', err);
      res.status(502).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/generate-questions', async (req, res) => {
    const { session_id, job_description, resume } = req.body ?? {};
    if (!job_description || !resume) {
      return res.status(400).json({ error: 'job_description and resume are required.' });
    }

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `You are an expert technical hiring manager. Analyze the candidate's resume against the target job description and generate exactly 5 tailored interview questions:
- Exactly 3 behavioral questions (type: "behavioral")
- Exactly 2 technical questions (type: "technical"), including at least one coding/algorithmic challenge suitable for a live Java editor.

Job Description:
${job_description}

Candidate Resume:
${resume}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              interview_plan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.INTEGER },
                    question: { type: Type.STRING },
                    type: { type: Type.STRING, description: 'behavioral or technical' },
                    focus_area: { type: Type.STRING },
                  },
                  required: ['id', 'question', 'type', 'focus_area'],
                },
              },
            },
            required: ['interview_plan'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"interview_plan":[]}').trim());
      const session = sessionsStore.get(session_id);
      if (session && Array.isArray(parsed.interview_plan)) {
        session.interview_plan = parsed.interview_plan;
      }
      res.json(parsed);
    } catch (err) {
      console.error('Error generating questions:', err);
      res.status(502).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/code/submit', async (req, res) => {
    const { session_id, code, question } = req.body ?? {};
    if (!code) {
      return res.status(400).json({ error: 'Code submission cannot be empty.' });
    }

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `You are a Java code runner and technical interviewer assistant. Carefully trace and check the submitted Java code for syntax errors, logic bugs, time/space complexity, and correctness against the question.

Question: ${question || 'General Java coding exercise'}

Submitted Java Code:
\`\`\`java
${code}
\`\`\`

Return stdout (simulated output + concise technical review of complexity & edge cases), stderr (any syntax/compile/runtime issues found, or empty string if valid), and exit_code (0 if syntactically valid and sound, 1 if syntax/compile error).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              stdout: { type: Type.STRING },
              stderr: { type: Type.STRING },
              exit_code: { type: Type.INTEGER },
            },
            required: ['stdout', 'stderr', 'exit_code'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const session = sessionsStore.get(session_id);
      if (session) {
        session.code_submissions.push({
          question: String(question || 'Coding question'),
          code: String(code),
          result: parsed.exit_code === 0 ? parsed.stdout : parsed.stderr,
        });
      }
      res.json(parsed);
    } catch (err) {
      console.error('Error evaluating code:', err);
      res.status(502).json({ error: formatGeminiError(err) });
    }
  });

  // --- WEBSOCKET HANDLER ---

  wss.on('connection', (ws: WebSocket, req) => {
    const url = req.url;
    if (!url) return ws.close();

    const match = url.match(/^\/ws\/interview\/([^/?]+)/);
    if (!match) return ws.close(4000, 'Invalid path');

    const sessionId = match[1];
    const session = sessionsStore.get(sessionId);

    if (!session) {
      ws.send(JSON.stringify({ type: 'error', content: 'Interview session not found. Please start a new session.' }));
      return ws.close(4004);
    }

    ws.send(
      JSON.stringify({
        type: 'interview_plan',
        content: '',
        metadata: { questions: session.interview_plan || [] },
      })
    );

    if (session.history.length === 0) {
      const firstQ = session.interview_plan[0]?.question;
      const greeting = firstQ
        ? `Welcome to your mock interview! I'm Alex, your interviewer today. Let's start with our first question: ${firstQ}`
        : "Welcome to your mock interview! I'm Alex, your interviewer today. Let's begin — tell me about yourself and why you're interested in this role.";
      session.history.push({ role: 'assistant', content: greeting });
      ws.send(JSON.stringify({ type: 'chat', content: greeting }));
    } else {
      for (const item of session.history) {
        if (item.role === 'assistant') {
          ws.send(JSON.stringify({ type: 'chat', content: item.content }));
        }
      }
    }

    ws.on('message', async (data) => {
      try {
        const msg = JSON.parse(data.toString());

        if (msg.type === 'end_interview') {
          try {
            const evaluation = await evaluateSession(session);
            ws.send(
              JSON.stringify({
                type: 'interview_complete',
                content: 'Interview ended. Generating your scorecard...',
                metadata: { overall_score: evaluation.overall_score },
              })
            );
          } catch (err) {
            console.error('WS end_interview evaluation error:', err);
            ws.send(
              JSON.stringify({
                type: 'error',
                content: formatGeminiError(err),
              })
            );
          }
          return;
        }

        if (msg.type === 'chat' && msg.content) {
          session.history.push({ role: 'user', content: String(msg.content) });
          ws.send(JSON.stringify({ type: 'typing', content: '' }));

          try {
            const ai = getGeminiClient();
            const planText = session.interview_plan
              .map((q, idx) => `${idx + 1}. [${q.type}] ${q.question} (Focus: ${q.focus_area})`)
              .join('\n');

            const historyText = session.history
              .map((h) => `${h.role === 'assistant' ? 'Alex' : 'Candidate'}: ${h.content}`)
              .join('\n');

            const response = await ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: `Interview Plan:\n${planText || 'Standard technical & behavioral interview'}\n\nConversation so far:\n${historyText}\n\nRespond as Alex to the candidate's latest answer.`,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                systemInstruction:
                  'You are Alex, a sharp, encouraging senior technical interviewer conducting a realistic mock interview. Acknowledge the candidate\'s answer briefly, probe once if a claim lacks depth or STAR specifics, and smoothly move through the interview plan one question at a time. Keep responses concise (2-4 sentences). When all planned questions are covered and you are ready to wrap up, include the exact token "[INTERVIEW COMPLETE]" at the end of your closing message.',
              },
            });

            const rawReply = response.text?.trim();
            if (!rawReply) {
              throw new Error('Empty response received from Gemini.');
            }

            const isComplete = rawReply.includes('[INTERVIEW COMPLETE]');
            const displayReply = rawReply.replace('[INTERVIEW COMPLETE]', '').trim();
            session.history.push({ role: 'assistant', content: displayReply });

            ws.send(JSON.stringify({ type: 'chat', content: displayReply }));

            if (isComplete) {
              const evaluation = await evaluateSession(session);
              ws.send(
                JSON.stringify({
                  type: 'interview_complete',
                  content: 'The interview is complete. Generating your scorecard...',
                  metadata: { overall_score: evaluation.overall_score },
                })
              );
            }
          } catch (err) {
            console.error('WS chat Gemini error:', err);
            ws.send(
              JSON.stringify({
                type: 'error',
                content: formatGeminiError(err),
              })
            );
          }
        }
      } catch (e) {
        console.error('WS parse error:', e);
        ws.send(JSON.stringify({ type: 'error', content: 'Invalid message payload.' }));
      }
    });
  });

  // Express 5 catch-all middleware forwarding to Next.js
  app.use((req, res) => {
    return handle(req, res);
  });

  httpServer.on('upgrade', (request, socket, head) => {
    if (request.url?.startsWith('/ws/interview/')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
});
