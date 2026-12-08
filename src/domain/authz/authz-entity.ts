export type Action =
  "notes:create" | "notes:delete" | "notes:list" | "notes:read";

export interface EntityUid<Type extends string> {
  type: Type;
  id: string;
}

export function entityUid<Type extends string>(
  type: Type,
  id: string,
): EntityUid<Type> {
  return { type, id };
}

export type Client = Record<string, never>;

export type ClientResource = Pick<EntityUid<"Client">, "type"> & {
  id?: string;
};

export function clientResource(id?: string): ClientResource {
  return {
    type: "Client",
    ...(id === undefined ? {} : { id }),
  };
}

export interface Note {
  owner: EntityUid<"User">;
}

export type NoteResource = {
  type: "Note";
  id?: string;
} & Pick<Note, keyof Note>;

export function noteResource(attributes: Note, id?: string): NoteResource {
  return {
    type: "Note",
    ...(id === undefined ? {} : { id }),
    ...attributes,
  };
}

export type Role = Record<string, never>;

export type RoleResource = Pick<EntityUid<"Role">, "type"> & {
  id?: string;
};

export function roleResource(id?: string): RoleResource {
  return {
    type: "Role",
    ...(id === undefined ? {} : { id }),
  };
}

export type User = Record<string, never>;

export type UserResource = Pick<EntityUid<"User">, "type"> & {
  id?: string;
};

export function userResource(id?: string): UserResource {
  return {
    type: "User",
    ...(id === undefined ? {} : { id }),
  };
}
