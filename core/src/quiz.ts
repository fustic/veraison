// Practice questions built from the knowledge base, so every answer is one the content
// states. Multiple-choice questions follow the exam's shape (one right answer, three
// plausible wrong ones); written questions follow the short-answer paper, where marks
// come from explaining cause and effect.
//
// The bank holds question *specs*: the right answer plus a pool of wrong answers that the
// content rules out. A quiz turns a spec into a question by drawing distractors, so the
// same fact comes back with different neighbours. Spec ids are stable (they name the fact
// being tested), which is what the answer history in review_card keys on.

import type { CauseCard, ContentBundle, Grape, Region, WineProfile } from './content.ts';
import { FIELD_LABELS, label, STRUCTURE_FIELDS, type StructureField } from './sat.ts';
import { scoreProfile } from './scorer.ts';

export type QuestionKind =
  | 'authored'
  | 'principal-grape'
  | 'grape-region'
  | 'parent-region'
  | 'synonym'
  | 'grape-traits'
  | 'label-term'
  | 'cause'
  | 'written'
  /** Which region is outlined on the map? */
  | 'map'
  /** A tasting description (SAT terms): which wine is it? */
  | 'sat';

/** Kinds that drill a skill rather than theory: their own quizzes, not the mock exam. */
export const SKILL_KINDS: ReadonlySet<QuestionKind> = new Set(['map', 'sat']);

export interface McSpec {
  id: string;
  kind: Exclude<QuestionKind, 'written'>;
  format: 'mcq';
  prompt: string;
  correct: string;
  /** Wrong answers, most plausible first. */
  pool: string[];
  /** How many of `pool` are the plausible ones (neighbours); the rest are any wrong answer. */
  near: number;
  explanation: string;
  /** Content the question is about: the first is the main subject (used for links). */
  about: string[];
  /** Where it belongs for "weak areas": a country, "Grapes" or a topic chapter. */
  area: string;
  /** Written by hand (content/questions/) rather than generated. */
  authored?: boolean;
  /** A region id to draw above the question (map questions). */
  picture?: string;
}

export interface WrittenPoint {
  /** What to explain, e.g. "Cool climate". */
  prompt: string;
  /** The model answer: effect → result. */
  answer: string;
}

export interface WrittenSpec {
  id: string;
  kind: 'written';
  format: 'written';
  prompt: string;
  points: WrittenPoint[];
  about: string[];
  area: string;
  authored?: boolean;
}

export type QuestionSpec = McSpec | WrittenSpec;

export interface McQuestion extends McSpec {
  options: string[];
  answer: number;
}

export type Question = McQuestion | WrittenSpec;

/** Seeded random numbers (mulberry32), so a quiz can be replayed in tests. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Short stable hash for ids built from text (FNV-1a). */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** Content text marks key words with **…**; questions show plain text. */
export function plain(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '$1');
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const causeAnswer = (c: CauseCard) => plain(c.result ? `${c.effect} → ${c.result}` : c.effect);

const uniq = <T>(xs: Iterable<T>) => [...new Set(xs)];

export interface BankOptions {
  /**
   * Regions with a real outline on the map (not a placeholder or rough shape), with the
   * outline's bounding box [west, south, east, north] when known: only these get map
   * questions, and a region whose box mostly overlaps the answer's is never a wrong answer
   * (it would sit inside the outline, or the outline inside it).
   */
  outlined?: ReadonlyMap<string, readonly [number, number, number, number] | null>;
}

type Box = readonly [number, number, number, number];
/** Shared area of two boxes as a share of the smaller one, 0–1. */
function overlapShare(a: Box, b: Box): number {
  const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
  const h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const area = (x: Box) => Math.max(1e-9, (x[2] - x[0]) * (x[3] - x[1]));
  return (w * h) / Math.min(area(a), area(b));
}

