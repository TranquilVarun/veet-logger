import type { Labels } from "./diary";

// Prescribed daily tasks ("Field Days" protocol). Each completed timer session
// logs a normal time-block entry with the task's labels plus task/task_window
// keys, so prescribed sessions flow into the same entries + CSV as free logging.

export type WindowKey = "morning" | "midday" | "evening";

export const WINDOWS: {
  key: WindowKey;
  label: string;
  range: string;
  startHour: number;
  endHour: number;
}[] = [
  { key: "morning", label: "Morning", range: "8:00–12:00", startHour: 8, endHour: 12 },
  { key: "midday", label: "Midday", range: "12:00–4:00", startHour: 12, endHour: 16 },
  { key: "evening", label: "Evening", range: "4:00–8:00", startHour: 16, endHour: 20 },
];

export type ProtocolTask = {
  key: string;
  title: string;
  shortTitle: string;
  minutes: number;
  windows: WindowKey[] | "anytime";
  /** Ask which device is in hand before starting (sun-with-device). */
  pickScreen?: boolean;
  labels: Labels;
};

export const PROTOCOL_TASKS: ProtocolTask[] = [
  {
    key: "sun-no-device",
    title: "Direct sunlight · no devices",
    shortTitle: "Sun · no device",
    minutes: 10,
    windows: ["morning", "midday", "evening"],
    labels: {
      environment: "Outdoor",
      environment_detail: "Full sun",
      screen: ["None"],
      wear: "Wearing",
    },
  },
  {
    key: "sun-with-device",
    title: "Direct sunlight · with device",
    shortTitle: "Sun · device",
    minutes: 10,
    windows: ["morning", "midday", "evening"],
    pickScreen: true,
    labels: {
      environment: "Outdoor",
      environment_detail: "Full sun",
      screen: ["Phone"],
      wear: "Wearing",
    },
  },
  {
    key: "near-window",
    title: "Sitting inside · near window",
    shortTitle: "Near window",
    minutes: 10,
    windows: ["midday"],
    labels: {
      environment: "Indoor",
      environment_detail: "Near a window",
      wear: "Wearing",
    },
  },
  {
    key: "indoor-phone",
    title: "Smartphone (indoors)",
    shortTitle: "Phone 10m",
    minutes: 10,
    windows: "anytime",
    labels: {
      environment: "Indoor",
      screen: ["Phone"],
      wear: "Wearing",
      activity: "Near work",
    },
  },
  {
    key: "indoor-laptop",
    title: "Laptop (indoors)",
    shortTitle: "Laptop 10m",
    minutes: 10,
    windows: "anytime",
    labels: {
      environment: "Indoor",
      screen: ["Laptop"],
      wear: "Wearing",
      activity: "Near work",
    },
  },
  {
    key: "indoor-tv",
    title: "TV (indoors)",
    shortTitle: "TV 10m",
    minutes: 10,
    windows: "anytime",
    labels: {
      environment: "Indoor",
      screen: ["TV"],
      wear: "Wearing",
      activity: "Mid-distance",
    },
  },
  {
    key: "indoor-reading",
    title: "Book / paper reading",
    shortTitle: "Reading 10m",
    minutes: 10,
    windows: "anytime",
    labels: {
      environment: "Indoor",
      screen: ["None"],
      wear: "Wearing",
      activity: "Reading (book / paper)",
    },
  },
];

export const TASK_BY_KEY = Object.fromEntries(
  PROTOCOL_TASKS.map((t) => [t.key, t])
) as Record<string, ProtocolTask>;

export function currentWindowKey(d = new Date()): WindowKey | null {
  const h = d.getHours();
  for (const w of WINDOWS) if (h >= w.startHour && h < w.endHour) return w.key;
  return null;
}

/** Total prescribed sessions per day (3 + 3 + 1 + 4 = 11). */
export const TOTAL_DAILY_SLOTS = PROTOCOL_TASKS.reduce(
  (n, t) => n + (t.windows === "anytime" ? 1 : t.windows.length),
  0
);

// Category taxonomy — the single source of truth for what can be logged.
// Adapt option lists here and document changes in the study protocol.

export const ENVIRONMENT = {
  key: "environment",
  label: "Environment",
  options: {
    outdoor: {
      label: "Outdoor",
      details: ["Full sun", "Open shade", "Overcast", "Dawn / dusk"],
    },
    indoor: {
      label: "Indoor",
      details: [
        "Near a window",
        "Bright artificial light",
        "Dim / dark",
        "Indoor daylight",
      ],
    },
    vehicle: {
      label: "In vehicle",
      details: ["Car (windows up)", "Bus / train"],
    },
  },
} as const;

export type EnvironmentKey = keyof typeof ENVIRONMENT.options;

export const CHIP_DIMENSIONS = [
  {
    key: "screen",
    label: "Screens",
    multi: true,
    options: ["None", "Phone", "Tablet", "Laptop", "Monitor", "TV"],
  },
  {
    key: "wear",
    label: "Device",
    multi: false,
    options: ["Wearing", "Removed"],
  },
  {
    key: "activity",
    label: "Activity",
    multi: false,
    options: [
      "Near work",
      "Reading (book / paper)",
      "Mid-distance",
      "Distance / outdoor view",
      "Walking",
      "Driving",
      "Sport / exercise",
      "Eating",
      "Other",
    ],
  },
] as const;

export type ChipKey = (typeof CHIP_DIMENSIONS)[number]["key"];

// Screen/device labels can hold multiple values. These helpers normalize both
// the current array shape and the legacy single-string shape from older
// entries, so display, export, and matching all behave consistently.

type ScreenValue = string | string[] | undefined | null;

export function screenList(screen: ScreenValue): string[] {
  if (Array.isArray(screen)) return screen.filter(Boolean);
  if (typeof screen === "string" && screen) return [screen];
  return [];
}

/** Human-readable summary, e.g. "Phone + Laptop" or "No screen". */
export function screenDisplay(screen: ScreenValue): string {
  const all = screenList(screen);
  if (all.length === 0) return "";
  const devices = all.filter((s) => s !== "None");
  if (devices.length === 0) return "No screen";
  return devices.join(" + ");
}

/** CSV cell — devices joined with "|" (no commas, so one clean column). */
export function screenCsv(screen: ScreenValue): string {
  return screenList(screen).join("|");
}
