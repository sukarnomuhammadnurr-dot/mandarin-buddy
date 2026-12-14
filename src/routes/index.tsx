import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  Check,
  CircleHelp,
  KeyRound,
  LoaderCircle,
  Mic,
  MicOff,
  Send,
  Settings2,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";

import { RobotMascot, type RobotMood } from "@/components/robot-mascot";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildTutorSystemInstruction, type LearningLevel } from "@/lib/tutor-prompt";

type ChatMessage = {
  id: string;
  role: "teacher" | "student";
  text: string;
  hanzi?: string;
  pinyin?: string;
  meaning?: string;
  coaching?: string;
};

type TutorReply = {
  hanzi: string;
  pinyin: string;
  meaning: string;
  coaching: string;
};

type InputLanguage = "id-ID" | "zh-CN";
type MicState = "idle" | "listening";

type SpeechResultEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const STORAGE_KEY = "ruang-mandarin-settings-v1";

const starterMessages: ChatMessage[] = [
  {
    id: "welcome",
    role: "teacher",
    text: "Halo! Aku siap menemanimu belajar Mandarin.",
    hanzi: "你好！很高兴见到你。",
    pinyin: "Nǐ hǎo! Hěn gāoxìng jiàndào nǐ.",
    meaning: "Halo! Senang bertemu denganmu.",
    coaching:
      "Kita bisa mulai santai. Tekan mikrofon dan bicara pakai Bahasa Indonesia, nanti aku jelaskan lalu ajarkan cara mengucapkannya dalam Mandarin.",
  },
];

const quickPrompts = [
  "Ajari aku cara memperkenalkan diri",
  "你好，我叫安娜。",
  "Bagaimana cara memesan teh?",
];

function parseTutorReply(rawText: string): TutorReply {
  const cleanText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const parsed: unknown = JSON.parse(cleanText);

  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Balasan belum bisa dibaca. Coba kirim pesan sekali lagi.");
  }

  const fields = parsed as Record<string, unknown>;
  const hanzi = fields["hanzi"];
  const pinyin = fields["pinyin"];
  const meaning = fields["meaning"];
  const coaching = fields["coaching"];

  if (
    typeof hanzi !== "string" ||
    typeof pinyin !== "string" ||
    typeof meaning !== "string" ||
    typeof coaching !== "string"
  ) {
    throw new Error("Format balasan belum lengkap. Coba kirim pesan sekali lagi.");
  }

  return { hanzi, pinyin, meaning, coaching };
}

function getProviderError(status: number) {
  if (status === 400 || status === 401 || status === 403) {
    return "Kunci Gemini tidak dikenali. Periksa kembali kunci di Pengaturan.";
  }
  if (status === 429) {
    return "Gemini sedang menerima banyak permintaan. Coba lagi sebentar lagi.";
  }
  return "Aku belum berhasil terhubung ke Gemini. Coba lagi sebentar lagi.";
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ruang Mandarin — Teman Latihan Bahasa Mandarin" },
      {
        name: "description",
        content: "Berlatih percakapan Mandarin dengan guru AI, suara, pinyin, dan arti Bahasa Indonesia.",
      },
      { property: "og:title", content: "Ruang Mandarin — Teman Latihan Bahasa Mandarin" },
      {
        property: "og:description",
        content: "Berlatih percakapan Mandarin dengan guru AI, suara, pinyin, dan arti Bahasa Indonesia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MandarinTutor,
});

