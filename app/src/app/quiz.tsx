// A practice test: an adaptive quiz, your missed questions, written practice or a timed
// mock exam (50 multiple-choice questions, 60 minutes, no feedback until the end).
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { makeQuestion, plain, rng, type McQuestion, type Question, type WrittenSpec } from '../../../core/src/quiz.ts';
import { planQuiz, type QuizMode } from '../../../core/src/quizplan.ts';
import { recordAnswer, type Grade } from '../../../core/src/userdb/reviews.ts';
import { aiStatus, markWritten, type AiStatus } from '../ai';
import { Box, H1, Kicker, LinkText, PrimaryButton } from '../components';
import { useData } from '../data/DataProvider';
import { contentName, openContent, useQuizData } from '../quizData';
import { Text, TextInput } from '../Text';
import { colors } from '../theme';

const TITLES: Record<QuizMode, string> = { adaptive: 'Quick quiz', missed: 'Missed questions', written: 'Written practice', mock: 'Mock exam' };
const COUNTS: Record<QuizMode, number> = { adaptive: 10, missed: 10, written: 3, mock: 50 };
const MOCK_MINUTES = 60;
const PASS = 0.55;

interface Answer {
  question: Question;
  grade: Grade;
  chosen?: number;
}

export default function Quiz() {
  const { mode: raw } = useLocalSearchParams<{ mode?: string }>();
  const mode: QuizMode = raw === 'missed' || raw === 'written' || raw === 'mock' ? raw : 'adaptive';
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
    const specs = planQuiz(mode, { bank, reviews, studied, now: deps.clock.now(), count: COUNTS[mode], random });
    setQuestions(specs.map((s) => makeQuestion(s, random)));
  }, [questions, reviews, bank, studied, mode, deps]);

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
      // Unanswered questions count as wrong, as in the exam.
      const answered = new Set(all.map((a) => a.question.id));
      all = [...all, ...(questions ?? []).filter((q) => !answered.has(q.id)).map((q) => ({ question: q, grade: 'again' as const }))];
      for (const a of all) await recordAnswer(db, a.question.id, a.grade, deps);
    }
    setAnswers(all);
    setDone(true);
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
  if (done) return <Results mode={mode} answers={answers} onOpen={(id) => openContent(content, id)} name={(id) => contentName(content, id)} />;

  const q = questions[index]!;
  const left = Math.max(0, Math.round((deadline - clock) / 1000));
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title }} />
      <View style={styles.progressRow}>
        <Kicker>
          QUESTION {index + 1} OF {questions.length}
        </Kicker>
        {mode === 'mock' ? (
          <Text style={[styles.timer, left < 300 && { color: colors.wine }]}>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </Text>
        ) : null}
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${((index + 1) / questions.length) * 100}%` }]} />
      </View>
      {q.format === 'mcq' ? (
        <Mcq key={q.id + index} q={q} exam={mode === 'mock'} onAnswer={(chosen) => answer({ question: q, chosen, grade: chosen === q.answer ? 'good' : 'again' })} onNext={(a) => {
          // In the mock exam answers are kept here and recorded when the paper is handed in.
          const all = a ? [...answers, a] : answers;
          if (a) setAnswers(all);
          next(all);
        }} onOpen={(id) => openContent(content, id)} name={(id) => contentName(content, id)} />
      ) : (
        <Written key={q.id + index} q={q} onDone={(grade) => {
          const a = { question: q, grade };
          void answer(a).then(() => next([...answers, a]));
        }} />
      )}
      {mode === 'mock' ? (
        <LinkText label="Hand in now" onPress={() => void finish(answers)} />
      ) : null}
    </ScrollView>
  );
}

function Mcq({ q, exam, onAnswer, onNext, onOpen, name }: { q: McQuestion; exam: boolean; onAnswer: (chosen: number) => Promise<void> | void; onNext: (a?: Answer) => void; onOpen: (id: string) => void; name: (id: string) => string }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const revealed = chosen !== null && !exam;
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.prompt}>{q.prompt}</Text>
      {q.options.map((o, i) => {
        const right = revealed && i === q.answer;
        const wrong = revealed && i === chosen && i !== q.answer;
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
            style={({ pressed }) => [styles.option, picked && styles.optionPicked, right && styles.optionRight, wrong && styles.optionWrong, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.letter}>{'ABCD'[i]}</Text>
            <Text style={[styles.optionText, (right || picked) && { fontWeight: '600' }]}>{o}</Text>
          </Pressable>
        );
      })}
      {revealed ? (
        <Box gap={8} style={{ backgroundColor: chosen === q.answer ? '#EAF2EC' : colors.wineTint, borderColor: 'transparent' }}>
          <Text style={{ fontWeight: '600', color: chosen === q.answer ? colors.good : colors.wine }}>{chosen === q.answer ? 'Right' : 'Not quite'}</Text>
          <Text style={styles.body}>{plain(q.explanation)}</Text>
          {q.about[0] ? <LinkText label={`Open ${name(q.about[0])} →`} onPress={() => onOpen(q.about[0]!)} /> : null}
        </Box>
      ) : null}
      {exam ? (
        <PrimaryButton
          title="Next"
          onPress={() => onNext(chosen === null ? undefined : { question: q, chosen, grade: chosen === q.answer ? 'good' : 'again' })}
          secondary={chosen === null}
        />
      ) : revealed ? (
        <PrimaryButton title="Next" onPress={() => onNext()} />
      ) : null}
    </View>
  );
}

function Written({ q, onDone }: { q: WrittenSpec; onDone: (grade: Grade) => void }) {
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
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
    setShown(true);
    if (result) {
      setMarks(result.map((r) => r.covered));
      setNotes(result.map((r) => r.note));
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.prompt}>{q.prompt}</Text>
      {q.points.map((p, i) => (
        <Text key={i} style={styles.body}>
          ({'abcd'[i]}) {p.prompt}
        </Text>
      ))}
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
        <View style={{ gap: 8 }}>
          {ai !== 'unavailable' && text.trim() ? <PrimaryButton title={marking ? 'Marking…' : 'Mark with on-device AI'} onPress={() => void aiMark()} /> : null}
          <PrimaryButton title="Show model answer" onPress={() => setShown(true)} secondary={ai !== 'unavailable' && !!text.trim()} />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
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
          <PrimaryButton
            title={allMarked ? `Next (${got} of ${q.points.length})` : 'Mark every point to continue'}
            secondary={!allMarked}
            onPress={() => {
              if (!allMarked) return;
              onDone(got === q.points.length ? 'good' : got * 2 >= q.points.length ? 'hard' : 'again');
            }}
          />
        </View>
      )}
    </View>
  );
}

function Results({ mode, answers, onOpen, name }: { mode: QuizMode; answers: Answer[]; onOpen: (id: string) => void; name: (id: string) => string }) {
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
        {Math.round(share * 100)}%
        {mode === 'mock' ? (share >= PASS ? ' — above the 55% pass mark.' : ' — below the 55% pass mark.') : '.'}
        {missed.length ? ' Missed questions come back first in your next quick quiz.' : ''}
      </Text>
      {missed.length ? <Kicker>TO REVIEW</Kicker> : null}
      {missed.map((a) => (
        <Box key={a.question.id} gap={6}>
          <Text style={{ fontWeight: '600', color: colors.ink }}>{a.question.prompt}</Text>
          {a.question.format === 'mcq' ? (
            <Text style={styles.body}>
              {a.chosen !== undefined ? `You: ${a.question.options[a.chosen]}. ` : 'Not answered. '}Answer: {a.question.correct}. {plain(a.question.explanation)}
            </Text>
          ) : (
            a.question.points.map((p, i) => (
              <Text key={i} style={styles.body}>
                {p.prompt} → {p.answer}
              </Text>
            ))
          )}
          {a.question.about[0] ? <LinkText label={`Open ${name(a.question.about[0])} →`} onPress={() => onOpen(a.question.about[0]!)} /> : null}
        </Box>
      ))}
      <PrimaryButton title="Done" onPress={() => router.back()} />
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
});
