// Where a question's answer comes from in your notes: the one line of a topic, region or
// grape page that states it, so a wrong answer can show the fact in context instead of
// only a link. Matching is by shared words, which is enough because every answer is
// taken from (or written to agree with) the content it links to.

import type { CauseCard, ContentBundle } from './content.ts';
import { plain, type QuestionSpec } from './quiz.ts';

export interface SourceLine {
  /** Content id of the page the line is on. */
  id: string;
  /** Page name, plus the section heading for topics. */
  where: string;
  line: string;
}

const STOP = new Set(
  'the and for with that this from into than then are was were has have its their they them what which when where most more less very also only such each other over under both been will would can can’t does about after before because while there these those your you just some much many make made makes'.split(
    ' ',
  ),
);

const fold = (s: string) =>
  plain(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const words = (s: string) => new Set(fold(s).split(/[^a-z0-9%]+/).filter((w) => (w.length >= 3 || /\d/.test(w)) && !STOP.has(w)));

const cause = (c: CauseCard) => `${c.factor} → ${c.effect}${c.result ? ` → ${c.result}` : ''}`;

/** Every line a content page shows, with where it is. */
export function linesOf(content: ContentBundle, id: string): SourceLine[] {
  const name = (gid: string) => content.grapes.find((g) => g.id === gid)?.name ?? gid;
  const topic = content.topics.find((t) => t.id === id);
  if (topic) {
    return topic.sections.flatMap((s) => [
      ...s.points.map((line) => ({ id, where: `${topic.title} · ${s.heading}`, line })),
      ...(s.causes ?? []).map((c) => ({ id, where: `${topic.title} · ${s.heading}`, line: cause(c) })),
    ]);
  }
  const region = content.regions.find((r) => r.id === id);
  if (region) {
    const out: SourceLine[] = region.why.map((c) => ({ id, where: region.name, line: cause(c) }));
    if (region.principalGrapes.length) {
      out.push({
        id,
        where: region.name,
        line: `Principal grapes: ${region.principalGrapes.map(name).join(', ')}${region.otherGrapes.length ? `; also ${region.otherGrapes.map(name).join(', ')}` : ''}`,
      });
    }
    if (region.labelTerms.length) out.push({ id, where: region.name, line: `On the label: ${region.labelTerms.join(', ')}` });
    if (region.soils) out.push({ id, where: region.name, line: `Soils: ${region.soils}` });
    return out;
  }
  const grape = content.grapes.find((g) => g.id === id);
  if (grape) {
    const regionName = (rid: string) => content.regions.find((r) => r.id === rid)?.name ?? rid;
    return [
      ...grape.traits.map((line) => ({ id, where: grape.name, line })),
      ...grape.why.map((c) => ({ id, where: grape.name, line: cause(c) })),
      ...grape.regions.map((r) => ({ id, where: grape.name, line: `${regionName(r.regionId)}: ${r.style}` })),
      ...(grape.synonyms?.length ? [{ id, where: grape.name, line: `Also called ${grape.synonyms.join(', ')}` }] : []),
    ];
  }
  return [];
}

/**
 * The line that best supports a question's answer, from the pages it is about. Null when
 * nothing shares enough words (then the explanation and the link have to do).
 */
export function sourceFor(spec: QuestionSpec, content: ContentBundle): SourceLine | null {
  const target = spec.format === 'mcq' ? `${spec.correct} ${spec.explanation}` : spec.points.map((p) => `${p.prompt} ${p.answer}`).join(' ');
  const want = words(target);
  // The answer itself counts double: the line should state it, not just share the topic.
  const key = spec.format === 'mcq' ? words(spec.correct) : new Set<string>();
  let best: { s: SourceLine; score: number } | null = null;
  for (const id of spec.about) {
    for (const s of linesOf(content, id)) {
      let score = 0;
      for (const w of words(s.line)) {
        if (want.has(w)) score += 1;
        if (key.has(w)) score += 1;
      }
      if (!best || score > best.score) best = { s, score };
    }
  }
  return best && best.score >= 3 ? best.s : null;
}
