// Tasting calibration: across every revealed note, how often your note pointed to the
// right wine, how each structural call compares with the typical range, and which
// signature aromas you keep missing.
import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { calibrate, type Calibration } from '../../../core/src/calibration.ts';
import { FIELD_LABELS } from '../../../core/src/sat.ts';
import { getGuesses, getTastingNote, listTastingNotes } from '../../../core/src/userdb/notes.ts';
import { AromaTiles, Box, H1, H2, Kicker, PrimaryButton } from '../components';
import { useData } from '../data/DataProvider';
import { Text } from '../Text';
import { colors } from '../theme';

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function CalibrationScreen() {
  const { db, content, dataVersion } = useData();
  const [cal, setCal] = useState<Calibration | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void (async () => {
        const list = (await listTastingNotes(db, { limit: 1000 })).filter((n) => n.revealedProfileId);
        const notes = [];
        for (const s of list) {
          const n = await getTastingNote(db, s.id);
          if (n) notes.push({ ...n, guesses: await getGuesses(db, s.id) });
        }
        if (live) setCal(calibrate(notes, content.profileById));
      })();
      return () => {
        live = false;
      };
    }, [db, content, dataVersion]),
  );

  if (!cal) return <View style={styles.screen} />;
  const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '—');
  const aromas = (xs: { id: string }[]) => xs.flatMap((a) => content.aromaById.get(a.id) ?? []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Calibration' }} />
      <View style={{ gap: 4, paddingHorizontal: 4 }}>
        <Kicker>{cal.revealed} REVEALED WINE{cal.revealed === 1 ? '' : 'S'}</Kicker>
        <H1>Your tasting calibration</H1>
        <Text style={styles.muted}>Each revealed note compared with the typical range of the wine it turned out to be.</Text>
      </View>

      {cal.revealed === 0 ? (
        <Box gap={10}>
          <Text style={styles.body}>No revealed notes yet. Taste blind, write the note, then reveal the wine: this page fills in from there.</Text>
          <PrimaryButton title="New tasting note" onPress={() => router.push('/note/new')} />
        </Box>
      ) : (
        <>
          <Box gap={10}>
            <H2>Did your note point to the wine?</H2>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{pct(cal.firstGuess, cal.guessed)}</Text>
                <Text style={styles.small}>first suggestion right</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{pct(cal.topThree, cal.guessed)}</Text>
                <Text style={styles.small}>in the top three</Text>
              </View>
            </View>
            <Text style={styles.muted}>
              {cal.guessed} of {cal.revealed} revealed notes had suggestions (only wines with a study profile can be suggested).
            </Text>
          </Box>

          <Box gap={10}>
            <H2>Structure, worst first</H2>
            {cal.fields.map((f) => {
              const off = f.rated - f.inRange;
              const dir = f.high > f.low ? 'too high' : f.low > f.high ? 'too low' : 'both ways';
              return (
                <View key={f.field} style={{ gap: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.field}>{capital(FIELD_LABELS[f.field])}</Text>
                    <Text style={[styles.field, { color: off ? colors.wine : colors.good }]}>{pct(f.inRange, f.rated)} in range</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${(f.inRange / f.rated) * 100}%` }]} />
                  </View>
                  <Text style={styles.small}>
                    {off
                      ? `Off in ${off} of ${f.rated}: mostly ${dir}${f.meanSteps ? `, by ${Math.abs(f.meanSteps).toFixed(1)} step${Math.abs(f.meanSteps) >= 1.05 ? 's' : ''} on average` : ''}.`
                      : `Within the typical range in all ${f.rated}.`}
                  </Text>
                </View>
              );
            })}
          </Box>

          {cal.missedAromas.length ? (
            <Box gap={10}>
              <H2>Signature aromas you missed most</H2>
              <AromaTiles aromas={aromas(cal.missedAromas)} size={40} mode="missed" />
            </Box>
          ) : null}
          {cal.foundAromas.length ? (
            <Box gap={10}>
              <H2>Signature aromas you found</H2>
              <AromaTiles aromas={aromas(cal.foundAromas)} size={40} />
            </Box>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 16 },
  body: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  field: { fontSize: 14, fontWeight: '600', color: colors.ink },
  stat: { flex: 1, gap: 2, padding: 12, borderRadius: 12, backgroundColor: colors.paper },
  statValue: { fontSize: 24, fontWeight: '700', color: colors.wine },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.wineTint, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.good },
});
