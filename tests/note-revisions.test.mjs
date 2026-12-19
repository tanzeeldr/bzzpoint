import test from "node:test"
import assert from "node:assert/strict"
import { restoreNoteRevision, saveNoteRevision } from "../src/note-revisions.ts"

const note = { id: "note-1", title: "Margin thesis", text: "Margins are improving.", tags: "Margins", company: "co-1", metric: "Operating Margin", document: "report-1" }

test("saving a revision snapshots only note content and preserves note links", () => {
  const saved = saveNoteRevision(note, "2026-12-20T01:00:00.000Z", "rev-1")
  assert.equal(saved.revisions.length, 1)
  assert.deepEqual(
    { title: saved.revisions[0].title, text: saved.revisions[0].text, tags: saved.revisions[0].tags },
    { title: note.title, text: note.text, tags: note.tags },
  )
  assert.equal(saved.company, note.company)
  assert.equal(saved.document, note.document)
})

test("saving unchanged content does not create duplicate revisions", () => {
  const saved = saveNoteRevision(note, "2026-12-20T01:00:00.000Z", "rev-1")
  const unchanged = saveNoteRevision(saved, "2026-12-20T01:01:00.000Z", "rev-2")
  assert.equal(unchanged, saved)
  assert.equal(unchanged.revisions.length, 1)
})

test("restoring an earlier revision appends a new revision without rewriting history", () => {
  const first = saveNoteRevision(note, "2026-12-20T01:00:00.000Z", "rev-1")
  const edited = { ...first, title: "Revised thesis", text: "Margin expansion is accelerating.", tags: "Margins, Growth" }
  const second = saveNoteRevision(edited, "2026-12-20T02:00:00.000Z", "rev-2")
  const restored = restoreNoteRevision(second, first.revisions[0], "2026-12-20T03:00:00.000Z", "rev-3")
  assert.equal(restored.title, note.title)
  assert.equal(restored.text, note.text)
  assert.equal(restored.revisions.length, 3)
  assert.deepEqual(restored.revisions.map(item => item.id), ["rev-1", "rev-2", "rev-3"])
  assert.equal(second.revisions[0].text, note.text)
  assert.equal(second.revisions[1].text, "Margin expansion is accelerating.")
})

test("restoring a revision from another note is rejected", () => {
  const saved = saveNoteRevision(note, "2026-12-20T01:00:00.000Z", "rev-1")
  const other = { ...note, id: "note-2" }
  assert.throws(() => restoreNoteRevision(other, saved.revisions[0], "2026-12-20T02:00:00.000Z", "rev-2"), /does not belong/)
})
