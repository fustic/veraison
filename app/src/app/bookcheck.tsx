// Book check: how much of the draft content you have checked against the course book,
// the problems you reported (from a page or a quiz question), and what to check next.
// The report list can be shared or copied so the fixes can be made in content/.
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Box, H1, H2, Kicker, LinkText, PrimaryButton } from '../components';
import { useData } from '../data/DataProvider';
import { contentName, openContent, questionBank } from '../quizData';
import { Pill } from '../tasting/parts';
import { Text } from '../Text';
import { colors } from '../theme';

type Kind = 'topics' | 'grapes' | 'regions';
const KIND_LABEL: Record<Kind, string> = { topics: 'Topics', grapes: 'Grapes', regions: 'Regions' };
const PAGE = 15;

export default function BookCheckScreen() {
  const { content, statuses } = useData();
  const bank = questionBank(content);
  const [kind, setKind] = useState<Kind>('topics');
  const [shown, setShown] = useState(PAGE);
  const [note, setNote] = useState<string | null>(null);

  const drafts = useMemo(
    () => ({
      topics: content.topics.filter((t) => !t.verified).map((t) => ({ id: t.id, name: t.title })),
      grapes: content.grapes.filter((g) => !g.verified).map((g) => ({ id: g.id, name: g.name })),
      regions: content.regions.filter((r) => !r.verified).map((r) => ({ id: r.id, name: r.name })),
    }),
    [content],
  );
  const questionPrompt = useMemo(() => new Map(bank.map((s) => [s.id, s.prompt])), [bank]);
  const nameOf = (id: string) => (id.startsWith('q:') ? `Question: ${questionPrompt.get(id) ?? id.slice(2)}` : contentName(content, id));

  const reports = [...statuses.values()].filter((s) => s.bookIssue).sort((a, b) => nameOf(a.contentId).localeCompare(nameOf(b.contentId)));
  const checked = (k: Kind) => drafts[k].filter((d) => statuses.get(d.id)?.checkedAgainstBook).length;
  const allDrafts = drafts.topics.length + drafts.grapes.length + drafts.regions.length;
  const allChecked = checked('topics') + checked('grapes') + checked('regions');
  const todo = drafts[kind].filter((d) => !statuses.get(d.id)?.checkedAgainstBook && !statuses.get(d.id)?.bookIssue);

  const exportText = () =>
    [`Veraison book check: ${reports.length} problem${reports.length === 1 ? '' : 's'} reported`, '', ...reports.map((s) => `• ${nameOf(s.contentId)}\n  id: ${s.contentId.replace(/^q:/, '')}\n  ${s.bookIssue}`)].join('\n');
  const share = async () => {
    const message = exportText();
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) await nav.share({ text: message });
        else {
          await nav?.clipboard?.writeText(message);
          setNote('Copied to the clipboard.');
        }
      } else {
        await Share.share({ message });
      }
    } catch {
      setNote('Could not share; try again.');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Book check' }} />
      <View style={{ gap: 4, paddingHorizontal: 4 }}>
        <Kicker>DRAFT ENTRIES CHECKED</Kicker>
        <H1>
          {allChecked} of {allDrafts}
        </H1>
        <Text style={styles.muted}>
          Open an entry next to your book. If it matches, tap “Checked against my book”; if not, tap “Report a problem” and say what the book says. Wrong quiz questions can be reported from the answer too.
        </Text>
      </View>

      <Box gap={10}>
        <View style={styles.rowBetween}>
          <H2>Reported problems</H2>
          <Text style={styles.count}>{reports.length}</Text>
        </View>
        {reports.length === 0 ? <Text style={styles.muted}>None yet.</Text> : null}
        {reports.map((s) => (
          <Pressable
            key={s.contentId}
            accessibilityRole={s.contentId.startsWith('q:') ? 'text' : 'link'}
            disabled={s.contentId.startsWith('q:')}
            onPress={() => openContent(content, s.contentId)}
            style={({ pressed }) => [styles.report, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.reportName}>{nameOf(s.contentId)}</Text>
            <Text style={styles.body}>{s.bookIssue}</Text>
          </Pressable>
        ))}
        {reports.length ? <PrimaryButton title={Platform.OS === 'web' ? 'Share or copy the list' : 'Share the list'} onPress={() => void share()} /> : null}
        {note ? <Text style={styles.muted}>{note}</Text> : null}
      </Box>

      <View style={{ gap: 8 }}>
        <View style={{ paddingHorizontal: 4 }}>
          <Kicker>NEXT TO CHECK</Kicker>
        </View>
        <View style={styles.wrap}>
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
            <Pill
              key={k}
              small
              label={`${KIND_LABEL[k]} ${checked(k)}/${drafts[k].length}`}
              on={kind === k}
              onPress={() => {
                setKind(k);
                setShown(PAGE);
              }}
            />
          ))}
        </View>
        {todo.length === 0 ? <Text style={[styles.muted, { paddingHorizontal: 4 }]}>All {KIND_LABEL[kind].toLowerCase()} are checked or reported.</Text> : null}
        {todo.slice(0, shown).map((d) => (
          <Pressable key={d.id} accessibilityRole="link" onPress={() => openContent(content, d.id)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
            <Text style={styles.rowTitle}>{d.name}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
        {todo.length > shown ? <LinkText label={`Show more (${todo.length - shown} left)`} onPress={() => setShown(shown + PAGE * 2)} /> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 15, fontWeight: '600', color: colors.wine },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  report: { gap: 4, padding: 12, borderRadius: 12, backgroundColor: colors.wineTint },
  reportName: { fontSize: 14, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  rowTitle: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  chevron: { fontSize: 22, color: colors.muted },
});
