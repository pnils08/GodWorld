'use strict';
/**
 * scripts/seatWake.js — a council seat's work wake (pipeline.110 Task 11, cut 1).
 * Spec: output/engine-sheet/2026-12-01-t11/d5-seat-build-spec.md.
 *
 * SEAT_LIVE is the switch. It ships EMPTY: no seat wakes on this template until the builder names one, and every
 * shared path (the move gate, the tool loop, workerAsk, the Thursday pack, the floor, runDatawake) behaves as before
 * for every caller while it is empty.
 */

// The seats that wake on this template. Empty in cut 1 — COUNCIL-D5 goes in only on the builder's word.
const SEAT_LIVE = new Set();
const isSeatLive = (officeId) => SEAT_LIVE.has(String(officeId || ''));

module.exports = { SEAT_LIVE, isSeatLive };
