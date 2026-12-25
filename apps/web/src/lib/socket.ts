import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export const getSocket = (token?: string): Socket => {
  if (!socket) {
    socket = io({
      autoConnect: false,
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
    });
  }
  return socket;
};

export const connectSocket = (token?: string): Socket => {
  const s = getSocket(token);
  if (token) s.auth = { token };
  if (!s.connected) s.connect();
  return s;
};

export const disconnectSocket = (): void => {
  socket?.disconnect();
};

/** Đăng ký sự kiện socket với handler luôn là bản mới nhất (không đăng ký lại mỗi render). */
export const useSocketEvent = <T,>(eventName: string, handler: (payload: T) => void, token?: string): void => {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = connectSocket(token);
    const fn = (payload: T) => ref.current(payload);
    s.on(eventName, fn);
    return () => {
      s.off(eventName, fn);
    };
  }, [eventName, token]);
};
