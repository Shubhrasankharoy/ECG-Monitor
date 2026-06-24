// Turns 'averageQTInterval' -> 'Average QT Interval', 'sleep_debt_score' -> 'Sleep Debt Score'.
// Mirrors python/report_generator.py's humanize_key() so labels match between
// the website and the PDF.
export function humanizeKey(key) {
  let s = key.replace(/([a-z])([A-Z])/g, "$1 $2");
  s = s.replace(/_/g, " ");
  return s
    .split(" ")
    .filter(Boolean)
    .map((w) => (w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

// Score (0-100) -> a tone for ResultCard's border color, used for
// health_indicators where lower is generally better.
export function scoreToTone(score) {
  if (typeof score !== "number") return "neutral";
  if (score < 35) return "good";
  if (score < 65) return "warn";
  return "bad";
}