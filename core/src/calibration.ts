// Tasting calibration across all revealed notes: how often your note pointed to the right
// wine, which structural calls you tend to misjudge and in which direction, and which
// signature aromas you keep missing. Built from the same profile comparison the note page
// shows for one wine.

import type { WineProfile } from './content.ts';
import { STRUCTURE_FIELDS, type StructureField, type TastingNote } from './sat.ts';
import { scoreProfile, tastingBias } from './scorer.ts';

type Note = Pick<TastingNote, 'wineType' | 'appearance' | 'nose' | 'palate' | 'revealedProfileId'>;

export interface FieldCalibration {
  field: StructureField;
  /** Revealed notes where you rated this field and the profile has a range for it. */
  rated: number;
  /** Of those, inside the typical range. */
  inRange: number;
  /** Notes rated above / below the range. */
  high: number;
  low: number;
  /** Average signed miss in steps when out of range (positive: too high). */
  meanSteps: number;
}

export interface Calibration {
  revealed: number;
  /** Notes whose first suggestion was the revealed wine. */
  firstGuess: number;
  /** Notes with the revealed wine among the three suggestions. */
  topThree: number;
  /** Notes that had suggestions at all (the denominator for the two above). */
  guessed: number;
  /** Worst-calibrated first. */
  fields: FieldCalibration[];
  /** Signature aromas of the revealed wine that you did not pick, most often first. */
  missedAromas: { id: string; count: number }[];
  foundAromas: { id: string; count: number }[];
}

export function calibrate(
  notes: readonly (Note & { guesses: readonly { rank: number; profileId: string }[] })[],
  profilesById: ReadonlyMap<string, WineProfile>,
): Calibration {
  const revealed = notes.filter((n) => n.revealedProfileId && profilesById.has(n.revealedProfileId));
  let firstGuess = 0;
  let topThree = 0;
  let guessed = 0;
  const missed = new Map<string, number>();
  const found = new Map<string, number>();
  const fields = new Map<StructureField, FieldCalibration>(STRUCTURE_FIELDS.map((f) => [f, { field: f, rated: 0, inRange: 0, high: 0, low: 0, meanSteps: 0 }]));

  for (const n of revealed) {
    const profile = profilesById.get(n.revealedProfileId!)!;
    if (n.guesses.length) {
      guessed++;
      const ranked = [...n.guesses].sort((a, b) => a.rank - b.rank);
      if (ranked[0]?.profileId === profile.id) firstGuess++;
      if (ranked.slice(0, 3).some((g) => g.profileId === profile.id)) topThree++;
    }
    const m = scoreProfile(n, profile);
    if (!m) continue;
    for (const f of m.inRange) {
      const c = fields.get(f)!;
      c.rated++;
      c.inRange++;
    }
    for (const x of m.conflicts) {
      const c = fields.get(x.field)!;
      c.rated++;
      if (x.steps > 0) c.high++;
      else c.low++;
    }
    for (const a of m.missedSignatureAromas) missed.set(a, (missed.get(a) ?? 0) + 1);
    for (const a of m.sharedAromas) found.set(a, (found.get(a) ?? 0) + 1);
  }

  for (const b of tastingBias(revealed, profilesById)) fields.get(b.field)!.meanSteps = b.meanSteps;
  const top = (m: Map<string, number>) =>
    [...m.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
      .slice(0, 8);

  return {
    revealed: revealed.length,
    firstGuess,
    topThree,
    guessed,
    fields: [...fields.values()].filter((f) => f.rated > 0).sort((a, b) => a.inRange / a.rated - b.inRange / b.rated || b.rated - a.rated),
    missedAromas: top(missed),
    foundAromas: top(found),
  };
}
