import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { season } from "../app/modules/new-year/season";
import invitation from "../app/modules/new-year/invitation.json";

describe("2026 New Year special", () => {
  it("uses the venue's midnight even when the visitor celebrates elsewhere", () => {
    const phase = (timestamp: string) => season(Date.parse(timestamp));
    expect(phase("2026-12-26T16:59:59Z")).toBe("before");
    expect(phase("2026-12-26T17:00:00Z")).toBe("invitation");
    expect(phase("2026-12-31T16:59:59Z")).toBe("invitation");
    expect(phase("2026-12-31T17:00:00Z")).toBe("celebration");
    expect(phase("2027-01-01T16:59:59Z")).toBe("celebration");
    expect(phase("2027-01-01T17:00:00Z")).toBe("archive");
  });

  it("ships the entire article in sequence, plus both books and their small covers", () => {
    const folder = "public/new-year/2026/";
    const numbers = [...invitation.intro, 3, ...invitation.chapters.flatMap(c => c.body), ...invitation.details]
      .filter(block => typeof block === "number");
    expect(numbers).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(invitation.pictures).toHaveLength(14);
    for (const pic of invitation.pictures) expect(existsSync(folder + "article/" + pic.file)).toBe(true);
    for (const [volume, size] of [[1, 20], [2, 19]]) {
      const prefix = folder + "books/" + volume + "-";
      expect(existsSync(prefix + "cover.webp")).toBe(true);
      for (let i = 0; i < size; i++) expect(existsSync(prefix + i + ".webp")).toBe(true);
    }
  });
});
