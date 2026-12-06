import { beforeEach, describe, expect, it } from "vitest";
import {
  Invalid,
  TITLE_MAX_LENGTH,
} from "../../../../src/domain/notes/note-entity.js";
import {
  CreateNoteUseCaseImpl,
  type CreateNoteInput,
} from "../../../../src/domain/notes/use-cases/create-note-use-case.js";
import { FakeNotesRepo } from "../../../support/notes/fake-repo.js";

const now = new Date("2026-01-01T00:00:00.000Z");

describe("CreateNoteUseCaseImpl", () => {
  let repo: FakeNotesRepo;
  let createNote: CreateNoteUseCaseImpl;

  function create(input: Partial<CreateNoteInput> = {}) {
    return createNote.execute({
      ownerId: "alice",
      title: "Groceries",
      body: "milk, eggs",
      ...input,
    });
  }

  beforeEach(() => {
    repo = new FakeNotesRepo();
    createNote = new CreateNoteUseCaseImpl(
      repo,
      { now: () => now },
      { next: () => "note-1" },
    );
  });

  it("stores a note with the injected id and timestamp", async () => {
    const note = await create();

    expect(note).toEqual({
      id: "note-1",
      ownerId: "alice",
      title: "Groceries",
      body: "milk, eggs",
      createdAt: now,
    });
    expect(repo.notes.get("note-1")).toEqual(note);
  });

  it("trims the title", async () => {
    const note = await create({ title: "  Groceries \n" });

    expect(note.title).toBe("Groceries");
  });

  it("accepts a title of exactly the maximum length", async () => {
    const title = "a".repeat(TITLE_MAX_LENGTH);

    const note = await create({ title });

    expect(note.title).toBe(title);
  });

  it("counts title length in code points, not UTF-16 units", async () => {
    const title = "😀".repeat(TITLE_MAX_LENGTH);

    const note = await create({ title });

    expect(note.title).toBe(title);
  });

  it.each([
    ["an empty", ""],
    ["a whitespace-only", "   \t\n"],
    ["a too-long", "a".repeat(TITLE_MAX_LENGTH + 1)],
  ])("rejects %s title with Invalid", async (_label, title) => {
    await expect(create({ title })).rejects.toBeInstanceOf(Invalid);
    expect(repo.notes.size).toBe(0);
  });
});
