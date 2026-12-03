export type FileScope =
  | "profile_image"
  | "required_document"
  | "attached_document"
  | "document";

export type StoredFile = {
  id: string;
  name: string;
  url: string;
  uploaded: string;
  size: number;
};

type OwnerKey = `${FileScope}:${string}`;

const localFiles = new Map<OwnerKey, StoredFile[]>();

const keyFor = (scope: FileScope, owner: string): OwnerKey => `${scope}:${owner}`;

export const fileStorage = {
  async list(scope: FileScope, owner: string): Promise<StoredFile[]> {
    return localFiles.get(keyFor(scope, owner)) ?? [];
  },

  async add(scope: FileScope, owner: string, file: File): Promise<StoredFile> {
    const stored: StoredFile = {
      id: crypto.randomUUID(),
      name: file.name,
      url: URL.createObjectURL(file),
      uploaded: new Date().toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      size: file.size,
    };
    const key = keyFor(scope, owner);
    localFiles.set(key, [...(localFiles.get(key) ?? []), stored]);
    return stored;
  },

  async remove(scope: FileScope, owner: string, id: string): Promise<void> {
    const key = keyFor(scope, owner);
    const current = localFiles.get(key) ?? [];
    const target = current.find((item) => item.id === id);
    if (target?.url.startsWith("blob:")) URL.revokeObjectURL(target.url);
    localFiles.set(
      key,
      current.filter((item) => item.id !== id),
    );
  },
};

// for backend
// replace list/add/remove bodies with Supabase Storage calls + your files table
// keep the signatures: list(scope, owner), add(scope, owner, file), remove(scope, owner, id)
// fileScope values: profile_image, required_document, attached_document, document.
// owner is employee.id / office.id; AddEmployee uses "draft" until the record is saved