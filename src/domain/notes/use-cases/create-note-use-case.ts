import { normalizeTitle, type Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface CreateNoteInput {
  ownerId: string;
  title: string;
  body: string;
}

export interface CreateNoteUseCase {
  execute(input: CreateNoteInput): Promise<Note>;
}

export class CreateNoteUseCaseImpl implements CreateNoteUseCase {
  constructor(
    private readonly repo: NotesRepo,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute({ ownerId, title, body }: CreateNoteInput): Promise<Note> {
    const note: Note = {
      id: this.ids.next(),
      ownerId,
      title: normalizeTitle(title),
      body,
      createdAt: this.clock.now(),
    };
    await this.repo.insert(note);
    return note;
  }
}
