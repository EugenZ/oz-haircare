// Booking emails + calendar invites.
//
// This module is intentionally dependency-free and safe to run anywhere: when no
// email backend is configured (local dev, tests) `sendEmail` returns
// `{ attempted: false }` instead of throwing, so the booking form still works.
//
// Email delivery targets Resend's JSON API (EMAIL_API_URL, by default
// https://api.resend.com/emails): `{ from, to, subject, html, text,
// attachments: [{ filename, content }] }` with base64 attachment content and an
// optional `Authorization: Bearer <EMAIL_API_KEY>`. Any REST backend accepting
// the same envelope works.
//
// Calendar invites never depend on OAuth: the client gets a Google Calendar
// "add to calendar" link plus an .ics file (attached, and downloadable from the
// booking page for Apple Calendar). Times are written in UTC so every calendar
// shows the Los Angeles slot correctly.

import { ADDRESS, formatByRequestDay, formatSlot, type Language, type PreferredWindow } from "./messages";
import { formatDuration, serviceMinutes } from "./services";
import { addMinutesToClock, MEETING_MINUTES, utcStamp, zonedToUtc } from "./time";

export type { Language } from "./messages";

export type BookingPayload = {
  id?: number;
  name: string;
  contact: string;
  contactType?: "phone" | "instagram" | "";
  contactNormalized?: string; // E.164 phone or bare Instagram handle
  email?: string;
  date: string; // "YYYY-MM-DD"
  time: string; // "HH:MM"; "" for a Saturday by-request booking
  preferredWindow?: PreferredWindow | "";
  service?: string;
  message?: string;
  language?: Language;
};

export type BookingInvite = {
  title: string;
  start: string; // "YYYY-MM-DDTHH:MM:00" (naive Los Angeles time)
  end: string; // "YYYY-MM-DDTHH:MM:00" (naive Los Angeles time)
  location?: string;
  description?: string;
  calendarUrl: string;
};

export type EmailBackendConfig = {
  apiUrl?: string;
  apiKey?: string;
  notifyEmail?: string; // the practice's "meeting" mailbox
  fromEmail?: string;
  alertEmail?: string; // technical alerts (failed saves); optional
};

export type EmailAttachment = { filename: string; content: string }; // base64
export type EmailContent = { subject: string; html: string; attachments?: EmailAttachment[] };
export type EmailMessage = EmailContent & { to: string };

export type SendResult = {
  attempted: boolean;
  ok: boolean;
  error?: string;
};

// Build start/end datetimes from the chosen day + slot + treatment duration
// (default one hour when the caller doesn't know it).
export function toEventDates(
  date: string,
  time: string,
  minutes: number = MEETING_MINUTES,
): { start: string; end: string } {
  const end = addMinutesToClock(time, minutes);
  return { start: `${date}T${time}:00`, end: `${date}T${end}:00` };
}

// "2026-11-02T10:00:00" (Los Angeles) -> "20261102T180000Z"
function instantStamp(localIso: string): string {
  const [date, clock = "00:00"] = localIso.split("T");
  return utcStamp(zonedToUtc(date, clock.slice(0, 5)));
}

// Google Calendar "add to calendar" link for the meeting.
export function buildCalendarInviteUrl(invite: BookingInvite): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: invite.title,
    dates: `${instantStamp(invite.start)}/${instantStamp(invite.end)}`,
  });
  if (invite.location) params.set("location", invite.location);
  if (invite.description) params.set("details", invite.description);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcs(value: string): string {
  return value.replace(/([,;\\])/g, "\\$1").replace(/\r?\n/g, "\\n");
}

// RFC 5545 line folding: at most 75 octets per line, continuation lines start
// with a space. Folds on code-point boundaries so UTF-8 text stays intact.
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const chunks: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = chunks.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      chunks.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  chunks.push(current);
  return chunks.join("\r\n ");
}

// A minimal, valid .ics file for the meeting (UTC times, METHOD:PUBLISH so
// Apple / Google / Outlook import it as a regular event).
export function buildIcs(
  invite: BookingInvite,
  uid?: string,
  options: { url?: string } = {},
): string {
  const stamp = utcStamp(new Date());
  const uidSafe = uid ? uid.replace(/[^A-Za-z0-9._-]/g, "-") : "booking";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OZ SPA//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uidSafe}@oz-spa`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${instantStamp(invite.start)}`,
    `DTEND:${instantStamp(invite.end)}`,
    `SUMMARY:${escapeIcs(invite.title)}`,
  ];
  if (invite.location) lines.push(`LOCATION:${escapeIcs(invite.location)}`);
  if (invite.description) lines.push(`DESCRIPTION:${escapeIcs(invite.description)}`);
  if (options.url) lines.push(`URL:${options.url}`);
  lines.push("STATUS:CONFIRMED", "END:VEVENT", "END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n");
}

