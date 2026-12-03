import type { Prisma } from "@prisma/client";

// Imported ChatGPT history and AI-derived archive insights are reference material,
// not current personal notes. Keep them out of everyday profile and coaching context.
export const PERSONAL_NOTE_WHERE = {
  AND: [
    { tags: { not: { contains: "#chatgpt-archive" } } },
    { tags: { not: { contains: "#chatgpt-insight" } } },
  ],
} satisfies Prisma.NoteWhereInput;
