import "./miniworld.css";
import { connectSocket } from "../../lib/socket";

interface MiniWorldNet {
  send: (data: string) => void;
  onMessage: (handler: (message: unknown) => void) => void;
}

const socket = connectSocket();

const net: MiniWorldNet = {
  send: (data) => {
    try {
      const msg = JSON.parse(data) as { type?: string; zone?: string };
      if (msg.type === "focus_zone" && typeof msg.zone === "string") {
        void fetch(`/api/miniworld/camera/focus/${encodeURIComponent(msg.zone)}`, {
          method: "POST",
          headers: { "x-vlg-csrf": "1" },
        });
      }
    } catch {
      /* bỏ qua message không hợp lệ */
    }
  },
  onMessage: (handler) => {
    socket.on("miniworld:message", handler);
  },
};

(window as unknown as { __miniworldNet?: MiniWorldNet }).__miniworldNet = net;

// game.js tự khởi động khi được nạp; adapter phải sẵn sàng trước đó.
void import("./js/game.js");