export function buildInviteFromPayload(
  payload: BookingPayload,
  fallbackTitle?: string,
): BookingInvite {
  const lang = payload.language ?? "ru";
  const service =
    payload.service?.trim() ||
    fallbackTitle ||
    (lang === "en" ? "Consultation" : "Запись на встречу");
  // The calendar event / .ics lasts as long as the chosen treatment
  // (lib/services.ts); unknown labels fall back to one hour.
  const minutes = serviceMinutes(service);
  const { start, end } = toEventDates(payload.date, payload.time, minutes);
  const title = `OZ SPA · ${service}`;
  const description = [
    `${lang === "ru" ? "Клиент" : "Client"}: ${payload.name}`,
    `${lang === "ru" ? "Контакт" : "Contact"}: ${payload.contact}${
      payload.email ? ` (${payload.email})` : ""
    }`,
    `${lang === "ru" ? "Услуга" : "Service"}: ${service}`,
    `${lang === "ru" ? "Длительность" : "Duration"}: ${formatDuration(minutes, lang)}`,
    `${lang === "ru" ? "Сообщение" : "Message"}: ${payload.message?.trim() || "—"}`,
  ].join("\n");
  const location = ADDRESS;
  const calendarUrl = buildCalendarInviteUrl({
    title,
    start,
    end,
    location,
    description,
    calendarUrl: "",
  });
  return { title, start, end, location, description, calendarUrl };
}

