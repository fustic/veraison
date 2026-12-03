// A practice test: an adaptive quiz, your missed questions, written practice, a map or
// tasting drill, or a timed mock of the theory paper (50 multiple-choice questions, then
// 4 short written answers, 2 hours, no feedback until you hand in; you mark the written
// part against the model answers at the end).
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { makeQuestion, plain, rng, type McQuestion, type Question, type WrittenSpec } from '../../../core/src/quiz.ts';
import { MOCK_MCQ, MOCK_WRITTEN, planQuiz, WRITTEN_MARKS, type QuizMode } from '../../../core/src/quizplan.ts';
import { sourceFor } from '../../../core/src/source.ts';
import { recordAnswer, type Grade } from '../../../core/src/userdb/reviews.ts';
import { aiStatus, markWritten, type AiStatus } from '../ai';
import { BookCheck } from '../BookCheck';
import { Box, H1, H2, Kicker, LinkText, Marked, PrimaryButton } from '../components';
import { useData, type Content } from '../data/DataProvider';
import { refreshReminders } from '../exam';
import { RegionMap } from '../map/RegionMap';
import { contentName, openContent, useQuizData } from '../quizData';
import { Text, TextInput } from '../Text';
import { colors } from '../theme';

const MODES: readonly QuizMode[] = ['adaptive', 'missed', 'written', 'mock', 'map', 'tasting'];
const TITLES: Record<QuizMode, string> = { adaptive: 'Quick quiz', missed: 'Missed questions', written: 'Written practice', mock: 'Mock exam', map: 'Map quiz', tasting: 'Tasting drill' };
const COUNTS: Record<QuizMode, number> = { adaptive: 10, missed: 10, written: 3, mock: MOCK_MCQ, map: 10, tasting: 10 };
const MOCK_MINUTES = 120;
const PASS = 0.55;

interface Answer {
  question: Question;
  grade: Grade;
  chosen?: number;
  /** What you wrote (written questions in the mock, marked after hand-in). */
  text?: string;
  /** Points you got, for marked written answers. */
  got?: number;
}

