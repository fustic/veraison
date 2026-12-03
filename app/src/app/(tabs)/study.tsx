// Study tab: practice tests (adaptive, from the knowledge base), then the theory topics
// from your notes, grouped by chapter, with study status.
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { missedSpecs, weakAreas } from '../../../../core/src/quizplan.ts';
import { dailyPlan, readiness } from '../../../../core/src/readiness.ts';
import { H1, Kicker } from '../../components';
import { useData } from '../../data/DataProvider';
import { todayStart, useExamSettings } from '../../exam';
import { useQuizData } from '../../quizData';
import { Text } from '../../Text';
import { colors, statusColors } from '../../theme';

const STATUS_LABEL = { seen: 'Seen', studied: 'Studied', mastered: 'Mastered' } as const;

export default function Study() {
  const { content, statuses, deps } = useData();
  const insets = useSafeAreaInsets();
  const { bank, reviews } = useQuizData();
  const { settings } = useExamSettings();
  const ready = reviews ? readiness(bank, reviews, deps.clock.now(), todayStart()) : null;
  const plan = ready && settings ? dailyPlan(ready, settings.examDate, new Date()) : null;
  const goal = plan ? Math.min(plan.today, 50) : 0;
  const reported = [...statuses.values()].filter((s) => s.bookIssue).length;
  const drafts = [...content.topics, ...content.grapes, ...content.regions].filter((x) => !x.verified);
  const checked = drafts.filter((x) => statuses.get(x.id)?.checkedAgainstBook).length;
  const missed = reviews ? missedSpecs(bank, reviews).length : 0;
  const weak = reviews ? weakAreas(bank, reviews).filter((a) => a.answered >= 5 && a.missed > 0).slice(0, 3) : [];
  const answered = reviews ? reviews.size : 0;
  const tests = [
    { mode: 'adaptive', title: 'Quick quiz', sub: '10 questions. Puts what you missed first, then what you have studied.' },
    { mode: 'missed', title: missed ? `Missed questions (${missed})` : 'Missed questions', sub: missed ? 'Go through the ones you got wrong.' : 'None right now.' },
    { mode: 'written', title: 'Written practice', sub: 'Three short-answer questions: explain cause and effect, then mark yourself.' },
    { mode: 'mock', title: 'Mock exam', sub: 'The theory paper: 50 multiple-choice and 4 written answers in 2 hours. 55% needed in each part.' },
    { mode: 'map', title: 'Map quiz', sub: '10 regions: name the one outlined on the map.' },
    { mode: 'tasting', title: 'Tasting drill', sub: '10 descriptions in tasting terms: which wine is it?' },
  ] as const;
  const days = plan?.daysLeft ?? null;
  const chapters = new Map<string, typeof content.topics>();
  for (const t of content.topics ?? []) chapters.set(t.chapter, [...(chapters.get(t.chapter) ?? []), t]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}>
      <View style={{ paddingHorizontal: 4, gap: 4 }}>
        <H1 size={32}>Study</H1>
        <Text style={styles.muted}>Theory from your notes: the key points and the cause chains to learn for written answers.</Text>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/exam')} style={({ pressed }) => [styles.exam, pressed && { opacity: 0.9 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Kicker color={colors.wine}>
            {days === null ? 'EXAM' : days < 0 ? 'EXAM DATE PASSED' : days === 0 ? 'EXAM TODAY' : `EXAM IN ${days} DAY${days === 1 ? '' : 'S'}`}
          </Kicker>
          <Text style={styles.title}>{ready ? `${Math.round(ready.share * 100)}% ready` : ' '}</Text>
          <Text style={styles.muted}>
            {!settings?.examDate
              ? 'Set your exam date for a daily goal and reminders.'
              : plan && plan.today
                ? `Today: ${ready?.due ?? 0} to review${plan.today - (ready?.due ?? 0) > 0 ? ` + ${plan.today - (ready?.due ?? 0)} new` : ''}.`
                : 'Today’s goal is done.'}
          </Text>
          {ready ? (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${ready.share * 100}%` }]} />
            </View>
          ) : null}
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      {settings?.examDate && goal ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/quiz', params: { mode: 'adaptive', count: String(goal) } })}
          style={({ pressed }) => [styles.go, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.goText}>Start today’s practice · {goal} questions</Text>
        </Pressable>
      ) : null}

      <View style={{ gap: 8 }}>
        <View style={{ paddingHorizontal: 4 }}>
          <Kicker>TEST YOURSELF</Kicker>
        </View>
        {tests.map((t) => (
          <Pressable
            key={t.mode}
            accessibilityRole="button"
            disabled={t.mode === 'missed' && !missed}
            onPress={() => router.push({ pathname: '/quiz', params: { mode: t.mode } })}
            style={({ pressed }) => [styles.row, t.mode === 'missed' && !missed && { opacity: 0.55 }, pressed && { opacity: 0.85 }]}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.title}>{t.title}</Text>
              <Text style={styles.muted}>{t.sub}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
        <Text style={[styles.muted, { paddingHorizontal: 4 }]}>
          {answered
            ? weak.length
              ? `Weakest so far: ${weak.map((a) => `${a.area} (${Math.round(a.missRate * 100)}% missed)`).join(', ')}.`
              : `${answered} questions answered.`
            : `${bank.length} questions, all built from the knowledge base.`}
        </Text>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/bookcheck')} style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.title}>Book check</Text>
          <Text style={styles.muted}>
            {checked} of {drafts.length} draft entries checked against your book{reported ? ` · ${reported} problem${reported === 1 ? '' : 's'} reported` : ''}.
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      {chapters.size === 0 ? <Text style={styles.muted}>No topics yet.</Text> : null}

      {[...chapters.entries()].map(([chapter, list]) => (
        <View key={chapter} style={{ gap: 8 }}>
          <View style={{ paddingHorizontal: 4 }}>
            <Kicker>{chapter.toUpperCase()}</Kicker>
          </View>
          {list.map((t) => {
            const s = statuses.get(t.id);
            const chains = t.sections.reduce((n, sec) => n + (sec.causes?.length ?? 0), 0);
            return (
              <Pressable
                key={t.id}
                accessibilityRole="link"
                onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t.id } })}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.title}>{t.title}</Text>
                  <Text style={styles.muted} numberOfLines={2}>
                    {t.summary}
                  </Text>
                  <Text style={styles.meta}>
                    {t.sections.length} sections · {chains} cause chains{t.verified ? '' : ' · draft'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.dot, { backgroundColor: s ? statusColors[s.status] : statusColors.unseen }]} />
                  <Text style={styles.status}>{s ? STATUS_LABEL[s.status] : 'New'}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
  dot: { width: 10, height: 10, borderRadius: 5 },
  status: { fontSize: 11, color: colors.muted },
  chevron: { fontSize: 22, color: colors.muted },
  exam: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.wine },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden', marginTop: 4 },
  fill: { height: 6, backgroundColor: colors.wine },
  go: { alignItems: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: colors.wine },
  goText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
});
