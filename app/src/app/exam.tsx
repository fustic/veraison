// Exam planning: the exam date, the daily goal it gives, readiness by chapter and country,
// and the daily reminder on the phone.
import { Stack, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { dailyPlan, readiness, validDate } from '../../../core/src/readiness.ts';
import { Box, H1, H2, Kicker, PrimaryButton } from '../components';
import { useData } from '../data/DataProvider';
import { DEFAULT_REMINDER, refreshReminders, todayStart, useExamSettings, type ExamSettings } from '../exam';
import { useQuizData } from '../quizData';
import { enableReminders, remindersSupported } from '../reminders';
import { Pill } from '../tasting/parts';
import { Text, TextInput } from '../Text';
import { colors } from '../theme';

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export default function Exam() {
  const { db, deps } = useData();
  const { bank, reviews } = useQuizData();
  const { settings, save } = useExamSettings();
  const [date, setDate] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (settings) setDate(settings.examDate ?? '');
  }, [settings]);

  const r = useMemo(() => (reviews ? readiness(bank, reviews, deps.clock.now(), todayStart()) : null), [bank, reviews, deps]);
  const plan = r && settings ? dailyPlan(r, settings.examDate, new Date()) : null;

  if (!settings || !r || !plan) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: 'Exam' }} />
      </View>
    );
  }

  const update = async (next: ExamSettings) => {
    await save(next);
    await refreshReminders(db, bank).catch(() => {});
  };
  const saveDate = async () => {
    const d = date.trim();
    if (d && !validDate(d)) return setMessage('Use the form 2027-03-15.');
    setMessage(null);
    await update({ ...settings, examDate: d || null });
  };
  const toggleReminder = async () => {
    if (!settings.reminderOn && !(await enableReminders())) {
      return setMessage('Notifications are off for Veraison. Turn them on in iPhone Settings › Notifications › Veraison.');
    }
    setMessage(null);
    await update({ ...settings, reminderOn: !settings.reminderOn });
  };
  const shift = (by: number) => update({ ...settings, reminderAt: (settings.reminderAt + by + 24 * 60) % (24 * 60) });

  const days = plan.daysLeft;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Exam' }} />
      <View style={{ gap: 4, paddingHorizontal: 4 }}>
        <Kicker>{days === null ? 'NO DATE SET' : days < 0 ? 'EXAM DATE PASSED' : days === 0 ? 'EXAM TODAY' : `${days} DAY${days === 1 ? '' : 'S'} TO GO`}</Kicker>
        <H1>{Math.round(r.share * 100)}% ready</H1>
        <Text style={styles.muted}>
          {r.solid} of {r.total} theory questions answered right and not yet due again; {r.answered - r.solid} to review; {r.unseen} not tried yet.
        </Text>
      </View>

      <Box gap={10}>
        <H2>Exam date</H2>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput value={date} onChangeText={setDate} placeholder="2027-03-15" placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="none" autoCorrect={false} />
          <View style={{ width: 96 }}>
            <PrimaryButton title="Save" onPress={() => void saveDate()} secondary={date.trim() === (settings.examDate ?? '')} />
          </View>
        </View>
        <Text style={styles.muted}>
          {settings.examDate
            ? `Daily goal: everything due, plus ${plan.newPerDay} new question${plan.newPerDay === 1 ? '' : 's'} a day, so you have tried every question by the day before the exam.`
            : 'With a date, the app works out how many new questions a day cover the whole bank in time.'}
        </Text>
        {settings.examDate ? (
          plan.today ? (
            <PrimaryButton title={`Today’s practice (${Math.min(plan.today, 50)} questions)`} onPress={() => router.push({ pathname: '/quiz', params: { mode: 'adaptive', count: String(Math.min(plan.today, 50)) } })} />
          ) : (
            <Text style={styles.muted}>Today’s goal is done.</Text>
          )
        ) : null}
      </Box>

      <Box gap={10}>
        <H2>Daily reminder</H2>
        {remindersSupported ? (
          <>
            <View style={styles.wrap}>
              <Pill small label={settings.reminderOn ? '✓ Remind me every day' : 'Remind me every day'} on={settings.reminderOn} onPress={() => void toggleReminder()} />
            </View>
            {settings.reminderOn ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pill small label="−30 min" on={false} onPress={() => void shift(-30)} />
                <Text style={styles.time}>{hhmm(settings.reminderAt)}</Text>
                <Pill small label="+30 min" on={false} onPress={() => void shift(30)} />
                {settings.reminderAt !== DEFAULT_REMINDER ? <Pill small label="Reset" on={false} onPress={() => void update({ ...settings, reminderAt: DEFAULT_REMINDER })} /> : null}
              </View>
            ) : null}
            <Text style={styles.muted}>A notification with how many questions are due that day. Skipped on days with nothing to do.</Text>
          </>
        ) : (
          <Text style={styles.muted}>Reminders work in the iPhone app; a web page cannot send them.</Text>
        )}
        {message ? <Text style={[styles.muted, { color: colors.wine }]}>{message}</Text> : null}
      </Box>

      <View style={{ gap: 8 }}>
        <View style={{ paddingHorizontal: 4 }}>
          <Kicker>READINESS · WEAKEST FIRST</Kicker>
        </View>
        {r.areas.map((a) => (
          <View key={a.area} style={styles.area}>
            <View style={styles.rowBetween}>
              <Text style={styles.areaName}>{a.area}</Text>
              <Text style={styles.areaPct}>{Math.round(a.share * 100)}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(a.answered / a.total) * 100}%`, backgroundColor: colors.wineTint }]} />
              <View style={[styles.fill, { width: `${a.share * 100}%`, backgroundColor: colors.wine }]} />
            </View>
            <Text style={styles.small}>
              {a.solid} solid · {a.answered - a.solid} to review · {a.total - a.answered} not tried · {a.total} questions
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  small: { fontSize: 12, color: colors.muted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  input: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
  time: { fontSize: 18, fontWeight: '600', color: colors.ink, minWidth: 60, textAlign: 'center' },
  area: { gap: 6, padding: 12, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  areaName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  areaPct: { fontSize: 15, fontWeight: '600', color: colors.wine },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
});
