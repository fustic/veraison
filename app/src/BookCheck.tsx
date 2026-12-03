// "Checked against my book" and "Report a problem" for any entry or practice question.
// Both live on the entry's status row, so they sync; Study › Book check lists them.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { setBookIssue, setCheckedAgainstBook } from '../../core/src/userdb/progress.ts';
import { Kicker, LinkText, PrimaryButton } from './components';
import { useData } from './data/DataProvider';
import { Pill } from './tasting/parts';
import { Text, TextInput } from './Text';
import { colors } from './theme';

export function BookCheck({ id, compact, checkLabel = 'Checked against my book', extra }: { id: string; compact?: boolean; checkLabel?: string; extra?: ReactNode }) {
  const { db, deps, statuses, refreshStatuses } = useData();
  const status = statuses.get(id);
  const issue = status?.bookIssue ?? null;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');

  const save = async (value: string | null) => {
    await setBookIssue(db, id, value, deps);
    await refreshStatuses();
    setEditing(false);
  };
  const toggleChecked = async () => {
    await setCheckedAgainstBook(db, id, !status?.checkedAgainstBook, deps);
    await refreshStatuses();
  };
  const startEdit = () => {
    setText(issue ?? '');
    setEditing(true);
  };

  return (
    <View style={{ gap: 8 }}>
      {compact ? (
        !editing && !issue ? <LinkText label="Report a problem with this question" onPress={startEdit} size={13} /> : null
      ) : (
        <View style={styles.wrap}>
          <Pill small label={status?.checkedAgainstBook ? `✓ ${checkLabel}` : checkLabel} on={!!status?.checkedAgainstBook} onPress={() => void toggleChecked()} />
          {!issue && !editing ? <Pill small label="Report a problem" on={false} onPress={startEdit} /> : null}
          {extra}
        </View>
      )}
      {issue && !editing ? (
        <View style={styles.issue}>
          <Kicker color={colors.wine}>REPORTED</Kicker>
          <Text style={styles.body}>{issue}</Text>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <LinkText label="Edit" onPress={startEdit} size={13} />
            <LinkText label="Fixed: remove" onPress={() => void save(null)} size={13} />
          </View>
        </View>
      ) : null}
      {editing ? (
        <View style={{ gap: 8 }}>
          <TextInput
            multiline
            autoFocus
            value={text}
            onChangeText={setText}
            placeholder="What does your book say? e.g. “Book: at least 14% abv, not 15%.”"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <PrimaryButton title="Save" onPress={() => void save(text)} secondary={!text.trim()} />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton title="Cancel" onPress={() => setEditing(false)} secondary />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  issue: { gap: 6, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.rose },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  input: { minHeight: 80, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 10, fontSize: 14, color: colors.ink, textAlignVertical: 'top' },
});