function MandarinTutor() {
  const [messages, setMessages] = useState(starterMessages);
  const [draft, setDraft] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [keyDraft, setKeyDraft] = useState("");
  const [level, setLevel] = useState<LearningLevel>("pemula");
  const [inputLanguage, setInputLanguage] = useState<InputLanguage>("id-ID");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [micState, setMicState] = useState<MicState>("idle");
  const [robotMood, setRobotMood] = useState<RobotMood>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [keyReminder, setKeyReminder] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const settings: unknown = JSON.parse(saved);
        if (typeof settings === "object" && settings !== null) {
          const values = settings as Record<string, unknown>;
          const savedKey = values["apiKey"];
          const savedLevel = values["level"];
          if (typeof savedKey === "string") setApiKey(savedKey);
          if (savedLevel === "pemula" || savedLevel === "menengah") setLevel(savedLevel);
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextSettings = { apiKey: keyDraft.trim(), level };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
      setApiKey(nextSettings.apiKey);
      setKeyReminder(false);
      setErrorMessage("");
      setSettingsOpen(false);
    } catch {
      setErrorMessage("Pengaturan tidak bisa disimpan di browser ini. Periksa ruang penyimpanan browser.");
    }
  }

  function clearApiKey() {
    const nextSettings = { apiKey: "", level };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
    setApiKey("");
    setKeyDraft("");
  }

  function pickNaturalVoice(langPrefix: "id" | "zh") {
    const voices = window.speechSynthesis?.getVoices?.() ?? [];
    const matching = voices.filter((voice) =>
      voice.lang.toLowerCase().startsWith(langPrefix),
    );
    if (matching.length === 0) return null;

    const preferredKeywords =
      langPrefix === "id"
        ? ["gadis", "ardi", "natural", "online", "google", "enhanced", "premium"]
        : ["xiaoxiao", "xiaoyi", "yunxi", "natural", "online", "google", "ting-ting", "enhanced", "premium"];

    for (const keyword of preferredKeywords) {
      const found = matching.find((voice) =>
        voice.name.toLowerCase().includes(keyword),
      );
      if (found) return found;
    }

    return matching.find((voice) => !voice.localService) ?? matching[0];
  }

  function speakMandarin(text: string, rateOverride?: number) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    const zhVoice = pickNaturalVoice("zh");
    if (zhVoice) utterance.voice = zhVoice;
    utterance.rate = rateOverride ?? (level === "pemula" ? 0.86 : 0.96);
    utterance.pitch = 1.02;
    utterance.onstart = () => setRobotMood("speaking");
    utterance.onend = () => setRobotMood("idle");
    utterance.onerror = () => setRobotMood("idle");
    window.speechSynthesis.speak(utterance);
  }

  function speakBilingualTurn(coachingText: string, hanziText: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    const idUtterance = new SpeechSynthesisUtterance(coachingText);
    idUtterance.lang = "id-ID";
    const idVoice = pickNaturalVoice("id");
    if (idVoice) idUtterance.voice = idVoice;
    idUtterance.rate = 0.98;
    idUtterance.pitch = 1.02;

    const zhUtterance = new SpeechSynthesisUtterance(hanziText);
    zhUtterance.lang = "zh-CN";
    const zhVoice = pickNaturalVoice("zh");
    if (zhVoice) zhUtterance.voice = zhVoice;
    zhUtterance.rate = level === "pemula" ? 0.86 : 0.96;
    zhUtterance.pitch = 1.02;

    idUtterance.onstart = () => setRobotMood("speaking");
    zhUtterance.onstart = () => setRobotMood("speaking");
    zhUtterance.onend = () => setRobotMood("idle");
    zhUtterance.onerror = () => setRobotMood("idle");

    idUtterance.onend = () => {
      window.speechSynthesis.speak(zhUtterance);
    };
    idUtterance.onerror = () => {
      window.speechSynthesis.speak(zhUtterance);
    };

    window.speechSynthesis.speak(idUtterance);
  }

  async function sendMessage(messageText: string) {
    const trimmed = messageText.trim();
    if (!trimmed || loading) return;
    if (!apiKey) {
      setKeyReminder(true);
      setKeyDraft(apiKey);
      setSettingsOpen(true);
      return;
    }

    const studentMessage: ChatMessage = {
      id: `student-${Date.now()}`,
      role: "student",
      text: trimmed,
    };
    setMessages((current) => [...current, studentMessage]);
    setDraft("");
    setErrorMessage("");
    setKeyReminder(false);
    setLoading(true);
    setRobotMood("idle");

    const contents = [...messages, studentMessage].slice(-12).map((message) => ({
      role: message.role === "teacher" ? "model" : "user",
      parts: [
        {
          text:
            message.role === "teacher"
              ? `Hanzi: ${message.hanzi ?? ""}\nPinyin: ${message.pinyin ?? ""}\nArti: ${message.meaning ?? ""}\nPenjelasan: ${message.coaching ?? message.text}`
              : message.text,
        },
      ],
    }));

    try {
      let responseText = "";

      if (apiKey.startsWith("gsk_")) {
        let groqModels = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3-32b"];
        try {
          const listRes = await fetch("https://api.groq.com/openai/v1/models", {
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          if (listRes.ok) {
            const listData = (await listRes.json()) as { data?: Array<{ id: string }> };
            const discovered = (listData.data ?? [])
              .map((m) => m.id)
              .filter(
                (id) =>
                  !/whisper|tts|guard|embed|rerank|orpheus|playai/i.test(id),
              );
            if (discovered.length > 0) {
              groqModels = [...new Set([...discovered, ...groqModels])];
            }
          }
        } catch {
          // keep default groqModels
        }

        let groqRes: Response | null = null;
        let groqError = "";

        const groqMessages = [
          { role: "system", content: buildTutorSystemInstruction(level, inputLanguage) },
          ...messages.slice(-10).map((message) => ({
            role: message.role === "teacher" ? "assistant" : "user",
            content:
              message.role === "teacher"
                ? `Hanzi: ${message.hanzi ?? ""}\nPinyin: ${message.pinyin ?? ""}\nArti: ${message.meaning ?? ""}\nPenjelasan: ${message.coaching ?? message.text}`
                : message.text,
          })),
          { role: "user", content: trimmed },
        ];

        for (const model of groqModels) {
          groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              messages: groqMessages,
              temperature: 0.7,
              response_format: { type: "json_object" },
            }),
          });

          if (groqRes.ok) break;
          const errBody = (await groqRes.json().catch(() => null)) as { error?: { message?: string } } | null;
          groqError = errBody?.error?.message ?? `HTTP ${groqRes.status}`;
          if (groqRes.status !== 404 && groqRes.status !== 400 && groqRes.status !== 429) break;
        }

        if (!groqRes || !groqRes.ok) {
          throw new Error(`Groq gagal terhubung (${groqError})`);
        }
        const groqPayload = (await groqRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        responseText = groqPayload.choices?.[0]?.message?.content ?? "";
      } else {
        const models = ["gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.5-flash", "gemini-3.1-flash-lite", "gemini-3-flash-preview"];
        let response: Response | null = null;
        let lastErrorDetail = "";

        for (const model of models) {
          response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                system_instruction: {
                  parts: [
                    {
                      text: buildTutorSystemInstruction(level, inputLanguage),
                    },
                  ],
                },
                contents,
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.7,
                },
              }),
            },
          );

          if (response.ok) break;
          const errBody = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
          lastErrorDetail = errBody?.error?.message ?? `HTTP ${response.status}`;
          if (response.status !== 404 && response.status !== 429) break;
        }

        if (!response || !response.ok) {
          throw new Error(`${getProviderError(response?.status ?? 500)} (${lastErrorDetail})`);
        }
        const payload = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        responseText =
          payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\n") ?? "";
      }

      if (!responseText) throw new Error("Aku belum menerima balasan. Coba kirim pesan sekali lagi.");

      const reply = parseTutorReply(responseText);
      const teacherMessage: ChatMessage = {
        id: `teacher-${Date.now()}`,
        role: "teacher",
        text: reply.coaching,
        ...reply,
      };
      setMessages((current) => [...current, teacherMessage]);
      setErrorMessage("");
      speakBilingualTurn(reply.coaching, reply.hanzi);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Aku belum berhasil terhubung. Periksa koneksi internet lalu coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;

  async function toggleMicrophone() {
    if (micState === "listening") {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
        return;
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop error
      }
      setMicState("idle");
      setRobotMood("idle");
      return;
    }

    // Jika memakai Groq API key (gsk_...), rekam audio langsung via MediaRecorder + Groq Whisper
    // Cara ini jauh lebih stabil di HP Android & iPhone daripada SpeechRecognition browser
    if (apiKey.startsWith("gsk_") && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined") {
      window.speechSynthesis?.cancel();
      setSpeechError("");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        audioChunksRef.current = [];

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) audioChunksRef.current.push(event.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          mediaRecorderRef.current = null;
          setMicState("idle");
          setRobotMood("idle");

          const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
          if (audioBlob.size < 500) {
            setSpeechError("Suara terlalu singkat. Tekan mic, bicara, lalu tekan lagi untuk mengirim.");
            return;
          }

          try {
            setLoading(true);
            const ext = (recorder.mimeType || "").includes("mp4") ? "m4a" : "webm";
            const formData = new FormData();
            formData.append("file", audioBlob, `voice.${ext}`);
            formData.append("model", "whisper-large-v3-turbo");
            formData.append("language", inputLanguage === "zh-CN" ? "zh" : "id");

            const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
              method: "POST",
              headers: { Authorization: `Bearer ${apiKey}` },
              body: formData,
            });
            if (!res.ok) throw new Error(`Whisper HTTP ${res.status}`);
            const data = (await res.json()) as { text?: string };
            const transcript = (data.text ?? "").trim();
            setLoading(false);
            if (transcript) {
              setDraft(transcript);
              void sendMessageRef.current(transcript);
            } else {
              setSpeechError("Suara belum terdengar jelas. Coba bicara lebih dekat ke mic.");
            }
          } catch {
            setLoading(false);
            setSpeechError("Gagal memproses suara. Periksa koneksi internet lalu coba lagi.");
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setMicState("listening");
        setRobotMood("listening");
        return;
      } catch {
        setSpeechError("Izin mikrofon ditolak di HP. Izinkan mikrofon di pengaturan browser atau pakai mic keyboard HP.");
        return;
      }
    }

    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setSpeechError("Browser ini belum mendukung input suara. Kamu tetap bisa mengetik pesan.");
      return;
    }

    if (recognitionRef.current) {
      try {
        (recognitionRef.current as SpeechRecognitionLike & { abort?: () => void }).abort?.();
      } catch {
        // ignore abort error
      }
      recognitionRef.current = null;
    }

    const wasSpeaking = Boolean(window.speechSynthesis?.speaking || window.speechSynthesis?.pending);
    window.speechSynthesis?.cancel();
    setSpeechError("");

    let finalTranscript = "";
    let hasSent = false;

    const startListening = () => {
      const recognition = new Recognition() as SpeechRecognitionLike & { continuous?: boolean };
      recognition.lang = inputLanguage;
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const spokenText = Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (spokenText) {
          finalTranscript = spokenText;
          setDraft(spokenText);
          if (!hasSent) {
            hasSent = true;
            void sendMessageRef.current(spokenText);
          }
        }
      };

      recognition.onerror = (event) => {
        recognitionRef.current = null;
        setMicState("idle");
        setRobotMood("idle");
        const code = (event as Event & { error?: string }).error ?? "unknown";
        if (code === "aborted") return;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setSpeechError("Akses suara diblokir sistem HP. Buka langsung di Chrome/Safari (bukan browser dalam aplikasi), atau pakai ikon mic di keyboard HP.");
        } else if (code === "no-speech") {
          setSpeechError("Suara belum terdengar. Dekatkan mic lalu coba bicara lagi.");
        } else {
          setSpeechError(`Mikrofon HP gagal (${code}). Pastikan aplikasi Google aktif atau gunakan ikon mic di keyboard HP.`);
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setMicState("idle");
        setRobotMood("idle");
        if (finalTranscript && !hasSent) {
          hasSent = true;
          void sendMessageRef.current(finalTranscript);
        }
      };

      recognitionRef.current = recognition;

      try {
        recognition.start();
        setMicState("listening");
        setRobotMood("listening");
      } catch {
        recognitionRef.current = null;
        setMicState("idle");
        setRobotMood("idle");
        setSpeechError("Mikrofon belum bisa dimulai. Coba tekan tombolnya lagi.");
      }
    };

    if (wasSpeaking) {
      window.setTimeout(startListening, 180);
    } else {
      startListening();
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="brand-lockup" href="/" aria-label="Ruang Mandarin, beranda">
          <span className="brand-mark" aria-hidden="true">中</span>
          <span className="brand-name">ruang<span>mandarin</span></span>
        </a>

        <div className="header-actions">
          <label className="level-control">
            <span>Level</span>
            <select
              aria-label="Level belajar"
              value={level}
              onChange={(event) => setLevel(event.target.value as LearningLevel)}
            >
              <option value="pemula">Pemula</option>
              <option value="menengah">Menengah</option>
            </select>
          </label>
          <button
            className="settings-button"
            type="button"
            onClick={() => {
              setKeyDraft(apiKey);
              setSettingsOpen(true);
            }}
          >
            <Settings2 size={17} aria-hidden="true" />
            <span>Pengaturan</span>
          </button>
        </div>
      </header>

      <main className="app-main">
        <section className="welcome-row" aria-labelledby="page-title">
          <div>
            <p className="eyebrow"><Sparkles size={14} aria-hidden="true" /> LATIHAN KECIL, KEMAJUAN BESAR</p>
            <h1 id="page-title">Sedikit demi sedikit,<br className="desktop-break" /> makin lancar Mandarin.</h1>
            <p className="welcome-description">Teman latihan yang sabar, selalu siap membantu kapan saja.</p>
          </div>
          <div className="welcome-note">
            <span className="note-icon"><BookOpen size={18} aria-hidden="true" /></span>
            <span><strong>Belajar dengan nyaman</strong><small>Ikuti ritmemu sendiri</small></span>
          </div>
        </section>

        <div className="workspace-grid">
          <section className="conversation-card" aria-label="Percakapan dengan guru Mandarin">
            <div className="teacher-stage">
              <div className="robot-wrap">
                <RobotMascot mood={robotMood} />
              </div>
              <div className="teacher-status">
                <div className="teacher-status-copy">
                  <span className="teacher-name">Guru Mandarin</span>
                  <span className="online-label"><span className="online-dot" /> Siap menemanimu</span>
                </div>
              </div>
              <button
                className={`mic-button${micState === "listening" ? " is-listening" : ""}`}
                type="button"
                onClick={toggleMicrophone}
                aria-label={micState === "listening" ? "Berhenti merekam" : "Mulai bicara"}
                aria-pressed={micState === "listening"}
                disabled={loading}
              >
                {micState === "listening" ? <MicOff size={23} /> : <Mic size={23} />}
              </button>
              <div className="mic-caption" aria-live="polite">
                {micState === "listening" ? "Aku mendengarkan…" : "Tekan untuk bicara"}
              </div>
              <label className="language-control">
                <span>Bahasa input</span>
                <select
                  aria-label="Bahasa input suara"
                  value={inputLanguage}
                  onChange={(event) => setInputLanguage(event.target.value as InputLanguage)}
                  disabled={micState === "listening"}
                >
                  <option value="id-ID">Indonesia</option>
                  <option value="zh-CN">Mandarin</option>
                </select>
              </label>
            </div>

            <div className="transcript" ref={transcriptRef} aria-live="polite" aria-label="Riwayat percakapan">
              {messages.map((message) => (
                <article
                  className={`chat-message ${message.role === "student" ? "student-message" : "teacher-message"}`}
                  key={message.id}
                >
                  {message.role === "teacher" ? (
                    <>
                      <div className="message-label">Guru Mandarin</div>
                      <p className="message-intro">{message.text}</p>
                      <div className="mandarin-answer">
                        <div className="hanzi-line">{message.hanzi}</div>
                        <div className="pinyin-line">{message.pinyin}</div>
                        <div className="translation-line"><span>Artinya</span>{message.meaning}</div>
                        {message.coaching && <p className="coaching-line">{message.coaching}</p>}
                      </div>
                      {message.hanzi && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="replay-button"
                            type="button"
                            onClick={() => speakBilingualTurn(message.coaching ?? message.text, message.hanzi ?? "")}
                            aria-label="Putar penjelasan dan Mandarin"
                          >
                            <Volume2 size={15} aria-hidden="true" /> Putar guru
                          </button>
                          <button
                            className="replay-button"
                            type="button"
                            onClick={() => speakMandarin(message.hanzi ?? "", 0.7)}
                            aria-label="Putar Mandarin perlahan"
                          >
                            <Volume2 size={15} aria-hidden="true" /> Mandarin 0.7x
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="message-label">Kamu</div>
                      <p className="student-text">{message.text}</p>
                    </>
                  )}
                </article>
              ))}
              {loading && (
                <div className="thinking-state" role="status">
                  <span className="thinking-dots"><i /><i /><i /></span>
                  <span>Guru sedang menyiapkan jawaban…</span>
                </div>
              )}
              {errorMessage && (
                <div className="inline-error" role="alert">
                  <CircleHelp size={17} aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>

            {keyReminder && !apiKey && (
              <div className="key-reminder" role="status">
                <KeyRound size={17} aria-hidden="true" />
                <span>Simpan API key Gemini di Pengaturan untuk mulai mengobrol.</span>
                <button type="button" onClick={() => setSettingsOpen(true)}>Buka</button>
              </div>
            )}
            {speechError && <p className="speech-error" role="status">{speechError}</p>}

            <form className="message-composer" onSubmit={submitMessage}>
              <label className="sr-only" htmlFor="message-input">Tulis pesan untuk guru Mandarin</label>
              <textarea
                id="message-input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ketik pesan atau kalimat Mandarin…"
                rows={1}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage(draft);
                  }
                }}
                disabled={loading}
              />
              <button
                className="send-button"
                type="submit"
                aria-label="Kirim pesan"
                disabled={loading || !draft.trim()}
              >
                {loading ? <LoaderCircle className="spin-icon" size={19} /> : <Send size={18} />}
              </button>
            </form>
            <p className="composer-hint">Tekan Enter untuk mengirim <span>·</span> Shift + Enter untuk baris baru</p>
          </section>

          <aside className="learning-aside" aria-label="Materi latihan">
            <section className="phrase-card">
              <div className="aside-card-heading">
                <span className="aside-icon"><Sparkles size={16} aria-hidden="true" /></span>
                <span>FRASA HARI INI</span>
              </div>
              <div className="phrase-hanzi">你好</div>
              <div className="phrase-pinyin">nǐ hǎo</div>
              <div className="phrase-meaning">Halo / apa kabar</div>
              <div className="phrase-tip">Sapaan paling umum untuk memulai percakapan. Coba ucapkan dengan suara!</div>
              <button className="phrase-audio" type="button" onClick={() => speakMandarin("你好")}>
                <Volume2 size={16} aria-hidden="true" /> Dengarkan
              </button>
            </section>

            <section className="practice-card">
              <div className="aside-card-heading">
                <span className="aside-icon soft-icon"><BookOpen size={16} aria-hidden="true" /></span>
                <span>COBA LATIHAN</span>
              </div>
              <p className="practice-intro">Pilih topik untuk mulai mengobrol:</p>
              <div className="topic-list">
                {quickPrompts.map((prompt, index) => (
                  <button
                    className="topic-button"
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    disabled={loading}
                  >
                    <span className="topic-number">0{index + 1}</span>
                    <span>{index === 0 ? "Perkenalan diri" : index === 1 ? "Latihan kalimat" : "Makanan & minuman"}</span>
                    <span className="topic-arrow" aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            </section>

            <div className="privacy-note">
              <span className={`privacy-dot ${hydrated && apiKey ? "connected" : ""}`} />
              <span>{!hydrated ? "Memeriksa pengaturan…" : apiKey ? (apiKey.startsWith("gsk_") ? "Groq siap digunakan" : "Gemini siap digunakan") : "Hubungkan API key untuk mulai"}</span>
              {hydrated && apiKey && <Check size={15} aria-hidden="true" />}
            </div>
          </aside>
        </div>
        <footer className="page-footer">Dibuat untuk belajar dengan tenang <span>·</span> 你好！</footer>
      </main>

      <Dialog
        open={settingsOpen}
        onOpenChange={(open) => {
          setSettingsOpen(open);
          if (open) setKeyDraft(apiKey);
        }}
      >
        <DialogContent className="settings-dialog">
          <DialogHeader>
            <div className="settings-title-row">
              <span className="settings-icon"><Settings2 size={19} aria-hidden="true" /></span>
              <div>
                <DialogTitle>Pengaturan belajar</DialogTitle>
                <DialogDescription>Sesuaikan pengalaman latihanmu.</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form className="settings-form" onSubmit={saveSettings}>
            <label className="settings-field" htmlFor="gemini-api-key">
              <span className="field-label">Google Gemini API key</span>
              <span className="field-help">Masukkan kunci Gemini milikmu agar guru bisa membalas.</span>
              <input
                id="gemini-api-key"
                type="password"
                value={keyDraft}
                onChange={(event) => setKeyDraft(event.target.value)}
                placeholder="Tempel API key di sini"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="privacy-disclaimer">
                Kunci disimpan hanya di browser ini dan dikirim ke Google Gemini saat kamu mengirim pesan. Jangan gunakan di perangkat bersama.
              </span>
            </label>

            <label className="settings-field" htmlFor="settings-level">
              <span className="field-label">Level belajar</span>
              <span className="field-help">Guru akan menyesuaikan kosakata dan kecepatan penjelasan.</span>
              <select
                id="settings-level"
                value={level}
                onChange={(event) => setLevel(event.target.value as LearningLevel)}
              >
                <option value="pemula">Pemula — mulai dari dasar</option>
                <option value="menengah">Menengah — lanjut berlatih</option>
              </select>
            </label>

            <div className="settings-actions">
              {apiKey && (
                <button className="clear-key-button" type="button" onClick={clearApiKey}>
                  <X size={15} aria-hidden="true" /> Hapus key
                </button>
              )}
              <button className="save-settings-button" type="submit">
                Simpan pengaturan
              </button>
            </div>
            {keyReminder && !apiKey && (
              <p className="settings-reminder" role="status">Tambahkan API key Gemini untuk mulai berlatih dengan guru.</p>
            )}
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