export function toBase64(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function esc(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function link(href: string, label: string): string {
  return `<a href="${esc(href)}" style="color:#c66d4e">${esc(label)}</a>`;
}

function contactLabel(payload: BookingPayload): string {
  const kind =
    payload.contactType === "instagram"
      ? "Instagram"
      : payload.contactType === "phone"
        ? "Телефон / Phone"
        : "Контакт / Contact";
  return `${kind}: ${payload.contact}${payload.email ? ` · ${payload.email}` : ""}`;
}

// The chosen slot, or the by-request day (+ preferred window) when no fixed
// time exists yet.
function payloadSlot(payload: BookingPayload, lang: Language): string {
  return payload.time
    ? formatSlot(payload.date, payload.time, lang)
    : formatByRequestDay(payload.date, payload.preferredWindow ?? "", lang);
}

function detailsTable(payload: BookingPayload): string {
  const rows: [string, string][] = [
    ["Клиент / Client", payload.name],
    ["Контакт / Contact", contactLabel(payload)],
    ["Услуга / Service", payload.service || "—"],
    ["Дата / Date", payloadSlot(payload, "ru")],
  ];
  const body = rows
    .map(
      ([k, v]) =>
        `<tr><td style="color:#8a8a8a;padding:6px 12px 6px 0">${k}</td><td style="padding:6px 0">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<table style="font-family:sans-serif">${body}</table>${
    payload.message
      ? `<p style="margin-top:12px"><strong>Сообщение / Message:</strong> ${esc(payload.message)}</p>`
      : ""
  }`;
}

const footer = `<p style="color:#8a8a8a;font-size:12px;margin-top:20px">OZ SPA · Запись на встречу / booking</p>`;

// One-tap ways to reach the client straight from the email.
function directContactLinks(payload: BookingPayload): string[] {
  const links: string[] = [];
  const normalized = payload.contactNormalized?.trim();
  if (payload.contactType === "phone" && normalized) {
    links.push(link(`tel:${normalized}`, `Позвонить / Call ${normalized}`));
    links.push(link(`sms:${normalized}`, "Написать SMS / Text"));
  } else if (payload.contactType === "instagram" && normalized) {
    links.push(
      link(`https://ig.me/m/${encodeURIComponent(normalized)}`, `Написать в Instagram / Message @${normalized}`),
    );
  }
  if (payload.email) links.push(link(`mailto:${payload.email}`, `Написать на email / Email ${payload.email}`));
  return links;
}

// Olga: a new request with the link to confirm / decline / propose. Without a
// manage link (the request could not be saved) the email is self-sufficient:
// everything Olga needs to reach the client and block the time herself.
export function practitionerRequestEmail(
  payload: BookingPayload,
  options: { manageUrl?: string },
): EmailContent {
  const slot = payloadSlot(payload, "ru");
  if (!options.manageUrl) {
    const actions = [
      ...directContactLinks(payload),
      // A by-request booking has no time yet — nothing to add to the calendar.
      ...(payload.time
        ? [link(buildInviteFromPayload(payload).calendarUrl, "Добавить в мой календарь / Add to my calendar")]
        : []),
    ];
    return {
      subject: `Новая заявка — свяжитесь с клиентом сами · ${payload.name} · ${slot}`,
      html: `<p>Новая заявка на встречу.</p>
<p style="color:#b3412e"><strong>Заявка пришла, но не сохранилась в системе из-за технической ошибки.</strong> Кнопки «Подтвердить» не будет, автоматическое подтверждение и SMS не сработают — свяжитесь с клиентом напрямую и, если время подходит, добавьте встречу в свой календарь.</p>
<p style="color:#8a8a8a;font-size:12px">The request arrived but could not be saved because of a technical error. Automatic confirmation and SMS won't work — please contact the client directly and add the meeting to your calendar.</p>
${detailsTable(payload)}
<p style="margin-top:16px;line-height:2">${actions.join("<br>")}</p>${footer}`,
    };
  }
  return {
    subject: `Новая заявка · ${payload.name} · ${slot}`,
    html: `<p>Новая заявка на встречу${payload.id ? ` #${payload.id}` : ""}.</p>${detailsTable(payload)}
<p style="margin-top:16px">${link(options.manageUrl, "Подтвердить, отклонить или предложить другое время →")}</p>
<p style="color:#8a8a8a;font-size:12px">${
      payload.time
        ? "Событие в календаре создаётся только после подтверждения."
        : "Заявка «по запросу» без фиксированного времени — предложите клиенту конкретное время."
    }</p>${footer}`,
  };
}

// Site admin (ADMIN_ALERT_EMAIL): a booking request could not be saved.
export function adminSaveFailedEmail(
  payload: BookingPayload,
  failure: { kind: string; code?: string; message: string },
): EmailContent {
  const slot = payloadSlot(payload, "ru");
  const hint =
    failure.kind === "not_configured"
      ? "DATABASE_URL (or PGUSER/PGHOST/PGPASSWORD) is not set for the Worker."
      : failure.code === "42703" || failure.code === "42P01"
        ? "The schema is behind the code: apply the pending drizzle/*.sql migrations."
        : "See the Worker logs for [bookings] entries.";
  return {
    subject: `[OZ SPA] Booking not saved: ${failure.code ?? failure.kind}`,
    html: `<p>A booking request for ${esc(slot)} could not be saved. Olga was emailed the client details to follow up by hand.</p>
<table style="font-family:monospace">
<tr><td style="padding:4px 12px 4px 0">kind</td><td>${esc(failure.kind)}</td></tr>
<tr><td style="padding:4px 12px 4px 0">code</td><td>${esc(failure.code ?? "—")}</td></tr>
<tr><td style="padding:4px 12px 4px 0">message</td><td>${esc(failure.message)}</td></tr>
</table>
<p>${esc(hint)}</p>${footer}`,
  };
}

// Olga: the client answered her proposal.
export function practitionerResponseEmail(
  payload: BookingPayload,
  accepted: boolean,
): EmailContent {
  const slot = payloadSlot(payload, "ru");
  return {
    subject: accepted
      ? `Клиент принял время · ${payload.name} · ${slot}`
      : `Клиент отказался от предложенного времени · ${payload.name}`,
    html: `<p>${
      accepted
        ? `Клиент принял предложенное время — ${esc(slot)}. Событие добавлено в календарь.`
        : `Клиент отказался от предложенного времени (${esc(slot)}). Заявка закрыта.`
    }</p>${detailsTable(payload)}${footer}`,
  };
}

// Client: request received (sent right after submission, no calendar file yet).
export function clientReceivedEmail(payload: BookingPayload, siteUrl?: string): EmailContent {
  const lang = payload.language ?? "ru";
  const slot = payloadSlot(payload, lang);
  const home = siteUrl ? `<p style="margin-top:16px">${link(siteUrl, siteUrl)}</p>` : "";
  const next = payload.time
    ? lang === "en"
      ? "Olga will check the time and confirm your visit. You'll get the confirmation with a calendar invite."
      : "Ольга проверит время и подтвердит запись — вы получите подтверждение с приглашением в календарь."
    : lang === "en"
      ? "Olga will suggest a time for your request. Once you accept it, you'll get the confirmation with a calendar invite."
      : "Ольга предложит время для вашей заявки. После подтверждения вы получите приглашение в календарь.";
  return lang === "en"
    ? {
        subject: `Request received · OZ SPA · ${slot}`,
        html: `<p>Thank you, ${esc(payload.name)}! Your request has been received.</p>
          <p>${esc(slot)} · ${esc(ADDRESS)}</p>
          <p>${next}</p>${home}`,
      }
    : {
        subject: `Заявка получена · OZ SPA · ${slot}`,
        html: `<p>Спасибо, ${esc(payload.name)}! Ваша заявка получена.</p>
          <p>${esc(slot)} · ${esc(ADDRESS)}</p>
          <p>${next}</p>${home}`,
      };
}

// Client: confirmed, with the .ics attached plus Google / Apple calendar links.
export function clientConfirmedEmail(
  payload: BookingPayload,
  links: { viewUrl: string; googleUrl: string; icsUrl: string },
  ics: string,
): EmailContent {
  const lang = payload.language ?? "ru";
  const slot = formatSlot(payload.date, payload.time, lang);
  const attachments = [{ filename: "oz-spa-booking.ics", content: toBase64(ics) }];
  const calendars = `<p style="margin-top:16px">${link(links.googleUrl, "Google Calendar")} · ${link(
    links.icsUrl,
    "Apple Calendar (.ics)",
  )}</p>`;
  return lang === "en"
    ? {
        subject: `Visit confirmed · OZ SPA · ${slot}`,
        html: `<p>${esc(payload.name)}, your visit is confirmed.</p>
          <p><strong>${esc(slot)}</strong> · ${esc(ADDRESS)}</p>
          ${calendars}
          <p style="color:#8a8a8a;font-size:12px">The invite is also attached (.ics). Booking details: ${link(links.viewUrl, links.viewUrl)}</p>`,
        attachments,
      }
    : {
        subject: `Запись подтверждена · OZ SPA · ${slot}`,
        html: `<p>${esc(payload.name)}, ваша запись подтверждена.</p>
          <p><strong>${esc(slot)}</strong> · ${esc(ADDRESS)}</p>
          ${calendars}
          <p style="color:#8a8a8a;font-size:12px">Приглашение также во вложении (.ics). Детали записи: ${link(links.viewUrl, links.viewUrl)}</p>`,
        attachments,
      };
}

// Client: Olga proposes another time; accept / decline on the booking page.
export function clientProposalEmail(
  payload: BookingPayload,
  proposed: { date: string; time: string },
  viewUrl: string,
): EmailContent {
  const lang = payload.language ?? "ru";
  const requested = payloadSlot(payload, lang);
  const slot = formatSlot(proposed.date, proposed.time, lang);
  // A by-request booking had no fixed time, so nothing "doesn't work".
  const lead = payload.time
    ? lang === "en"
      ? `${esc(payload.name)}, unfortunately ${esc(requested)} doesn't work.`
      : `${esc(payload.name)}, к сожалению, ${esc(requested)} не получится.`
    : lang === "en"
      ? `${esc(payload.name)}, Olga has reviewed your request.`
      : `${esc(payload.name)}, Ольга рассмотрела вашу заявку.`;
  return lang === "en"
    ? {
        subject: `New time suggested · OZ SPA · ${slot}`,
        html: `<p>${lead}</p>
          <p>Olga suggests <strong>${esc(slot)}</strong> · ${esc(ADDRESS)}.</p>
          <p style="margin-top:16px">${link(viewUrl, "Accept or decline →")}</p>`,
      }
    : {
        subject: `Предложено другое время · OZ SPA · ${slot}`,
        html: `<p>${lead}</p>
          <p>Ольга предлагает <strong>${esc(slot)}</strong> · ${esc(ADDRESS)}.</p>
          <p style="margin-top:16px">${link(viewUrl, "Принять или отказаться →")}</p>`,
      };
}

// Client: Olga declined the request.
export function clientDeclinedEmail(payload: BookingPayload, bookAgainUrl: string): EmailContent {
  const lang = payload.language ?? "ru";
  const slot = payloadSlot(payload, lang);
  return lang === "en"
    ? {
        subject: `Booking update · OZ SPA`,
        html: `<p>${esc(payload.name)}, unfortunately Olga can't see you at ${esc(slot)}.</p>
          <p style="margin-top:16px">${link(bookAgainUrl, "Choose another time →")}</p>`,
      }
    : {
        subject: `Запись · OZ SPA`,
        html: `<p>${esc(payload.name)}, к сожалению, Ольга не сможет принять вас ${esc(slot)}.</p>
          <p style="margin-top:16px">${link(bookAgainUrl, "Выбрать другое время →")}</p>`,
      };
}

// Send one email through the configured REST backend. Best-effort: a failure
// is reported in the result but never throws.
export async function sendEmail(
  config: EmailBackendConfig,
  message: EmailMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  if (!config.apiUrl || !message.to) return { attempted: false, ok: true };
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (config.apiKey) headers["authorization"] = `Bearer ${config.apiKey}`;
  try {
    const res = await fetchImpl(config.apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        from: config.fromEmail ?? "OZ SPA <booking@oz-spa.example>",
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        ...(message.attachments?.length ? { attachments: message.attachments } : {}),
      }),
    });
    return res.ok
      ? { attempted: true, ok: true }
      : { attempted: true, ok: false, error: `status ${res.status}` };
  } catch (error) {
    return {
      attempted: true,
      ok: false,
      error: error instanceof Error ? error.message : "unknown error",
    };
  }
}