export function buildQuestionBank(content: ContentBundle, opts: BankOptions = {}): QuestionSpec[] {
  const regions = new Map(content.regions.map((r) => [r.id, r]));
  const grapes = new Map(content.grapes.map((g) => [g.id, g]));
  const children = new Map<string, Region[]>();
  for (const r of content.regions) if (r.parentId) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);

  const ancestors = (r: Region): Region[] => {
    const out: Region[] = [];
    for (let p = r.parentId ? regions.get(r.parentId) : undefined; p; p = p.parentId ? regions.get(p.parentId) : undefined) out.push(p);
    return out;
  };
  const descendants = (r: Region): Region[] => (children.get(r.id) ?? []).flatMap((c) => [c, ...descendants(c)]);
  const country = (r: Region): Region => {
    const up = ancestors(r);
    return up.length ? up[up.length - 1]! : r;
  };
  const family = (r: Region) => [r, ...ancestors(r), ...descendants(r)];
  // Grapes a question about r must not offer as wrong: those of r, the regions inside it and
  // the regions it sits in, but not the whole country's list (that would leave only foreign
  // grapes as wrong answers, which are too easy).
  const ownGrapes = (r: Region) => new Set([r, ...ancestors(r).filter((a) => a.level !== 'country'), ...descendants(r)].flatMap((x) => [...grown(x)]));
  const grown = (r: Region) => new Set([...r.principalGrapes, ...r.otherGrapes]);
  const familyGrapes = (r: Region) => new Set(family(r).flatMap((x) => [...grown(x)]));
  const name = (id: string) => grapes.get(id)?.name ?? regions.get(id)?.name ?? id;

  const specs: QuestionSpec[] = [];

  // Hand-written questions first. Ids get the q: prefix the answer history uses.
  const topicById = new Map(content.topics.map((t) => [t.id, t]));
  const areaOf = (id: string | undefined): string => {
    if (!id) return 'Theory';
    const t = topicById.get(id);
    if (t) return t.chapter;
    const r = regions.get(id);
    if (r) return country(r).name;
    return 'Grapes';
  };
  for (const q of content.questions ?? []) {
    const base = { id: `q:${q.id}`, about: q.about, area: areaOf(q.about[0]), authored: true };
    if (q.format === 'mcq') {
      specs.push({ ...base, kind: 'authored', format: 'mcq', prompt: q.prompt, correct: q.answer, pool: q.wrong, near: q.wrong.length, explanation: q.explanation });
    } else {
      specs.push({ ...base, kind: 'written', format: 'written', prompt: q.prompt, points: q.points });
    }
  }

  const subRegions = content.regions.filter((r) => r.level !== 'country');

  // A. What is (one of) the principal grape(s) of a region?
  for (const r of subRegions) {
    const principal = r.principalGrapes.filter((g) => grapes.has(g));
    if (principal.length === 0 || principal.length > 3) continue;
    const ruledOut = ownGrapes(r);
    const home = country(r);
    for (const gid of principal.slice(0, 2)) {
      const g = grapes.get(gid)!;
      const sameColour = content.grapes.filter((x) => x.colour === g.colour && !ruledOut.has(x.id));
      const local = new Set(subRegions.filter((x) => country(x) === home).flatMap((x) => x.principalGrapes));
      const near = sameColour.filter((x) => local.has(x.id));
      const pool = [...near, ...sameColour.filter((x) => !local.has(x.id))].map((x) => x.name);
      specs.push({
        id: `q:principal-grape:${r.id}:${gid}`,
        kind: 'principal-grape',
        format: 'mcq',
        prompt: principal.length === 1 ? `What is the principal grape of ${r.name}?` : `Which of these is a principal grape of ${r.name}?`,
        correct: g.name,
        pool: uniq(pool),
        near: near.length,
        explanation: `${r.name}: ${principal.map(name).join(', ')}${r.otherGrapes.length ? `; also ${r.otherGrapes.slice(0, 4).map(name).join(', ')}` : ''}.`,
        about: [r.id, gid],
        area: home.name,
      });
    }
  }

  // B. Which region is known for a grape?
  for (const g of content.grapes) {
    const homes = subRegions.filter((r) => r.principalGrapes[0] === g.id).slice(0, 3);
    for (const r of homes) {
      const pool = subRegions
        .filter((x) => x.level === r.level && x.name !== r.name && !familyGrapes(x).has(g.id))
        .filter((x) => grapes.get(x.principalGrapes[0] ?? '')?.colour === g.colour)
        .map((x) => x.name);
      specs.push({
        id: `q:grape-region:${g.id}:${r.id}`,
        kind: 'grape-region',
        format: 'mcq',
        prompt: `Which of these is best known for ${g.name}?`,
        correct: r.name,
        pool: uniq(pool),
        near: 0,
        explanation: `${r.name} (${country(r).name}) is led by ${g.name}.${g.regions.find((x) => x.regionId === r.id) ? ` ${plain(g.regions.find((x) => x.regionId === r.id)!.style)}` : ''}`,
        about: [r.id, g.id],
        area: country(r).name,
      });
    }
  }

  // C. Which wider region does an appellation sit in?
  for (const r of subRegions) {
    const p = r.parentId ? regions.get(r.parentId) : undefined;
    if (!p || p.level === 'country' || r.level === 'region') continue;
    if (fold(r.name).includes(fold(p.name)) || fold(p.name).includes(fold(r.name))) continue;
    const up = new Set(ancestors(r).map((x) => x.id));
    // Only regions that contain others: overlapping zones (South Eastern Australia, Pays d’Oc)
    // have no children and would be wrong answers that are in fact true.
    const pool = subRegions
      .filter((x) => x.level === p.level && country(x) === country(r) && !up.has(x.id) && x.id !== p.id && children.has(x.id))
      .map((x) => x.name);
    if (pool.length < 3) continue;
    specs.push({
      id: `q:parent-region:${r.id}`,
      kind: 'parent-region',
      format: 'mcq',
      prompt: `${r.name} lies within which wider region?`,
      correct: p.name,
      pool: uniq(pool),
      near: 0,
      explanation: `${[r, ...ancestors(r)].map((x) => x.name).join(' › ')}.`,
      about: [r.id, p.id],
      area: country(r).name,
    });
  }

  // D. Synonyms.
  for (const g of content.grapes) {
    for (const syn of g.synonyms ?? []) {
      if (fold(syn) === fold(g.name)) continue;
      const clash = (x: Grape) => [x.name, ...(x.synonyms ?? [])].some((n) => fold(n) === fold(syn));
      const pool = content.grapes.filter((x) => x.id !== g.id && x.colour === g.colour && !clash(x)).map((x) => x.name);
      specs.push({
        id: `q:synonym:${g.id}:${hash(fold(syn))}`,
        kind: 'synonym',
        format: 'mcq',
        prompt: `${syn} is another name for which grape?`,
        correct: g.name,
        pool,
        near: 0,
        explanation: `${g.name} is also called ${(g.synonyms ?? []).join(', ')}.`,
        about: [g.id],
        area: 'Grapes',
      });
    }
  }

  // E. Which grape fits these traits? Only traits no other grape lists.
  const traitCount = new Map<string, number>();
  for (const g of content.grapes) for (const t of uniq(g.traits.map(fold))) traitCount.set(t, (traitCount.get(t) ?? 0) + 1);
  for (const g of content.grapes) {
    const own = g.traits.filter((t) => traitCount.get(fold(t)) === 1).slice(0, 3);
    if (own.length < 2) continue;
    const pool = content.grapes.filter((x) => x.id !== g.id && x.colour === g.colour).map((x) => x.name);
    specs.push({
      id: `q:grape-traits:${g.id}`,
      kind: 'grape-traits',
      format: 'mcq',
      prompt: `Which ${g.colour} grape is this? ${own.map(plain).join('; ')}.`,
      correct: g.name,
      pool,
      near: 0,
      explanation: `${g.name}: ${g.traits.map(plain).join('; ')}.`,
      about: [g.id],
      area: 'Grapes',
    });
  }

  // F. Where would you see a label term?
  const termHomes = new Map<string, Set<string>>();
  for (const r of content.regions) for (const t of r.labelTerms) termHomes.set(fold(t.replace(/\s*\(.*\)\s*$/, '')), new Set([...(termHomes.get(fold(t.replace(/\s*\(.*\)\s*$/, ''))) ?? []), r.id]));
  for (const r of subRegions) {
    for (const raw of r.labelTerms) {
      const term = raw.replace(/\s*\(.*\)\s*$/, '').trim();
      if (term.length < 3 || term.length > 50) continue;
      const words = fold(r.name).split(/[^a-z]+/).filter((w) => w.length >= 4);
      if (words.some((w) => fold(term).includes(w))) continue;
      const homes = termHomes.get(fold(term)) ?? new Set<string>();
      const near = new Set([...homes].flatMap((id) => (regions.get(id) ? family(regions.get(id)!).map((x) => x.id) : [])));
      const pool = subRegions.filter((x) => x.level === r.level && !near.has(x.id) && x.name !== r.name);
      const sameCountry = pool.filter((x) => country(x) === country(r));
      specs.push({
        id: `q:label-term:${r.id}:${hash(fold(term))}`,
        kind: 'label-term',
        format: 'mcq',
        prompt: `Where would you expect to see “${term}” on a label?`,
        correct: r.name,
        pool: uniq([...sameCountry, ...pool].map((x) => x.name)),
        near: uniq(sameCountry.map((x) => x.name)).length,
        explanation: raw === term ? `${term}: a term used in ${r.name}.` : `${raw}: used in ${r.name}.`,
        about: [r.id],
        area: country(r).name,
      });
    }
  }

  // G. Cause and effect, as multiple choice; H. the same chains as written questions.
  const causeGroups: { id: string; title: string; heading?: string; cards: CauseCard[]; about: string[]; area: string }[] = [];
  for (const t of content.topics) {
    t.sections.forEach((s) => {
      if (s.causes?.length) causeGroups.push({ id: t.id, title: t.title, heading: s.heading, cards: s.causes, about: [t.id, ...(s.links ?? [])], area: t.chapter });
    });
  }
  for (const g of content.grapes) if (g.why.length) causeGroups.push({ id: g.id, title: g.name, cards: g.why, about: [g.id], area: 'Grapes' });
  for (const r of subRegions) if (r.why.length) causeGroups.push({ id: r.id, title: r.name, cards: r.why, about: [r.id], area: country(r).name });

  const byEntity = new Map<string, CauseCard[]>();
  for (const grp of causeGroups) byEntity.set(grp.id, [...(byEntity.get(grp.id) ?? []), ...grp.cards]);
  const byArea = new Map<string, CauseCard[]>();
  for (const grp of causeGroups) byArea.set(grp.area, [...(byArea.get(grp.area) ?? []), ...grp.cards]);

  for (const grp of causeGroups) {
    for (const c of grp.cards) {
      const correct = causeAnswer(c);
      const sameFactor = (x: CauseCard) => fold(plain(x.factor)) === fold(plain(c.factor));
      const own = uniq((byEntity.get(grp.id) ?? []).filter((x) => !sameFactor(x)).map(causeAnswer)).filter((x) => x !== correct);
      const pool = uniq([...own, ...(byArea.get(grp.area) ?? []).filter((x) => !sameFactor(x)).map(causeAnswer)]).filter((x) => x !== correct);
      if (pool.length < 3) continue;
      specs.push({
        id: `q:cause:${grp.id}:${hash(fold(plain(c.factor)))}`,
        kind: 'cause',
        format: 'mcq',
        prompt: `${grp.title}${grp.heading ? ` (${grp.heading})` : ''}: what follows from “${plain(c.factor)}”?`,
        correct,
        pool,
        near: own.length,
        explanation: `${plain(c.factor)} → ${correct}.`,
        about: grp.about,
        area: grp.area,
      });
    }
    if (grp.cards.length >= 2) {
      const cards = grp.cards.slice(0, 4);
      specs.push({
        id: `q:written:${grp.id}:${hash(grp.heading ?? '')}`,
        kind: 'written',
        format: 'written',
        prompt: grp.heading
          ? `${grp.title} — ${grp.heading}. Explain how each of these affects the grapes or the wine:`
          : `${grp.title}. Explain how each of these shapes its wines:`,
        points: cards.map((c) => ({ prompt: plain(c.factor), answer: causeAnswer(c) })),
        about: grp.about,
        area: grp.area,
      });
    }
  }

  // I. Which region is outlined? Wrong answers are other outlined regions of the same
  // country and level, its neighbours under the same parent first.
  if (opts.outlined) {
    const outlined = opts.outlined;
    for (const r of subRegions) {
      if (!outlined.has(r.id)) continue;
      const fam = new Set(family(r).map((x) => x.id));
      const box = outlined.get(r.id);
      const apart = (x: Region) => {
        const b = outlined.get(x.id);
        return !box || !b || overlapShare(box, b) < 0.8;
      };
      const others = subRegions.filter((x) => outlined.has(x.id) && !fam.has(x.id) && x.level === r.level && country(x) === country(r) && x.name !== r.name && apart(x));
      if (others.length < 3) continue;
      const siblings = others.filter((x) => x.parentId === r.parentId);
      specs.push({
        id: `q:map:${r.id}`,
        kind: 'map',
        format: 'mcq',
        prompt: 'Which region is outlined on the map?',
        correct: r.name,
        pool: uniq([...siblings, ...others].map((x) => x.name)),
        near: uniq(siblings.map((x) => x.name)).length,
        explanation: `${[r, ...ancestors(r)].map((x) => x.name).join(' › ')}.`,
        about: [r.id],
        area: country(r).name,
        picture: r.id,
      });
    }
  }

  // J. Tasting drills: a profile's typical structure and signature aromas, in SAT words.
  // Wrong answers are wines of the same colour whose typical range rules the description
  // out on at least one field (so an aroma-only difference never makes two answers right).
  const aromaName = new Map(content.aromas.map((a) => [a.id, a.label]));
  for (const p of content.profiles) {
    const note = typicalNote(p);
    const own = scoreProfile(note, p);
    if (!own) continue;
    const rivals = content.profiles
      .filter((x) => x.id !== p.id && x.wineType === p.wineType && x.name !== p.name)
      .map((x) => ({ x, m: scoreProfile(note, x)! }))
      .filter(({ m }) => m && m.conflicts.length > 0 && m.score < own.score)
      .sort((a, b) => b.m.score - a.m.score);
    if (rivals.length < 3) continue;
    const signature = Object.entries(p.aromas)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([id]) => aromaName.get(id) ?? '')
      .filter(Boolean);
    const words = satWords(p);
    specs.push({
      id: `q:sat:${p.id}`,
      kind: 'sat',
      format: 'mcq',
      prompt: `A ${p.wineType === 'rose' ? 'rosé' : p.wineType} wine: ${words}${signature.length ? `; ${signature.join(', ')}` : ''}. Which is the most likely?`,
      correct: p.name,
      pool: rivals.map(({ x }) => x.name),
      near: Math.min(6, rivals.length),
      explanation: `${p.name}: ${words}.${signature.length ? ` Look for ${signature.join(', ')}.` : ''}`,
      about: [p.regionId, ...p.grapeIds],
      area: 'Tasting',
    });
  }
  return specs;
}

