import { describe, expect, it } from "vitest";
import { NotFound } from "../../../../src/domain/notes/note-entity.js";
import { getNoteUseCase } from "../../../../src/domain/notes/use-cases/get-note-use-case.js";
import { aNote, FakeNotesRepo } from "../../../support/notes/fake-repo.js";

describe("getNoteUseCase", () => {
  it("returns an existing note", async () => {
    const note = aNote();
    const repo = new FakeNotesRepo(note);

    await expect(getNoteUseCase({ repo }, note.id)).resolves.toEqual(note);
  });

  it("throws NotFound for a missing note", async () => {
    const repo = new FakeNotesRepo();

    await expect(getNoteUseCase({ repo }, "missing")).rejects.toBeInstanceOf(
      NotFound,
    );
  });
});
