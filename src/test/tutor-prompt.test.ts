import { describe, expect, it } from "vitest";

import { buildTutorSystemInstruction } from "@/lib/tutor-prompt";

describe("Mandarin tutor instructions", () => {
  it("keeps Indonesian explanations and the Hanzi, pinyin, and meaning in each reply", () => {
    const instruction = buildTutorSystemInstruction("pemula", "id-ID");

    expect(instruction).toContain("Bahasa Indonesia");
    expect(instruction).toContain("Hanzi, pinyin, dan arti Bahasa Indonesia");
    expect(instruction).toContain("koreksi kalimatnya dengan lembut");
    expect(instruction).toContain('JSON valid');
  });

  it("adapts the practice guidance to the selected level and spoken language", () => {
    const beginner = buildTutorSystemInstruction("pemula", "id-ID");
    const intermediate = buildTutorSystemInstruction("menengah", "zh-CN");

    expect(beginner).toContain("level pemula");
    expect(beginner).toContain("Bahasa input suara yang dipilih adalah Bahasa Indonesia");
    expect(intermediate).toContain("level menengah");
    expect(intermediate).toContain("Mandarin zh-CN");
  });
});