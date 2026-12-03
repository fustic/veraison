// Web version of ai.ts: Chrome's built-in model through the Prompt API (desktop Chrome
// on capable machines; other browsers report "unavailable"). The model sees only the
// question, our model answer and what you wrote, and returns one mark per point.
import type { AiStatus, MarkPoint, PointMark } from './ai';

export type { AiStatus, MarkPoint, PointMark };

interface Session {
  prompt(input: string, options?: { responseConstraint?: object }): Promise<string>;
  destroy(): void;
}
interface LanguageModelApi {
  availability(options?: object): Promise<string>;
  create(options?: object): Promise<Session>;
}

const OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

const api = (): LanguageModelApi | undefined => (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;

export async function aiStatus(): Promise<AiStatus> {
  const lm = api();
  if (!lm) return 'unavailable';
  try {
    const a = await lm.availability(OPTIONS);
    return a === 'available' ? 'available' : a === 'downloadable' || a === 'downloading' ? 'downloadable' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

const SCHEMA = {
  type: 'object',
  properties: {
    points: {
      type: 'array',
      items: { type: 'object', properties: { covered: { type: 'boolean' }, note: { type: 'string' } }, required: ['covered', 'note'] },
    },
  },
  required: ['points'],
};

/** Must be called from a tap: the first use downloads the model. */
export async function markWritten(question: string, points: readonly MarkPoint[], answer: string): Promise<PointMark[] | null> {
  const lm = api();
  if (!lm || !answer.trim()) return null;
  const session = await lm.create({
    ...OPTIONS,
    initialPrompts: [
      {
        role: 'system',
        content:
          'You mark WSET Level 3 short written answers. Judge only against the reference answer you are given; do not use outside knowledge and do not add facts. ' +
          'A point is covered when the student states the same cause and effect in any words. For each point write a note of at most 15 words saying what was right or missing.',
      },
    ],
  });
  try {
    const reference = points.map((p, i) => `${i + 1}. ${p.prompt}: ${p.answer}`).join('\n');
    const raw = await session.prompt(
      `Question: ${question}\n\nReference answer (${points.length} points):\n${reference}\n\nStudent answer:\n${answer}\n\nReturn exactly ${points.length} marks, in order.`,
      { responseConstraint: SCHEMA },
    );
    const parsed = JSON.parse(raw) as { points?: PointMark[] };
    return parsed.points && parsed.points.length === points.length ? parsed.points : null;
  } catch {
    return null;
  } finally {
    session.destroy();
  }
}
