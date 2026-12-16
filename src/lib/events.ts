import { EventEmitter } from "node:events";
import type { ClickRecord, DashboardStats } from "@/lib/db";

export interface ClickBroadcastPayload {
  click: ClickRecord;
  stats: DashboardStats;
}

declare global {
  var __trackerEvents: EventEmitter | undefined;
}

function getEmitter(): EventEmitter {
  if (!globalThis.__trackerEvents) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalThis.__trackerEvents = emitter;
  }
  return globalThis.__trackerEvents;
}

export function emitClickEvent(payload: ClickBroadcastPayload): void {
  getEmitter().emit("click", payload);
}

export function subscribeClickEvents(
  listener: (payload: ClickBroadcastPayload) => void
): () => void {
  const emitter = getEmitter();
  emitter.on("click", listener);
  return () => {
    emitter.off("click", listener);
  };
}
