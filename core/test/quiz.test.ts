import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as content from '../../content/index.ts';
import type { ContentBundle } from '../src/content.ts';
import { buildQuestionBank, makeQuestion, rng, usable, type McSpec } from '../src/quiz.ts';
import { MOCK_MCQ, MOCK_WRITTEN, missedSpecs, planQuiz, weakAreas } from '../src/quizplan.ts';
import { dailyPlan, dueAt, readiness, validDate } from '../src/readiness.ts';
import { sourceFor } from '../src/source.ts';
import { migrate } from '../src/userdb/migrations.ts';
import { getReviews, recordAnswer, schedule } from '../src/userdb/reviews.ts';
import { bindAccount, pendingChanges } from '../src/userdb/sync.ts';
import { openNodeDb, testDeps } from './nodeDb.ts';

const bundle: ContentBundle = { version: 'test', aromas: content.aromas, grapes: content.grapes, regions: content.regions, profiles: content.profiles, topics: content.topics, questions: content.questions };
const bank = buildQuestionBank(bundle).filter(usable);
const mcq = bank.filter((s): s is McSpec => s.format === 'mcq');
// Map questions need outlines; in the tests every region with children or a parent counts.
const outlined = new Map(bundle.regions.filter((r) => r.level !== 'country').map((r) => [r.id, null] as const));
const fullBank = buildQuestionBank(bundle, { outlined }).filter(usable);

test('the bank covers every kind of question, with unique ids', () => {
  assert.ok(bank.length > 1000, `only ${bank.length} questions`);
  for (const kind of ['principal-grape', 'grape-region', 'parent-region', 'synonym', 'grape-traits', 'label-term', 'cause', 'written']) {
    assert.ok(bank.some((s) => s.kind === kind), `no ${kind} questions`);
  }
  assert.equal(new Set(bank.map((s) => s.id)).size, bank.length);
});

test('a wrong answer is never also right', () => {
  for (const s of mcq) assert.ok(!s.pool.includes(s.correct), `${s.id}: the right answer is among the wrong ones`);
  const regions = new Map(bundle.regions.map((r) => [r.id, r]));
  const grapeName = new Map(bundle.grapes.map((g) => [g.name, g.id]));
  for (const s of mcq.filter((x) => x.kind === 'principal-grape')) {
    const r = regions.get(s.about[0]!)!;
    for (const name of s.pool) {
      const id = grapeName.get(name)!;
      assert.ok(!r.principalGrapes.includes(id) && !r.otherGrapes.includes(id), `${s.id}: ${name} is grown in ${r.name}`);
    }
  }
  const yarra = mcq.find((s) => s.id === 'q:parent-region:region:au-yarra-valley');
  if (yarra) assert.ok(!yarra.pool.includes('South Eastern Australia'), 'overlapping zones are not wrong answers');
});

test('a question has four different options and points at the right one', () => {
  const random = rng(42);
  for (const s of mcq.slice(0, 300)) {
    const q = makeQuestion(s, random);
    if (q.format !== 'mcq') continue;
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.answer], s.correct);
  }
  const a = makeQuestion(mcq[0]!, rng(1));
  const b = makeQuestion(mcq[0]!, rng(1));
  assert.deepEqual(a, b, 'same seed, same question');
});

test('the schedule: a miss comes back in minutes, a right answer after a day and then longer', () => {
  const now = '2026-12-03T12:00:00.000Z';
  const miss = schedule(undefined, 'again', now);
  assert.equal(miss.state, 'learning');
  assert.equal(Date.parse(miss.due) - Date.parse(now), 10 * 60_000);
  const first = schedule(undefined, 'good', now);
  assert.equal(first.stability, 1);
  const second = schedule({ cardId: 'x', updatedAt: now, ...first }, 'good', now);
  assert.ok(second.stability > 2);
});

test('answers are stored, sync, and drive the next quiz', async () => {
  const db = openNodeDb();
  await migrate(db);
  await bindAccount(db, 'user-1');
  const deps = testDeps();
  const target = mcq.find((s) => s.kind === 'principal-grape')!;
  const right = mcq.find((s) => s.kind === 'synonym')!;
  const before = await pendingChanges(db);
  await recordAnswer(db, target.id, 'again', deps);
  await recordAnswer(db, right.id, 'good', deps);
  assert.equal(await pendingChanges(db), before + 2, 'answers queue for sync');

  const reviews = await getReviews(db);
  assert.equal(reviews.get(target.id)?.lapses, 1);
  assert.deepEqual(missedSpecs(bank, reviews).map((s) => s.id), [target.id]);
  assert.equal(weakAreas(bank, reviews)[0]?.area, target.area);

  const input = { bank, reviews, studied: new Map(), now: deps.clock.now(), count: 10, random: rng(3) };
  const quiz = planQuiz('adaptive', input);
  assert.equal(quiz.length, 10);
  assert.equal(quiz[0]?.id, target.id, 'the missed question comes first');
  assert.ok(!quiz.some((s) => s.id === right.id), 'a right answer is not asked again before it is due');
  assert.equal(new Set(quiz.map((s) => s.about[0])).size, 10, 'one question per subject');
  assert.deepEqual(planQuiz('missed', input).map((s) => s.id), [target.id]);
});

