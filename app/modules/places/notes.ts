// Read only the current place's hand-written fields from an offline draft.
// Saving remains a separate, authenticated, version-checked action.
export type LocalNote = { met?: string; recommendation?: string; recommendationEn?: string };
export function readNote(input: unknown, place: { id: number; title: string }): LocalNote | null {
  if (
    !input ||
    typeof input !== "object" ||
    !("format" in input) ||
    input.format !== "cmi-place-notes/1" ||
    !("rows" in input) ||
    !Array.isArray(input.rows)
  )
    return null;
  const rows = input.rows.filter((row) => row?.id === place.id);
  if (rows.length !== 1 || rows[0].title !== place.title) return null;
  const note: LocalNote = {};
  for (const key of ["met", "recommendation", "recommendationEn"] as const) {
    const text = rows[0][key];
    if (text == null || text === "") continue;
    if (
      typeof text !== "string" ||
      text.length > { met: 80, recommendation: 2400, recommendationEn: 3600 }[key]
    )
      return null;
    if (text.trim()) note[key] = text.trim();
  }
  return Object.keys(note).length ? note : null;
}