export default function Quiz() {
  const { mode: raw, count: rawCount } = useLocalSearchParams<{ mode?: string; count?: string }>();
  const mode: QuizMode = MODES.includes(raw as QuizMode) ? (raw as QuizMode) : 'adaptive';
  const count = mode !== 'mock' && Number(rawCount) > 0 ? Math.min(50, Number(rawCount)) : COUNTS[mode];
  const { db, deps, content } = useData();
  const { bank, reviews, studied } = useQuizData();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [done, setDone] = useState(false);
  const [deadline] = useState(() => Date.now() + MOCK_MINUTES * 60_000);
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    if (questions || !reviews) return;
    const seed = Date.now() % 2147483647;
    const random = rng(seed);
    const specs = planQuiz(mode, { bank, reviews, studied, now: deps.clock.now(), count, random });
    setQuestions(specs.map((s) => makeQuestion(s, random)));
  }, [questions, reviews, bank, studied, mode, deps, count]);

  // Mock exam clock; time up hands the paper in.
  useEffect(() => {
    if (mode !== 'mock' || done) return;
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, [mode, done]);
  useEffect(() => {
    if (mode === 'mock' && !done && questions && clock >= deadline) void finish(answers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock]);

  async function finish(all: Answer[]) {
    if (mode === 'mock') {
      // Unanswered questions count as wrong, as in the exam. Written answers are recorded
      // once you have marked them on the results screen.
      const answered = new Set(all.map((a) => a.question.id));
      all = [...all, ...(questions ?? []).filter((q) => !answered.has(q.id)).map((q) => ({ question: q, grade: 'again' as const, text: q.format === 'written' ? '' : undefined }))];
      all.sort((a, b) => (questions ?? []).indexOf(a.question) - (questions ?? []).indexOf(b.question));
      for (const a of all) if (a.question.format === 'mcq') await recordAnswer(db, a.question.id, a.grade, deps);
    }
    setAnswers(all);
    setDone(true);
    void refreshReminders(db, bank).catch(() => {});
  }

  async function answer(a: Answer) {
    if (mode !== 'mock') await recordAnswer(db, a.question.id, a.grade, deps);
    setAnswers((prev) => [...prev, a]);
  }

  function next(all: Answer[]) {
    if (index + 1 >= (questions?.length ?? 0)) void finish(all);
    else setIndex(index + 1);
  }

  const title = TITLES[mode];
  if (!questions) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title }} />
        <Text style={styles.muted}>Preparing questions…</Text>
      </View>
    );
  }
  if (questions.length === 0) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title }} />
        <Text style={styles.muted}>{mode === 'missed' ? 'Nothing to review: you have no missed questions.' : 'No questions available yet.'}</Text>
        <PrimaryButton title="Back" onPress={() => router.back()} secondary />
      </View>
    );
  }
  if (done) {
    return mode === 'mock' ? (
      <MockResults answers={answers} onMarked={(a) => void recordAnswer(db, a.question.id, a.grade, deps)} content={content} />
    ) : (
      <Results mode={mode} answers={answers} content={content} />
    );
  }

  const q = questions[index]!;
  const left = Math.max(0, Math.round((deadline - clock) / 1000));
  const exam = mode === 'mock';
  const part2 = exam && index >= MOCK_MCQ;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title }} />
      <View style={styles.progressRow}>
        <Kicker>
          {exam ? (part2 ? `WRITTEN ${index - MOCK_MCQ + 1} OF ${MOCK_WRITTEN} · ${WRITTEN_MARKS} MARKS` : `QUESTION ${index + 1} OF ${MOCK_MCQ}`) : `QUESTION ${index + 1} OF ${questions.length}`}
        </Kicker>
        {exam ? (
          <Text style={[styles.timer, left < 600 && { color: colors.wine }]}>
            {Math.floor(left / 3600)}:{String(Math.floor((left % 3600) / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
          </Text>
        ) : null}
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${((index + 1) / questions.length) * 100}%` }]} />
      </View>
      {q.format === 'mcq' ? (
        <Mcq
          key={q.id + index}
          q={q}
          exam={exam}
          content={content}
          onAnswer={(chosen) => answer({ question: q, chosen, grade: chosen === q.answer ? 'good' : 'again' })}
          onNext={(a) => {
            // In the mock exam answers are kept here and recorded when the paper is handed in.
            const all = a ? [...answers, a] : answers;
            if (a) setAnswers(all);
            next(all);
          }}
        />
      ) : exam ? (
        <ExamWritten
          key={q.id + index}
          q={q}
          onNext={(text) => {
            const all = [...answers, { question: q, grade: 'again' as const, text }];
            setAnswers(all);
            next(all);
          }}
        />
      ) : (
        <Written
          key={q.id + index}
          q={q}
          onDone={(grade) => {
            const a = { question: q, grade };
            void answer(a).then(() => next([...answers, a]));
          }}
        />
      )}
      {exam ? <LinkText label="Hand in now" onPress={() => void finish(answers)} /> : null}
    </ScrollView>
  );
}

/** The line in your notes that a question's answer comes from, with a link to the page. */
function Source({ q, content }: { q: Question; content: Content }) {
  const src = useMemo(() => sourceFor(q, content), [q, content]);
  const id = src?.id ?? q.about[0];
  return (
    <View style={{ gap: 6 }}>
      {src ? (
        <View style={styles.source}>
          <Kicker>FROM YOUR NOTES · {src.where.toUpperCase()}</Kicker>
          <Text style={styles.body}>
            <Marked text={src.line} />
          </Text>
        </View>
      ) : null}
      {id ? <LinkText label={`Open ${contentName(content, id)} →`} onPress={() => openContent(content, id)} /> : null}
    </View>
  );
}

function Mcq({ q, exam, content, onAnswer, onNext }: { q: McQuestion; exam: boolean; content: Content; onAnswer: (chosen: number) => Promise<void> | void; onNext: (a?: Answer) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const revealed = chosen !== null && !exam;
  const region = q.picture ? content.regionById.get(q.picture) : undefined;
  const right = chosen === q.answer;
  return (
    <View style={{ gap: 12 }}>
      {region ? <RegionMap region={region} /> : null}
      <Text style={styles.prompt}>{q.prompt}</Text>
      {q.options.map((o, i) => {
        const isRight = revealed && i === q.answer;
        const isWrong = revealed && i === chosen && i !== q.answer;
        const picked = exam && i === chosen;
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            disabled={revealed}
            onPress={() => {
              setChosen(i);
              if (!exam) void onAnswer(i);
            }}
            style={({ pressed }) => [styles.option, picked && styles.optionPicked, isRight && styles.optionRight, isWrong && styles.optionWrong, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.letter}>{'ABCD'[i]}</Text>
            <Text style={[styles.optionText, (isRight || picked) && { fontWeight: '600' }]}>{o}</Text>
          </Pressable>
        );
      })}
      {revealed ? (
        <Box gap={10} style={{ backgroundColor: right ? '#EAF2EC' : colors.wineTint, borderColor: 'transparent' }}>
          <Text style={{ fontWeight: '600', color: right ? colors.good : colors.wine }}>{right ? 'Right' : 'Not quite'}</Text>
          <Text style={styles.body}>{plain(q.explanation)}</Text>
          {right ? (
            q.about[0] && !q.picture ? (
              <LinkText label={`Open ${contentName(content, q.about[0])} →`} onPress={() => openContent(content, q.about[0]!)} />
            ) : null
          ) : (
            <Source q={q} content={content} />
          )}
          <BookCheck id={q.id} compact />
        </Box>
      ) : null}
      {exam ? (
        <PrimaryButton title="Next" onPress={() => onNext(chosen === null ? undefined : { question: q, chosen, grade: right ? 'good' : 'again' })} secondary={chosen === null} />
      ) : revealed ? (
        <PrimaryButton title="Next" onPress={() => onNext()} />
      ) : null}
    </View>
  );
}

function WrittenPrompt({ q }: { q: WrittenSpec }) {
  return (
    <>
      <Text style={styles.prompt}>{q.prompt}</Text>
      {q.points.map((p, i) => (
        <Text key={i} style={styles.body}>
          ({'abcdefghij'[i]}) {p.prompt}
        </Text>
      ))}
    </>
  );
}

/** A written question in the mock: write, then move on; marking comes after hand-in. */
function ExamWritten({ q, onNext }: { q: WrittenSpec; onNext: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <View style={{ gap: 12 }}>
      <WrittenPrompt q={q} />
      <TextInput
        multiline
        value={text}
        onChangeText={setText}
        placeholder="For each point: what it does, and what that means for the grapes or the wine."
        placeholderTextColor={colors.muted}
        style={[styles.input, { minHeight: 220 }]}
      />
      <PrimaryButton title="Next" onPress={() => onNext(text)} secondary={!text.trim()} />
    </View>
  );
}

/** Model answer with a Got it / Missed choice per point (or the AI's marks to adjust). */
function MarkPoints({ q, text, onDone, doneLabel }: { q: WrittenSpec; text: string; onDone: (got: number) => void; doneLabel: (got: number) => string }) {
  const [marks, setMarks] = useState<(boolean | null)[]>(() => q.points.map(() => null));
  const [notes, setNotes] = useState<string[]>([]);
  const [ai, setAi] = useState<AiStatus>('unavailable');
  const [marking, setMarking] = useState(false);
  useEffect(() => {
    void aiStatus().then(setAi);
  }, []);
  const allMarked = marks.every((m) => m !== null);
  const got = marks.filter((m) => m).length;

  async function aiMark() {
    setMarking(true);
    const result = await markWritten(q.prompt, q.points, text).catch(() => null);
    setMarking(false);
    if (result) {
      setMarks(result.map((r) => r.covered));
      setNotes(result.map((r) => r.note));
    }
  }

  return (
    <View style={{ gap: 10 }}>
      {ai !== 'unavailable' && text.trim() && !notes.length ? <PrimaryButton title={marking ? 'Marking…' : 'Mark with on-device AI'} onPress={() => void aiMark()} secondary /> : null}
      <Kicker color={colors.wine}>MODEL ANSWER · MARK EACH POINT</Kicker>
      {q.points.map((p, i) => (
        <Box key={i} gap={8}>
          <Text style={styles.body}>
            <Text style={{ fontWeight: '600' }}>{p.prompt}</Text> → {p.answer}
          </Text>
          {notes[i] ? <Text style={styles.muted}>AI: {notes[i]}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[true, false].map((v) => (
              <Pressable
                key={String(v)}
                accessibilityRole="button"
                onPress={() => setMarks((m) => m.map((x, j) => (j === i ? v : x)))}
                style={[styles.markBtn, marks[i] === v && (v ? styles.optionRight : styles.optionWrong)]}
              >
                <Text style={{ fontWeight: '600', color: colors.ink }}>{v ? 'Got it' : 'Missed'}</Text>
              </Pressable>
            ))}
          </View>
        </Box>
      ))}
      <PrimaryButton title={allMarked ? doneLabel(got) : 'Mark every point to continue'} secondary={!allMarked} onPress={() => allMarked && onDone(got)} />
    </View>
  );
}

const gradeFor = (got: number, of: number): Grade => (got === of ? 'good' : got * 2 >= of ? 'hard' : 'again');
const writtenMarks = (got: number, of: number) => Math.round((WRITTEN_MARKS * got) / Math.max(1, of));

function Written({ q, onDone }: { q: WrittenSpec; onDone: (grade: Grade) => void }) {
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <WrittenPrompt q={q} />
      <TextInput
        multiline
        value={text}
        onChangeText={setText}
        placeholder="Write your answer: for each point, what it does and what that means for the wine."
        placeholderTextColor={colors.muted}
        style={styles.input}
        editable={!shown}
      />
      {!shown ? (
        <PrimaryButton title="Show model answer" onPress={() => setShown(true)} />
      ) : (
        <MarkPoints q={q} text={text} doneLabel={(got) => `Next (${got} of ${q.points.length})`} onDone={(got) => onDone(gradeFor(got, q.points.length))} />
      )}
    </View>
  );
}

/** One answer you missed: what you chose, the right answer, and where it is in your notes. */
function Missed({ a, content }: { a: Answer; content: Content }) {
  const q = a.question;
  return (
    <Box gap={8}>
      <Text style={{ fontWeight: '600', color: colors.ink }}>{q.format === 'mcq' && q.picture ? `${q.prompt} (${q.correct})` : q.prompt}</Text>
      {q.format === 'mcq' ? (
        <Text style={styles.body}>
          {a.chosen !== undefined ? `You: ${q.options[a.chosen]}. ` : 'Not answered. '}Answer: {q.correct}. {plain(q.explanation)}
        </Text>
      ) : (
        q.points.map((p, i) => (
          <Text key={i} style={styles.body}>
            {p.prompt} → {p.answer}
          </Text>
        ))
      )}
      <Source q={q} content={content} />
    </Box>
  );
}

function Results({ mode, answers, content }: { mode: QuizMode; answers: Answer[]; content: Content }) {
  const right = answers.filter((a) => a.grade === 'good').length;
  const share = answers.length ? right / answers.length : 0;
  const missed = useMemo(() => answers.filter((a) => a.grade !== 'good'), [answers]);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: TITLES[mode] }} />
      <H1>
        {right} of {answers.length}
      </H1>
      <Text style={styles.body}>
        {Math.round(share * 100)}%.{missed.length ? ' Missed questions come back first in your next quiz.' : ''}
      </Text>
      {missed.length ? <Kicker>TO REVIEW</Kicker> : null}
      {missed.map((a) => (
        <Missed key={a.question.id} a={a} content={content} />
      ))}
      <PrimaryButton title="Done" onPress={() => router.back()} />
    </ScrollView>
  );
}

/** Mock results: part 1 is marked at once; you mark part 2 against the model answers. */
function MockResults({ answers, onMarked, content }: { answers: Answer[]; onMarked: (a: Answer) => void; content: Content }) {
  const mcq = answers.filter((a) => a.question.format === 'mcq');
  const written = answers.filter((a) => a.question.format === 'written');
  const [marked, setMarked] = useState<Answer[]>([]);
  const part1 = mcq.filter((a) => a.grade === 'good').length;
  const p1Share = mcq.length ? part1 / mcq.length : 0;
  const current = written[marked.length];
  const part2 = marked.reduce((n, a) => n + writtenMarks(a.got ?? 0, (a.question as WrittenSpec).points.length), 0);
  const p2Max = written.length * WRITTEN_MARKS;
  const p2Share = p2Max ? part2 / p2Max : 0;
  const allMarked = marked.length === written.length;
  const passed = p1Share >= PASS && (p2Max === 0 || p2Share >= PASS);
  const missed = mcq.filter((a) => a.grade !== 'good');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: TITLES.mock }} />
      <Kicker>PART 1 · MULTIPLE CHOICE</Kicker>
      <H1>
        {part1} of {mcq.length}
      </H1>
      <Text style={styles.body}>
        {Math.round(p1Share * 100)}% — {p1Share >= PASS ? 'above' : 'below'} the 55% needed in this part.
      </Text>

      {written.length ? (
        <>
          <Kicker>PART 2 · SHORT WRITTEN ANSWERS</Kicker>
          {allMarked ? (
            <>
              <H1>
                {part2} of {p2Max} marks
              </H1>
              <Text style={styles.body}>
                {Math.round(p2Share * 100)}% — {p2Share >= PASS ? 'above' : 'below'} the 55% needed in this part.
              </Text>
              <Box gap={6} style={{ backgroundColor: passed ? '#EAF2EC' : colors.wineTint, borderColor: 'transparent' }}>
                <H2 color={passed ? colors.good : colors.wine}>{passed ? 'Pass' : 'Not a pass yet'}</H2>
                <Text style={styles.body}>The theory paper needs 55% in both parts. Written marks here come from the points you ticked, scaled to 25 marks a question.</Text>
              </Box>
            </>
          ) : current ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.muted}>
                Mark question {marked.length + 1} of {written.length}: tick each point your answer covers.
              </Text>
              <WrittenPrompt q={current.question as WrittenSpec} />
              <View style={styles.source}>
                <Kicker>YOUR ANSWER</Kicker>
                <Text style={styles.body}>{current.text?.trim() || 'Not answered.'}</Text>
              </View>
              {!current.text?.trim() ? (
                <View style={{ gap: 10 }}>
                  <Kicker color={colors.wine}>MODEL ANSWER</Kicker>
                  {(current.question as WrittenSpec).points.map((p, i) => (
                    <Text key={i} style={styles.body}>
                      <Text style={{ fontWeight: '600' }}>{p.prompt}</Text> → {p.answer}
                    </Text>
                  ))}
                  <PrimaryButton
                    title={`0 of ${WRITTEN_MARKS} marks · next`}
                    onPress={() => {
                      const a = { ...current, got: 0, grade: 'again' as const };
                      onMarked(a);
                      setMarked((m) => [...m, a]);
                    }}
                  />
                </View>
              ) : (
                <MarkPoints
                  key={current.question.id}
                  q={current.question as WrittenSpec}
                  text={current.text ?? ''}
                  doneLabel={(got) => `${writtenMarks(got, (current.question as WrittenSpec).points.length)} of ${WRITTEN_MARKS} marks · next`}
                  onDone={(got) => {
                    const a = { ...current, got, grade: gradeFor(got, (current.question as WrittenSpec).points.length) };
                    onMarked(a);
                    setMarked((m) => [...m, a]);
                  }}
                />
              )}
            </View>
          ) : null}
        </>
      ) : null}

      {missed.length ? <Kicker>MULTIPLE CHOICE TO REVIEW</Kicker> : null}
      {missed.map((a) => (
        <Missed key={a.question.id} a={a} content={content} />
      ))}
      <PrimaryButton title="Done" onPress={() => router.back()} secondary={!allMarked} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.paper },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  body: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  prompt: { fontSize: 19, fontWeight: '600', color: colors.ink, lineHeight: 26 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timer: { fontSize: 15, fontWeight: '600', color: colors.ink },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.wine },
  option: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, minHeight: 52 },
  optionPicked: { borderColor: colors.wine, backgroundColor: colors.wineTint },
  optionRight: { borderColor: colors.good, backgroundColor: '#EAF2EC' },
  optionWrong: { borderColor: colors.wine, backgroundColor: colors.wineTint },
  letter: { width: 18, fontWeight: '600', color: colors.muted },
  optionText: { flex: 1, fontSize: 15, color: colors.ink, lineHeight: 20 },
  input: { minHeight: 140, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, fontSize: 15, color: colors.ink, textAlignVertical: 'top' },
  markBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  source: { gap: 6, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
});
