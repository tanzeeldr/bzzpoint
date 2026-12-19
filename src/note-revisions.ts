import type { Note, NoteRevision } from "./research-data"

function revisionContent(note: Note) {
  return { title: note.title, text: note.text, tags: note.tags }
}

export function saveNoteRevision(note: Note, createdAt = new Date().toISOString(), revisionId = crypto.randomUUID()): Note {
  const content = revisionContent(note)
  const revisions = note.revisions ?? []
  const latest = revisions[revisions.length - 1]
  if (latest && latest.title === content.title && latest.text === content.text && latest.tags === content.tags) return note
  const revision: NoteRevision = { id: revisionId, createdAt, ...content }
  return { ...note, revisions: [...revisions, revision] }
}

export function restoreNoteRevision(note: Note, revision: NoteRevision, createdAt = new Date().toISOString(), revisionId = crypto.randomUUID()): Note {
  if (!note.revisions?.some(item => item.id === revision.id)) {
    throw new Error("The selected revision does not belong to this note.")
  }
  return saveNoteRevision({ ...note, title: revision.title, text: revision.text, tags: revision.tags }, createdAt, revisionId)
}
