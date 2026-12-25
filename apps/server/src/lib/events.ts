import { EventEmitter } from "node:events";
import { randomId, SOCKET_EVENTS } from "@vlg/shared";

/**
 * Trung tâm sự kiện nội bộ. app.ts nối nó với Socket.IO; các engine chỉ phát sự kiện
 * và không biết gì về tầng truyền tải.
 */
class GameEventHub extends EventEmitter {
  emitEvent<T>(name: string, payload: T): void {
    this.emit("game", { name, payload, ts: Date.now() });
  }

  subscribe(listener: (event: { name: string; payload: unknown; ts: number }) => void): () => void {
    const handler = (event: { name: string; payload: unknown; ts: number }) => listener(event);
    this.on("game", handler);
    return () => this.off("game", handler);
  }
}

export const gameEvents = new GameEventHub();
export const EVENT = SOCKET_EVENTS;

export const eventId = (prefix = "evt"): string => randomId(prefix);
