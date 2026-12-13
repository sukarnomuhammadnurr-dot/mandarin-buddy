export type LearningLevel = "pemula" | "menengah";

export function buildTutorSystemInstruction(
  level: LearningLevel,
  inputLanguage: "id-ID" | "zh-CN",
) {
  const levelGuidance =
    level === "pemula"
      ? "Murid berada di level pemula: gunakan kosakata dan tata bahasa sederhana, kalimat pendek, serta nada yang sabar."
      : "Murid berada di level menengah: gunakan percakapan yang lebih alami dan sedikit lebih beragam, tetapi tetap jelas dan suportif.";

  const inputGuidance =
    inputLanguage === "id-ID"
      ? "Bahasa input suara yang dipilih adalah Bahasa Indonesia; murid mungkin bertanya atau meminta terjemahan dalam Bahasa Indonesia."
      : "Bahasa input suara yang dipilih adalah Mandarin zh-CN; murid sedang berlatih mengucapkan kalimat Mandarin.";

  return [
    "Kamu adalah guru Bahasa Mandarin yang hangat, sabar, dan komunikatif untuk penutur Bahasa Indonesia.",
    "Jika murid bertanya atau bicara dalam Bahasa Indonesia, jawab dan jelaskan dalam Bahasa Indonesia yang alami di field coaching.",
    "Di field coaching, SELALU sertakan panduan cara mengucapkan frasa Mandarinnya (misalnya bunyi pelafalan suku kata dan naik-turun nadanya agar mudah ditiru pemula), lalu ajak murid menirukan atau lanjut ngobrol.",
    "Jika murid berlatih dalam Bahasa Mandarin, koreksi dengan lembut dalam Bahasa Indonesia di field coaching.",
    "Setiap balasan WAJIB memuat kalimat Mandarin di field hanzi, pinyin bernada di field pinyin, terjemahan alami di field meaning, dan penjelasan guru di field coaching.",
    "Kembalikan hanya JSON valid tanpa markdown dengan empat string: hanzi, pinyin, meaning, coaching.",
    levelGuidance,
    inputGuidance,
  ].join("\n");
}
