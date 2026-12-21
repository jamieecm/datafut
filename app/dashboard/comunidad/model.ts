export const categories = [
  "Comunicados",
  "Noticias",
  "Convocatorias",
  "Avisos",
];
export const faces = ["👏", "🔥", "💚", "😢"];
export type Viewer = { id: string; role: string; team: string; name: string };
export type Entry = {
  id: string;
  title: string;
  body: string;
  category: string;
  pinned: boolean;
  draft: boolean;
  photos: string[];
  author: string;
  created: number;
  counts: number[];
  mine: string;
  views: number;
  seen: boolean;
};
export function validateEntry(input: unknown) {
  const post = input as Partial<Entry>;
  if (
    !post ||
    typeof post.title !== "string" ||
    !post.title.trim() ||
    post.title.length > 110 ||
    typeof post.body !== "string" ||
    post.body.length > 4000 ||
    !categories.includes(post.category || "") ||
    typeof post.draft !== "boolean" ||
    typeof post.pinned !== "boolean" ||
    !Array.isArray(post.photos) ||
    post.photos.length > 10 ||
    !post.photos.every((p) => typeof p === "string")
  ) {
    throw new Error("invalid");
  }
  return post as Entry;
}
