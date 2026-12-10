export function formatConfidence(confidence: number): string {
  const pct = Math.max(0, Math.min(100, confidence * 100));
  return `${pct.toFixed(1)}%`;
}

export function formatTimestamp(value: number | string | null): string {
  if (value === null || value === undefined || value === "") {
    return "Unavailable";
  }

  let date: Date;
  if (typeof value === "number") {
    const ms = value < 1e12 ? value * 1000 : value;
    date = new Date(ms);
  } else if (/^\d+$/.test(value.trim())) {
    const numeric = Number(value.trim());
    const ms = numeric < 1e12 ? numeric * 1000 : numeric;
    date = new Date(ms);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZoneName: "short",
  }).format(date);
}

export function deriveCloakedFilename(originalName?: string): string {
  if (!originalName) return "cloaked-photo.png";
  const base = originalName.replace(/\.[^/.]+$/, "");
  return `${base}-cloaked.png`;
}
