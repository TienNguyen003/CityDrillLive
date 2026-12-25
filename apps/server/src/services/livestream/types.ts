import type { ConnectionStatus, LivestreamEvent, LivestreamProvider } from "@vlg/shared";

export interface AdapterCallbacks {
  onEvent: (event: LivestreamEvent) => void;
  onStatus: (status: ConnectionStatus, detail?: string) => void;
  onError: (message: string) => void;
}

export interface LivestreamAdapter {
  readonly provider: LivestreamProvider;
  readonly label: string;
  start(): void;
  stop(): void;
}

export interface BridgeMessage {
  type?: string;
  event?: unknown;
  [key: string]: unknown;
}
