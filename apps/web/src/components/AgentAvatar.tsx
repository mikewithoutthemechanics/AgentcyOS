export function AgentAvatar({
  id,
  department,
  size = 34,
}: {
  id: string;
  department?: string;
  size?: number;
}) {
  const key = (id + " " + (department || "")).toLowerCase();

  let ring = "#5eead4";
  let bg = "#11242b";
  let variant: "saturn" | "box" | "owl" | "bot" | "rabbit" = "bot";

  if (key.includes("atlas") || key.includes("ops")) {
    ring = "#4fd1c5";
    bg = "#0f2429";
    variant = "saturn";
  } else if (key.includes("scout") || key.includes("prospect")) {
    ring = "#f5b841";
    bg = "#272012";
    variant = "box";
  } else if (key.includes("quill") || key.includes("content")) {
    ring = "#e9c46a";
    bg = "#261f12";
    variant = "owl";
  } else if (key.includes("forge") || key.includes("knowledge")) {
    ring = "#86efac";
    bg = "#13261b";
    variant = "bot";
  } else if (key.includes("ledger") || key.includes("cash")) {
    ring = "#c4b5fd";
    bg = "#1f1b2e";
    variant = "rabbit";
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      style={{ flexShrink: 0, display: "block" }}
    >
      <circle
        cx="20"
        cy="20"
        r="18"
        fill={bg}
        stroke={ring}
        strokeWidth="1.6"
      />
      {variant === "saturn" && (
        <>
          <ellipse
            cx="20"
            cy="22"
            rx="13"
            ry="4.5"
            fill="none"
            stroke="#99f6e4"
            strokeWidth="1.4"
            transform="rotate(-15 20 22)"
          />
          <circle cx="20" cy="20" r="8" fill="#5eead4" />
          <circle cx="17.3" cy="19" r="1.4" fill="#0f2429" />
          <circle cx="22.7" cy="19" r="1.4" fill="#0f2429" />
          <path
            d="M17.5 22.5 Q20 24.5 22.5 22.5"
            fill="none"
            stroke="#0f2429"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </>
      )}
      {variant === "box" && (
        <>
          <line x1="20" y1="7" x2="20" y2="12" stroke="#fde68a" strokeWidth="1.5" />
          <circle cx="20" cy="7" r="1.8" fill="#fbbf24" />
          <rect x="12" y="12" width="16" height="14" rx="4" fill="#fbbf24" />
          <rect x="14.5" y="15.5" width="11" height="5" rx="2" fill="#1f1708" />
          <circle cx="17.5" cy="18" r="1.2" fill="#fde68a" />
          <circle cx="22.5" cy="18" r="1.2" fill="#fde68a" />
          <line x1="16.5" y1="23" x2="23.5" y2="23" stroke="#1f1708" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {variant === "owl" && (
        <>
          <circle cx="20" cy="21" r="9" fill="#e9c46a" />
          <circle cx="16.8" cy="19" r="3" fill="#fffbeb" />
          <circle cx="23.2" cy="19" r="3" fill="#fffbeb" />
          <circle cx="16.8" cy="19" r="1.3" fill="#1c1917" />
          <circle cx="23.2" cy="19" r="1.3" fill="#1c1917" />
          <polygon points="20,21 18.4,24 21.6,24" fill="#d97706" />
        </>
      )}
      {variant === "bot" && (
        <>
          <line x1="20" y1="8" x2="20" y2="12" stroke="#bbf7d0" strokeWidth="1.5" />
          <rect x="12" y="12" width="16" height="14" rx="4.5" fill="#86efac" />
          <circle cx="17" cy="18" r="1.5" fill="#0d2015" />
          <circle cx="23" cy="18" r="1.5" fill="#0d2015" />
          <rect x="16" y="21.5" width="8" height="2" rx="1" fill="#0d2015" />
        </>
      )}
      {variant === "rabbit" && (
        <>
          <ellipse cx="16.5" cy="12" rx="2.3" ry="5.5" fill="#ddd6fe" />
          <ellipse cx="23.5" cy="12" rx="2.3" ry="5.5" fill="#ddd6fe" />
          <circle cx="20" cy="22" r="8" fill="#c4b5fd" />
          <circle cx="17.5" cy="21" r="1.3" fill="#1e1b4b" />
          <circle cx="22.5" cy="21" r="1.3" fill="#1e1b4b" />
          <circle cx="20" cy="23.5" r="1.3" fill="#f472b6" />
        </>
      )}
    </svg>
  );
}
