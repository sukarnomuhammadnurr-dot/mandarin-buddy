export type RobotMood = "idle" | "listening" | "speaking";

const moodLabels: Record<RobotMood, string> = {
  idle: "sedang menunggu",
  listening: "sedang mendengarkan",
  speaking: "sedang berbicara",
};

export function RobotMascot({ mood }: { mood: RobotMood }) {
  return (
    <svg
      className={`robot-mascot robot-mascot--${mood}`}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Robot guru Mandarin ${moodLabels[mood]}`}
    >
      <ellipse cx="100" cy="182" rx="48" ry="8" fill="var(--border)" opacity="0.55" />
      <path d="M100 20v17" stroke="var(--primary)" strokeWidth="6" strokeLinecap="round" />
      <circle className="robot-antenna" cx="100" cy="17" r="9" fill="var(--accent)" />
      <path d="M51 92H37a8 8 0 0 1-8-8v-9a8 8 0 0 1 8-8h14M149 92h14a8 8 0 0 0 8-8v-9a8 8 0 0 0-8-8h-14" fill="var(--secondary)" stroke="var(--primary)" strokeWidth="3" />
      <rect x="46" y="39" width="108" height="88" rx="31" fill="var(--card)" stroke="var(--primary)" strokeWidth="4" />
      <rect x="57" y="51" width="86" height="64" rx="23" fill="var(--primary)" />
      <circle className="robot-eye robot-eye-left" cx="82" cy="76" r="6" fill="var(--primary-foreground)" />
      <circle className="robot-eye robot-eye-right" cx="118" cy="76" r="6" fill="var(--primary-foreground)" />
      <circle cx="70" cy="91" r="5" fill="var(--accent)" opacity="0.8" />
      <circle cx="130" cy="91" r="5" fill="var(--accent)" opacity="0.8" />
      <path className="robot-mouth robot-mouth-smile" d="M87 94q13 13 26 0" fill="none" stroke="var(--primary-foreground)" strokeWidth="4" strokeLinecap="round" />
      <path className="robot-mouth robot-mouth-talk" d="M91 96q9 8 18 0v5q-9 7-18 0z" fill="var(--accent)" />
      <path d="M63 130v5a14 14 0 0 0 14 14h46a14 14 0 0 0 14-14v-5" fill="var(--secondary)" stroke="var(--primary)" strokeWidth="3" />
      <rect x="68" y="137" width="64" height="38" rx="16" fill="var(--card)" stroke="var(--primary)" strokeWidth="3" />
      <circle cx="100" cy="156" r="9" fill="var(--accent)" />
      <path d="M100 150v12m-5-7h10" stroke="var(--primary-foreground)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M66 144 54 151m80-7 12 7" stroke="var(--primary)" strokeWidth="6" strokeLinecap="round" />
      <path d="M84 174v6m32-6v6" stroke="var(--primary)" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}