// GET /api/bookings/availability?date=YYYY-MM-DD&slots=10:00,11:00,…&minutes=180
//
// Returns which of the offered time slots are already taken: busy on the
// practice's Google Calendar (Olya's "primary", via `events.list`) or held by a
// confirmed booking in the database. Each slot is treated as a block of
// `minutes` (the selected treatment's duration, one hour by default) and is
// taken when that block overlaps anything booked. Pending requests do not
// block a slot. The booking form calls this when a date + treatment are chosen
// and disables the taken slots.
//
// Fail-open: when Google / the database is not configured or the lookup fails
// transiently we return what we know, so a hiccup never blocks a booking.
import { confirmedIntervalsForDay } from "@/lib/bookings";
import { googleConfig } from "@/lib/env";
import { fetchBusySlotsForDay } from "@/lib/google";
import { clockToMinutes, TIME_SLOTS } from "@/lib/slots";
import { isValidDate, MEETING_MINUTES } from "@/lib/time";

function parseSlots(raw: string | null): string[] {
  if (!raw) return TIME_SLOTS;
  const list = raw
    .split(",")
    .map((slot) => slot.trim())
    .filter(Boolean);
  return list.length ? list : TIME_SLOTS;
}

// Duration of the selected treatment in minutes; missing or nonsensical values
// fall back to the default one-hour meeting.
function parseMinutes(raw: string | null): number {
  const value = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(value) || value < 30 || value > 1440) return MEETING_MINUTES;
  return value;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const date = url.searchParams.get("date")?.trim() ?? "";
  const slots = parseSlots(url.searchParams.get("slots"));
  const minutes = parseMinutes(url.searchParams.get("minutes"));

  if (!isValidDate(date)) {
    return Response.json(
      { ok: false, busy: [], error: "invalid date" },
      { status: 400 },
    );
  }

  const [result, confirmed] = await Promise.all([
    fetchBusySlotsForDay(date, slots, googleConfig(), fetch, minutes),
    confirmedIntervalsForDay(date),
  ]);
  const booked = slots.filter((slot) => {
    const start = clockToMinutes(slot);
    const end = start + minutes;
    return confirmed.some((bookedSlot) => bookedSlot.start < end && start < bookedSlot.end);
  });

  if (!result.attempted) {
    // Google is not configured — only confirmed bookings can be checked.
    return Response.json({ ok: true, busy: booked, minutes, configured: false });
  }
  if (!result.ok) {
    // Best-effort: don't block the form on a transient calendar/authorization
    // error; the form just shows every slot that isn't booked as available.
    console.warn("[availability] calendar lookup failed:", result.error);
    return Response.json(
      { ok: false, busy: booked, minutes, configured: true, error: result.error },
      { status: 200 },
    );
  }

  const busy = [...new Set([...result.busy, ...booked])];
  return Response.json({ ok: true, busy, minutes, configured: true });
}
