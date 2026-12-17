import { describe, expect, it } from "vitest";
import { probeTokenizer, tokenizer, TOKENIZER_VERSION } from "./tokenizer.js";

describe("versioned ICU probe", () => {
  it("normalizes, merges SKU segments and retains CJK boundaries", () => {
    expect(TOKENIZER_VERSION).toBe(`kb-tokenizer-v1+icu-${process.versions.icu}+unicode-${process.versions.unicode}`);
    expect(tokenizer.tokenize(" ＡＢ-31_z.2, 123-XYZ ")).toEqual(["ab-31_z.2", "123-xyz"]);
    for (const text of ["中文商品搜尋", "中文商品搜索", "日本語の商品検索"]) {
      expect(tokenizer.tokenize(text).length).toBeGreaterThan(1);
    }
    expect(tokenizer.tokenize("  !!!")).toEqual([]);
  });
  it("fails closed when ICU is absent or cannot segment CJK", () => {
    const single = new Intl.Segmenter("und", { granularity: "word" });
    for (const probe of [probeTokenizer(() => { throw Error(); }), probeTokenizer(() => ({ segment: () => single.segment("a") }))]) {
      expect(probe.available).toBe(false);
      expect(() => probe.tokenize("abc")).toThrow("ICU probe failed");
    }
  });
});
