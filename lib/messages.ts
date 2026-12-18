// Client-facing booking copy shared by the server: SMS / Instagram message
// templates (delivered from Olga's iPhone via the outbox) and the public
// booking status page. Same `Localized` shape as the `copy` object in
// app/page.tsx.

export type Language = "ru" | "en";
export type Localized = { ru: string; en: string };

export const PRACTICE_NAME = "OZ SPA";
// The practice's street address — shown on the booking page, in confirm /
// proposal messages, and as the calendar-event location. Addresses are not
// translated, so one string serves both languages.
export const ADDRESS = "22122 Sherman Way #104, Canoga Park, CA 91303, USA";
// Google Maps search link for the address (no API key needed).
export const ADDRESS_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`;

export function pickLanguage(value: unknown): Language {
  return value === "en" ? "en" : "ru";
}

// "2026-11-02" + "10:00" -> "пн, 2 ноября, 10:00" / "Mon, 2 November, 10:00".
// An empty time (a Saturday by-request booking) formats as the day alone.
export function formatSlot(date: string, time: string, language: Language): string {
  const day = new Date(`${date}T00:00:00Z`).toLocaleDateString(
    language === "ru" ? "ru-RU" : "en-GB",
    { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" },
  );
  return time ? `${day}, ${time}` : day;
}

// Rough time-of-day a client prefers for a Saturday by-request booking.
export type PreferredWindow = "morning" | "afternoon" | "evening";

export const WINDOW_LABELS: Record<PreferredWindow, Localized> = {
  morning: { ru: "утро", en: "morning" },
  afternoon: { ru: "день", en: "afternoon" },
  evening: { ru: "вечер", en: "evening" },
};

// A by-request day: "сб, 2 ноября · по запросу (утро)" /
// "Sat, 2 November · by request (morning)". The window is optional.
export function formatByRequestDay(
  date: string,
  window: PreferredWindow | "",
  language: Language,
): string {
  const day = formatSlot(date, "", language);
  const byRequest = language === "ru" ? "по запросу" : "by request";
  const suffix = window ? ` (${WINDOW_LABELS[window][language]})` : "";
  return `${day} · ${byRequest}${suffix}`;
}

export type ClientMessageKind = "confirmed" | "proposed" | "declined";

export type ClientMessageInput = {
  name: string;
  language: Language;
  slot: string; // formatted, e.g. formatSlot(...)
  previousSlot?: string; // the originally requested slot (proposals)
  url: string; // the client's booking page / site link
};

// Plain-text message for SMS / Instagram DM.
export function clientMessageText(
  kind: ClientMessageKind,
  input: ClientMessageInput,
): string {
  const { name, language, slot, previousSlot, url } = input;
  if (language === "en") {
    if (kind === "confirmed") {
      return `Hi ${name}! Olga (${PRACTICE_NAME}) confirmed your visit: ${slot}, ${ADDRESS}. Details and add to calendar: ${url}`;
    }
    if (kind === "proposed") {
      // No previousSlot: a by-request booking had no fixed time to reject.
      return previousSlot
        ? `Hi ${name}! Unfortunately ${previousSlot} doesn't work. Olga (${PRACTICE_NAME}) suggests ${slot}. Please accept or decline here: ${url}`
        : `Hi ${name}! Olga (${PRACTICE_NAME}) suggests a time for your request: ${slot}. Please accept or decline here: ${url}`;
    }
    return `Hi ${name}! Unfortunately Olga (${PRACTICE_NAME}) can't see you at ${slot}. You're welcome to pick another time: ${url}`;
  }
  if (kind === "confirmed") {
    return `Здравствуйте, ${name}! Ольга (${PRACTICE_NAME}) подтвердила вашу запись: ${slot}, ${ADDRESS}. Детали добавить в календарь: ${url}`;
  }
  if (kind === "proposed") {
    // Без previousSlot: у заявки «по запросу» не было фиксированного времени.
    return previousSlot
      ? `Здравствуйте, ${name}! К сожалению, ${previousSlot} не получится. Ольга (${PRACTICE_NAME}) предлагает ${slot}. Подтвердите или отклоните: ${url}`
      : `Здравствуйте, ${name}! Ольга (${PRACTICE_NAME}) предлагает время для вашей заявки: ${slot}. Подтвердите или отклоните: ${url}`;
  }
  return `Здравствуйте, ${name}! К сожалению, Ольга (${PRACTICE_NAME}) не сможет принять вас ${slot}. Вы можете выбрать другое время: ${url}`;
}

// Public booking status page (/booking/view).
export const viewCopy = {
  title: { ru: "Ваша запись", en: "Your booking" },
  service: { ru: "Услуга", en: "Service" },
  when: { ru: "Когда", en: "When" },
  where: { ru: "Где", en: "Where" },
  notFound: {
    ru: "Запись не найдена или ссылка устарела.",
    en: "Booking not found or the link has expired.",
  },
  unavailable: {
    ru: "Сервис временно недоступен. Попробуйте позже.",
    en: "The service is temporarily unavailable. Please try again later.",
  },
  pending: {
    ru: "Заявка ожидает подтверждения Ольги.",
    en: "Your request is waiting for Olga's confirmation.",
  },
  pendingByRequest: {
    ru: "Ольга рассмотрит заявку и предложит время.",
    en: "Olga will review your request and suggest a time.",
  },
  proposedLead: {
    ru: "Выбранное время не получилось. Ольга предлагает другое:",
    en: "The requested time doesn't work. Olga suggests another one:",
  },
  proposedLeadByRequest: {
    ru: "Ольга предлагает время для вашей заявки:",
    en: "Olga suggests a time for your request:",
  },
  requested: { ru: "Вы выбирали", en: "You requested" },
  accept: { ru: "Принять время", en: "Accept this time" },
  decline: { ru: "Отказаться", en: "Decline" },
  proposalExpired: {
    ru: "Срок ответа на предложение истёк — пожалуйста, оставьте новую заявку на сайте.",
    en: "This proposal has expired — please send a new request on the website.",
  },
  confirmed: { ru: "Запись подтверждена.", en: "Your visit is confirmed." },
  addGoogle: { ru: "Google Calendar", en: "Google Calendar" },
  addApple: { ru: "Apple Calendar (.ics)", en: "Apple Calendar (.ics)" },
  declined: {
    ru: "К сожалению, Ольга не сможет принять вас в это время.",
    en: "Unfortunately Olga can't see you at this time.",
  },
  cancelled: {
    ru: "Вы отказались от предложенного времени. Ольга получила ваш ответ.",
    en: "You declined the proposed time. Olga has been notified.",
  },
  bookAgain: { ru: "Выбрать другое время", en: "Choose another time" },
  doneAccepted: {
    ru: "Спасибо! Время подтверждено.",
    en: "Thank you! The time is confirmed.",
  },
  doneDeclined: { ru: "Ответ отправлен.", en: "Your answer has been sent." },
  errorSlotTaken: {
    ru: "Это время уже занято. Ольга свяжется с вами.",
    en: "This time has just been taken. Olga will get in touch.",
  },
  errorGeneric: {
    ru: "Не удалось выполнить действие. Попробуйте ещё раз.",
    en: "Something went wrong. Please try again.",
  },
} satisfies Record<string, Localized>;