// Fields a drill describes, in the order of the SAT palate.
const DRILL_FIELDS: StructureField[] = ['sweetness', 'acidity', 'tannin', 'alcohol', 'body'];

function rangeWords(field: StructureField, [lo, hi]: readonly [number, number]): string {
  const a = label(field, lo) ?? '';
  const b = label(field, hi) ?? '';
  return a === b ? a : `${a} to ${b}`;
}

function satWords(p: WineProfile): string {
  return DRILL_FIELDS.filter((f) => p.structure[f] && (f !== 'tannin' || p.wineType === 'red'))
    .map((f) => (f === 'sweetness' ? rangeWords(f, p.structure[f]!) : `${rangeWords(f, p.structure[f]!)} ${FIELD_LABELS[f]}`))
    .join(', ');
}

/** A note in the middle of a profile's ranges with its signature aromas: what a drill describes. */
function typicalNote(p: WineProfile) {
  const mid = (f: StructureField) => {
    const r = p.structure[f];
    return r ? Math.floor((r[0] + r[1]) / 2) : null;
  };
  const v = Object.fromEntries(STRUCTURE_FIELDS.map((f) => [f, mid(f)])) as Record<StructureField, number | null>;
  const aromaIds = Object.entries(p.aromas)
    .filter(([, w]) => w >= 2)
    .map(([id]) => id);
  return {
    wineType: p.wineType,
    appearance: { clarity: null, intensity: v.appearanceIntensity, colour: null, observations: [] },
    nose: { condition: null, intensity: v.noseIntensity, development: null, aromaIds },
    palate: { sweetness: v.sweetness, acidity: v.acidity, tannin: v.tannin, alcohol: v.alcohol, body: v.body, flavourIntensity: v.flavourIntensity, finish: v.finish, aromaIds: null },
  } as unknown as Parameters<typeof scoreProfile>[0];
}

/** Turns a spec into a question: three wrong answers drawn from the most plausible ones. */
export function makeQuestion(spec: QuestionSpec, random: () => number): Question {
  if (spec.format === 'written') return spec;
  // Neighbours when there are enough of them, otherwise any wrong answer (never the first
  // few of a list in content order, which would make the same easy names come up).
  const candidates = spec.near >= 3 ? spec.pool.slice(0, spec.near) : [...spec.pool];
  const wrong: string[] = [];
  while (wrong.length < 3 && candidates.length) wrong.push(candidates.splice(Math.floor(random() * candidates.length), 1)[0]!);
  const options = shuffle([spec.correct, ...wrong], random);
  return { ...spec, options, answer: options.indexOf(spec.correct) };
}

export function shuffle<T>(xs: readonly T[], random: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Specs a multiple-choice quiz can use: at least three wrong answers available. */
export const usable = (s: QuestionSpec) => s.format === 'written' || s.pool.length >= 3;

