// Shared data for the practice tests: the question bank (built once from the content),
// the answer history, and links from a question to the page it is about.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { buildQuestionBank, usable, type QuestionSpec } from '../../core/src/quiz.ts';
import { getReviews, type Review } from '../../core/src/userdb/reviews.ts';
import { useData, type Content } from './data/DataProvider';
import regionsGeoJson from './generated/regions.geojson.json';

type RegionFeature = { properties: { id: string; placeholder?: boolean; approximate?: boolean; bbox?: [number, number, number, number] | null } };

// Map questions only for regions drawn with a real outline: a placeholder circle or a rough
// shape would make "which region is this?" a guess.
const outlined = new Map(
  (regionsGeoJson as unknown as { features: RegionFeature[] }).features
    .filter((f) => !f.properties.placeholder && !f.properties.approximate)
    .map((f) => [f.properties.id, f.properties.bbox ?? null] as const),
);

let cached: { content: Content; bank: QuestionSpec[] } | null = null;

/** The question bank for the current content (built once; it takes a moment). */
export function questionBank(content: Content): QuestionSpec[] {
  if (cached?.content !== content) cached = { content, bank: buildQuestionBank(content, { outlined }).filter(usable) };
  return cached.bank;
}

export function useQuizData() {
  const { db, content, statuses, dataVersion } = useData();
  const bank = useMemo(() => questionBank(content), [content]);
  const [reviews, setReviews] = useState<Map<string, Review> | null>(null);
  const reload = useCallback(() => {
    void getReviews(db).then(setReviews);
    // dataVersion: reload after a sync brings in answers from another device.
  }, [db, dataVersion]);
  useFocusEffect(reload);
  const studied = useMemo(() => new Map([...statuses].map(([id, s]) => [id, s.status])), [statuses]);
  return { bank, reviews, studied, reload };
}

/** Opens the grape, region or topic page for a content id. */
export function openContent(content: Content, id: string) {
  if (content.grapeById.has(id)) router.push({ pathname: '/grape/[id]', params: { id } });
  else if (content.regionById.has(id)) router.push({ pathname: '/region/[id]', params: { id } });
  else if (content.topicById.has(id)) router.push({ pathname: '/topic/[id]', params: { id } });
}

/** Display name of a content id. */
export function contentName(content: Content, id: string): string {
  return content.grapeById.get(id)?.name ?? content.regionById.get(id)?.name ?? content.topicById.get(id)?.title ?? id;
}
