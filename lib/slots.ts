// Bookable start times (Los Angeles time), shared by the booking form, the
// availability endpoint and Olga's "propose another time" form.
//
// A treatment occupies `duration` minutes, so the offered starts depend on the
// selected service: the grid runs from DAY_START to DAY_END in
// SLOT_STEP_MINUTES steps and keeps only the starts where the whole treatment
// still fits the working day (start + duration ≤ DAY_END).
import { MEETING_MINUTES } from "./time";

export const DAY_START = "10:00";
export const DAY_END = "18:00";
export const SLOT_STEP_MINUTES = 30;

// "10:30" → 630 (minutes since midnight).
export function clockToMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

// 630 → "10:30" (wraps around midnight like addMinutesToClock).
export function minutesToClock(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

// Every valid start time for a treatment of `duration` minutes.
export function slotsForDuration(duration: number): string[] {
  const dayStart = clockToMinutes(DAY_START);
  const dayEnd = clockToMinutes(DAY_END);
  const slots: string[] = [];
  for (let minutes = dayStart; minutes + duration <= dayEnd; minutes += SLOT_STEP_MINUTES) {
    slots.push(minutesToClock(minutes));
  }
  return slots;
}

// True when a treatment of `duration` minutes starting at `time` fits the
// working day (DAY_START–DAY_END, end inclusive).
export function fitsWorkingDay(time: string, duration: number): boolean {
  const start = clockToMinutes(time);
  return start >= clockToMinutes(DAY_START) && start + duration <= clockToMinutes(DAY_END);
}

// The default one-hour grid — used when no treatment is known yet (the
// availability endpoint fallback).
export const TIME_SLOTS = slotsForDuration(MEETING_MINUTES);
