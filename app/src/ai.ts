// On-device AI for marking written answers. The model only compares your answer with
// the model answer from our content; it never supplies facts of its own, and you can
// override every mark.
//
// Native: not wired up yet. Apple's on-device model needs iOS 26+ on an Apple Intelligence
// iPhone and a native module (e.g. expo-ai-kit) in a new build; until then this reports
// "unavailable" and the app falls back to marking yourself. The web version is ai.web.ts.

export type AiStatus = 'available' | 'downloadable' | 'unavailable';

export interface MarkPoint {
  prompt: string;
  answer: string;
}

export interface PointMark {
  covered: boolean;
  note: string;
}

export async function aiStatus(): Promise<AiStatus> {
  return 'unavailable';
}

export async function markWritten(_question: string, _points: readonly MarkPoint[], _answer: string): Promise<PointMark[] | null> {
  return null;
}