test('studied content is asked about before content not yet opened', () => {
  const topic = bundle.topics[0]!.id;
  const studied = new Map([[topic, 'studied' as const]]);
  const quiz = planQuiz('adaptive', { bank, reviews: new Map(), studied, now: '2026-12-03T12:00:00.000Z', count: 10, random: rng(5) });
  assert.ok(quiz.some((s) => s.about.includes(topic)));
});

test('a mock exam is the theory paper: 50 multiple-choice, then 4 written, no skill drills', () => {
  const quiz = planQuiz('mock', { bank: fullBank, reviews: new Map(), studied: new Map(), now: '2026-12-03T12:00:00.000Z', count: MOCK_MCQ, random: rng(9) });
  assert.equal(quiz.length, MOCK_MCQ + MOCK_WRITTEN);
  assert.ok(quiz.slice(0, MOCK_MCQ).every((s) => s.format === 'mcq'));
  assert.ok(quiz.slice(MOCK_MCQ).every((s) => s.format === 'written' && s.authored));
  assert.ok(new Set(quiz.map((s) => s.kind)).size >= 6);
  assert.ok(!quiz.some((s) => s.kind === 'map' || s.kind === 'sat'));
});

test('map questions: outlined regions only, wrong answers from the same country', () => {
  const maps = fullBank.filter((s): s is McSpec => s.kind === 'map');
  assert.ok(maps.length > 100, `only ${maps.length} map questions`);
  const regions = new Map(bundle.regions.map((r) => [r.id, r]));
  const iso = (id: string) => id.split(':')[1]!.split('-')[0];
  for (const s of maps) {
    assert.ok(outlined.has(s.picture!), s.id);
    assert.equal(regions.get(s.picture!)!.name, s.correct);
    for (const n of s.pool) assert.ok(bundle.regions.some((r) => r.name === n && iso(r.id) === iso(s.picture!)), `${s.id}: ${n} is in another country`);
  }
  assert.ok(planQuiz('adaptive', { bank: fullBank, reviews: new Map(), studied: new Map(), now: '2026-12-03T12:00:00.000Z', count: 30, random: rng(3) }).every((s) => s.kind !== 'map' && s.kind !== 'sat'));
  assert.ok(planQuiz('map', { bank: fullBank, reviews: new Map(), studied: new Map(), now: '2026-12-03T12:00:00.000Z', count: 10, random: rng(3) }).every((s) => s.kind === 'map'));
});

test('tasting drills: every wrong wine is ruled out by its structure', () => {
  const drills = fullBank.filter((s): s is McSpec => s.kind === 'sat');
  assert.ok(drills.length > 30, `only ${drills.length} drills`);
  const byName = new Map(bundle.profiles.map((p) => [p.name, p]));
  for (const s of drills) {
    const right = byName.get(s.correct)!;
    assert.ok(s.prompt.includes('acidity'), s.id);
    for (const n of s.pool) {
      const p = byName.get(n)!;
      assert.equal(p.wineType, right.wineType, `${s.id}: ${n} is another colour`);
      assert.notEqual(JSON.stringify(p.structure), JSON.stringify(right.structure), `${s.id}: ${n} has the same structure`);
    }
  }
});

test('readiness and the daily goal', () => {
  const now = '2026-12-03T12:00:00.000Z';
  const first = mcq[0]!;
  const second = mcq[1]!;
  const reviews = new Map([
    [first.id, { cardId: first.id, ...schedule(undefined, 'good', now), updatedAt: now }],
    [second.id, { cardId: second.id, ...schedule(undefined, 'again', now), updatedAt: now }],
  ]);
  const r = readiness(fullBank, reviews, now, '2026-12-03T00:00:00.000Z');
  assert.equal(r.newToday, 2);
  assert.equal(r.answered, 2);
  assert.equal(r.solid, 1);
  assert.equal(r.due, 1);
  assert.equal(r.total, fullBank.filter((s) => s.kind !== 'map' && s.kind !== 'sat').length);
  const plan = dailyPlan(r, '2026-12-14', new Date(2026, 11, 3, 9));
  assert.equal(plan.daysLeft, 11);
  assert.equal(plan.newPerDay, Math.ceil((r.unseen + 2) / 10));
  assert.equal(plan.today, 1 + plan.newPerDay - 2);
  assert.equal(dailyPlan(r, null, new Date()).daysLeft, null);
  assert.ok(validDate('2027-02-28') && !validDate('2027-02-30') && !validDate('28.2.2027'));
  assert.equal(dueAt(fullBank, reviews, '2026-12-03T12:11:00.000Z'), 1);
  assert.equal(dueAt(fullBank, reviews, '2026-12-04T12:01:00.000Z'), 2);
});

test('the source line behind an answer', () => {
  const recioto = bank.find((s) => s.id === 'q:question:italy-recioto-stays-sweet')!;
  const src = sourceFor(recioto, bundle);
  assert.ok(src && /Recioto/.test(src.line), JSON.stringify(src));
  const withSource = bank.filter((s) => s.kind === 'authored' && sourceFor(s, bundle)).length;
  assert.ok(withSource / bank.filter((s) => s.kind === 'authored').length > 0.9);
});

test('hand-written questions join the bank with their wrong answers', () => {
  const authored = bank.filter((s) => s.id.startsWith('q:question:'));
  assert.equal(authored.length, (bundle.questions ?? []).length);
  for (const s of authored) {
    if (s.format !== 'mcq') continue;
    const q = makeQuestion(s, rng(2));
    assert.ok(q.format === 'mcq' && q.options.includes(s.correct));
  }
});
