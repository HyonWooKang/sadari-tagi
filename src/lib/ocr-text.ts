import { type SentencePair } from "@/lib/schemas/scan";

const sentencePattern = /[^.!?。！？\n]+(?:[.!?。！？]+|$)/g;

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function hasKorean(value: string) {
  return /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(value);
}

function hasEnglish(value: string) {
  return /[A-Za-z]/.test(value);
}

function splitSentences(text: string) {
  const lineSentences = text
    .split(/\n+/)
    .flatMap((line) => line.match(sentencePattern) ?? [line])
    .map(normalizeText)
    .filter(Boolean);

  return lineSentences.length > 0
    ? lineSentences
    : [normalizeText(text)].filter(Boolean);
}

export function mapKoreanEnglishSentences(text: string): SentencePair[] {
  const sentences = splitSentences(text);
  const pairs: SentencePair[] = [];
  let pendingKorean = "";
  let pendingEnglish = "";

  for (const sentence of sentences) {
    const korean = hasKorean(sentence);
    const english = hasEnglish(sentence);

    if (korean && english) {
      pairs.push({
        id: `pair-${pairs.length + 1}`,
        korean: sentence,
        english: sentence,
      });
      pendingKorean = "";
      pendingEnglish = "";
      continue;
    }

    if (korean) {
      if (pendingEnglish) {
        pairs.push({
          id: `pair-${pairs.length + 1}`,
          korean: sentence,
          english: pendingEnglish,
        });
        pendingEnglish = "";
      } else {
        pendingKorean = sentence;
      }
      continue;
    }

    if (english) {
      if (pendingKorean) {
        pairs.push({
          id: `pair-${pairs.length + 1}`,
          korean: pendingKorean,
          english: sentence,
        });
        pendingKorean = "";
      } else {
        pendingEnglish = sentence;
      }
    }
  }

  return pairs;
}
