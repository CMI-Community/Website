import { describe, expect, it } from "vitest";
import type { EventMuseumPoster } from "../app/modules/activities/activity-catalog";
import { programPosters } from "../app/modules/welcome/catalog";
import { contactUrl, homeOrder, isProgram, menuOrder, programEntryUrl, programUrl, programs, whatsappUrl } from "../app/modules/welcome/programs";

function poster(title: string, series = "", imagePath = "test.webp"): EventMuseumPoster {
  return {
    id: title, imagePath, width: 700, height: 1000, title, publishedAt: "", publishedDate: "",
    eventTime: "", initiator: "", summary: "", articleUrl: "", series: { name: series, issue: null }, category: "",
  };
}

describe("public program directory", () => {
  it("offers seven independently ordered bilingual destinations with distinct artwork", () => {
    expect(homeOrder).toHaveLength(7);
    expect(new Set(homeOrder)).toEqual(new Set(menuOrder));
    expect(new Set(homeOrder.map(key => programs[key].art))).toHaveLength(7);
    expect(isProgram("toString")).toBe(false);
    for (const key of menuOrder) {
      if (key !== "ai-3d" && key !== "ukiyo-e") {
        expect(programUrl(key, "zh")).toBe("/programs/" + key + "?lang=zh");
        expect(programUrl(key, "en")).toBe("/programs/" + key);
      }
      for (const lang of ["en", "zh"] as const) {
        expect(programs[key].description[lang]).toBeTruthy();
        expect(new URL(whatsappUrl(lang, key)).searchParams.get("text")).toContain(programs[key].name[lang]);
      }
    }
  });

  it("preserves language and program context without sending a WhatsApp message", () => {
    expect(contactUrl("en")).toBe("/contact");
    expect(contactUrl("zh", "group", "kitchen")).toBe("/contact?lang=zh&topic=group&program=kitchen");
    for (const lang of ["en", "zh"] as const) {
      const quote = new URL(whatsappUrl(lang, undefined, "printing"));
      expect(quote.origin + quote.pathname).toBe("https://wa.me/66641565702");
      expect(quote.searchParams.get("text")).toContain(lang === "zh" ? "报价" : "quote");
      expect(new URL(whatsappUrl(lang, undefined, "partnership")).searchParams.get("text")).toContain(lang === "zh" ? "活动合作" : "partnership");
    }
  });

  it("carries the current language to the workshop anchor and collection", () => {
    for (const lang of ["en", "zh"] as const) {
      for (const url of [programUrl, programEntryUrl]) {
        expect(url("ai-3d", lang)).toBe("https://program.cmi.community/3D-AI-workshop?lang=" + lang + "#gifts");
        expect(url("ukiyo-e", lang)).toBe("https://tool.cmi.community/ukiyo-e/?lang=" + lang);
      }
    }
  });

  it("keeps food galleries restricted to reviewed, still-public poster images", () => {
    const food = poster("食天然俱乐部", "CMI 空想食堂", "/media/events/cmi-natural-food-club-01-friday-kitchen/event-poster-cmi-natural-food-club-01-friday-kitchen");
    const kitchen = poster("一起做饭", "CMI 空想食堂", "2026-07-15_2247493594_1_02.webp");
    const unrelated = [
      poster("周末拍卖会", "CMI 空想食堂", "auction.webp"),
      poster("理财", "CMI 食天然", "money.webp"),
      poster("空想食堂 · 未核对", "CMI 空想食堂", "unreviewed.webp"),
      { ...kitchen, imagePath: "replacement.webp" },
    ];
    const all = [food, kitchen, ...unrelated];
    expect(programPosters("kitchen", all).map(p => p.id)).toEqual([kitchen.id]);
    expect(programPosters("natural-food", all).map(p => p.id)).toEqual([food.id]);
    expect(programPosters("kitchen", unrelated)).toEqual([]);
    expect(programPosters("natural-food", [])).toEqual([]);
  });

  it("keeps collaborations and open mics distinct and drops duplicates and unsafe links", () => {
    const mic = poster("AI 开放麦", "", "mic.webp");
    const items = programPosters("ai-dojo", [
      mic, { ...mic, id: "copy" }, poster("AI 开放麦活动日历", "", "calendar.webp"),
      { ...poster("WaytoAGI 切磋大会"), articleUrl: "https://example.org/untrusted" },
      poster("AI 道场", "", "../private.png"), poster("CMI Talk", "", "talk.png"),
    ]);
    expect(items.map(item => item.group)).toEqual(["waytoagi", "openmic", "calendar"]);
    expect(items[0].source).toBe("");
  });
});
