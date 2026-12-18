// The practice's treatment catalog: the labels shown in the booking form
// (RU/EN, same strings that are stored in `bookings.service`) and how long each
// treatment takes. One source of truth for the client form, the availability
// checks, the confirmation flow and the calendar events / .ics invites.
import type { Language, Localized } from "./messages";

export type Treatment = {
  id: string;
  title: Localized;
  minutes: number;
  // "Пока не знаю" has no fixed duration — it falls back to the default and
  // shows no duration in the picker.
  hideDuration?: boolean;
};

// Treatments shorter than an hour still need a sensible default for unknown or
// missing labels (the API accepts any `service` string, and older rows may
// carry labels that are no longer listed).
export const DEFAULT_SERVICE_MINUTES = 60;

export const SERVICES: Treatment[] = [
  { id: "diagnosis", title: { ru: "Диагностика кожи головы и волос", en: "Scalp and hair diagnosis" }, minutes: 60 },
  { id: "home-care", title: { ru: "Подбор домашнего ухода", en: "Home care routine" }, minutes: 30 },
  { id: "detox", title: { ru: "Детокс кожи головы и балансирующий ритуал", en: "Scalp detox and balancing ritual" }, minutes: 90 },
  { id: "full-ritual", title: { ru: "Полный ритуал восстановления волос", en: "Full hair restoration ritual" }, minutes: 180 },
  { id: "basic-restoration", title: { ru: "Базовое восстановление", en: "Basic restoration" }, minutes: 120 },
  { id: "color-basic", title: { ru: "Окрашивание в один тон + базовый уход", en: "Single-tone colour and basic care" }, minutes: 240 },
  { id: "color-full", title: { ru: "Окрашивание в один тон + полное восстановление", en: "Single-tone colour and full restoration" }, minutes: 240 },
  { id: "wash-style", title: { ru: "Мытьё и укладка по типу волос", en: "Wash and style" }, minutes: 90 },
  { id: "trim", title: { ru: "Подравнивание кончиков", en: "Trim" }, minutes: 30 },
  { id: "styling", title: { ru: "Укладка", en: "Styling" }, minutes: 90 },
  { id: "unsure", title: { ru: "Пока не знаю", en: "Not sure yet" }, minutes: DEFAULT_SERVICE_MINUTES, hideDuration: true },
];

// Match a stored / submitted label against the catalog. Exact match only
// (modulo case, "ё"→"е" and whitespace), so "Диагностика" never silently turns
// into "Диагностика кожи головы и волос"; unknown labels use the default hour.
function normalize(value: string): string {
  return value.replace(/ё/g, "е").replace(/Ё/g, "Е").replace(/\s+/g, " ").trim().toLowerCase();
}

export function findService(label: string): Treatment | null {
  const needle = normalize(label);
  if (!needle) return null;
  return SERVICES.find((service) =>
    normalize(service.title.ru) === needle || normalize(service.title.en) === needle,
  ) ?? null;
}

// Duration in minutes for a service label; unknown or empty → default hour.
export function serviceMinutes(label: string): number {
  return findService(label)?.minutes ?? DEFAULT_SERVICE_MINUTES;
}

// "90" → "1,5 ч" / "1.5 hrs"; used as a suffix in the booking form and next to
// the service on the manage / view pages.
export function formatDuration(minutes: number, language: Language): string {
  if (minutes < 60) return language === "ru" ? `${minutes} мин` : `${minutes} min`;
  const hours = minutes / 60;
  if (language === "ru") return `${String(hours).replace(".", ",")} ч`;
  return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
}
