import { KnowledgeError } from "./errors.js";

export const TOKENIZER_VERSION = `kb-tokenizer-v1+icu-${process.versions.icu}+unicode-${process.versions.unicode}`;
type Segmenter = Pick<Intl.Segmenter, "segment">;

function words(icu: Segmenter, text: string): string[] {
  const normalized = text.normalize("NFKC").toLowerCase();
  const tokens: string[] = [];
  let end = 0;
  for (const { segment, index, isWordLike } of icu.segment(normalized)) {
    if (!isWordLike) continue;
    const previous = tokens.at(-1);
    const gap = normalized.slice(end, index);
    if (previous && /^[a-z0-9._-]+$/u.test(previous) && /^[-._]$/u.test(gap) && /^[a-z0-9._-]+$/u.test(segment)) {
      tokens[tokens.length - 1] += gap + segment;
    } else {
      tokens.push(segment);
    }
    end = index + segment.length;
  }
  return tokens;
}

export function probeTokenizer(create: () => Segmenter = () => new Intl.Segmenter("und", { granularity: "word" })) {
  try {
    const icu = create();
    const tokenize = (text: string) => words(icu, text);
    if (["中文商品搜尋", "中文商品搜索", "日本語の商品検索"].every(text => tokenize(text).length > 1)
      && tokenize("AB-12_X.3").join(" ") === "ab-12_x.3") {
      return { available: true, tokenize } as const;
    }
  } catch {
    // Missing Intl or incomplete ICU must not take down vector search.
  }
  return {
    available: false, reason: "ICU_PROBE_FAILED",
    tokenize: (): never => { throw new KnowledgeError("KB_LEXICAL_UNAVAILABLE", "ICU probe failed"); },
  } as const;
}

export const tokenizer = probeTokenizer();
