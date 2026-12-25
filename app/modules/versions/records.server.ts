import { history, type Edition, type Picture } from "./history";
import previews from "./previews.json";

const pictures: Record<string, Picture[]> = previews;

export function editions(): Edition[] {
  return history.map(change => ({
    ...change, pictures: pictures[change.version] ?? [], rebuilt: change.version === "v0.8.0",
  }));
}
