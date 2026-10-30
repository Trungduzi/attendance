// src/services/socket.ts
import type { IMessage, StompHeaders, StompSubscription } from "@stomp/stompjs";
import { Client } from "@stomp/stompjs";

const SOCKET_URL_FALLBACK = (() => {
  const base = (import.meta.env.VITE_BASE_BE as string) || "http://localhost:8080/api";
  // http://localhost:8080/api -> ws://localhost:8080/ws
  try {
    const u = new URL(base);
    const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
    return `${wsProto}//${u.host}/ws`;
  } catch {
    return "ws://localhost:8080/ws";
  }
})();
const SOCKET_URL = (import.meta.env.VITE_WSS_URL as string) || SOCKET_URL_FALLBACK;

type SocketCallback = (body: unknown, message?: IMessage) => void;

class SocketService {
  private client: Client | null = null;
  private subscriptions: Map<string, StompSubscription> = new Map();
  private connected: boolean = false;
  private socketToken?: string;
  private topicCallbacks: Map<string, Map<string, { callback: SocketCallback; headers?: StompHeaders }>> =
    new Map();
  private connectListeners: Set<() => void> = new Set();
  private disconnectListeners: Set<() => void> = new Set();

  addConnectListener(cb: () => void) {
    this.connectListeners.add(cb);
  }

  removeConnectListener(cb: () => void) {
    this.connectListeners.delete(cb);
  }

  addDisconnectListener(cb: () => void) {
    this.disconnectListeners.add(cb);
  }

  removeDisconnectListener(cb: () => void) {
    this.disconnectListeners.delete(cb);
  }

  connect(token?: string) {
    if (this.client && this.connected && token === this.socketToken) return;
    this.socketToken = token;
    if (this.client) {
      this.disconnect();
    }
    this.client = new Client({
      brokerURL: `${SOCKET_URL}?token=${this.socketToken}`,
      reconnectDelay: 2000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      onConnect: () => {
        this.connected = true;
        // Clear stale subscriptions so the re-subscribe loop below is not skipped.
        this.subscriptions.clear();
        this.topicCallbacks.forEach((callbacksMap, topic) => {
          callbacksMap.forEach((v, name) => {
            this.on({ topic, name, callback: v.callback, headers: v.headers });
          });
        });
        this.connectListeners.forEach((cb) => {
          try {
            cb();
          } catch (e) {
            console.error("[STOMP] connectListener error:", e);
          }
        });
      },
      onDisconnect: () => {
        this.connected = false;
        this.subscriptions.clear();
        this.disconnectListeners.forEach((cb) => {
          try {
            cb();
          } catch (e) {
            console.error("[STOMP] disconnectListener error:", e);
          }
        });
      },
      onStompError: (frame) => {
        console.error("[STOMP] Error:", frame);
      }
    });
    try {
      this.client.activate();
    } catch (e) {
      console.error("[STOMP] Failed to activate:", e);
    }
  }

  disconnect() {
    if (this.client) {
      this.subscriptions.forEach((sub) => sub.unsubscribe());
      this.subscriptions.clear();
      this.client.deactivate();
      this.client = null;
      this.connected = false;
    }
  }

  on<TBody>(options: SocketOnOptions<TBody>) {
    const name = options.name ?? options.topic;
    if (!this.topicCallbacks.has(options.topic)) {
      this.topicCallbacks.set(options.topic, new Map());
    }
    const callback: SocketCallback = (body, message) => options.callback(body as TBody, message);
    this.topicCallbacks.get(options.topic)!.set(name, { callback, headers: options.headers });
    if (!this.client || !this.connected) {
      return;
    }
    if (!this.subscriptions.has(options.topic)) {
      const sub = this.client.subscribe(
        options.topic,
        (message) => {
          let body: unknown = message.body;
          try {
            body = JSON.parse(message.body);
          } catch {
            // Keep the original payload when the message body is not JSON.
          }
          const callbacksMap = this.topicCallbacks.get(options.topic);
          if (callbacksMap) {
            callbacksMap.forEach(({ callback }) => {
              try {
                callback(body, message);
              } catch (e) {
                console.error("[STOMP] callback error on", options.topic, e);
              }
            });
          }
        },
        options.headers
      );
      this.subscriptions.set(options.topic, sub);
    }
  }

  off(topic: string, name?: string) {
    const nameValue = name ?? topic;
    const callbacksMap = this.topicCallbacks.get(topic);
    if (callbacksMap) {
      callbacksMap.delete(nameValue);
      if (callbacksMap.size === 0) {
        this.topicCallbacks.delete(topic);
        if (this.subscriptions.has(topic)) {
          this.subscriptions.get(topic)?.unsubscribe();
          this.subscriptions.delete(topic);
        }
      }
    }
  }

  emit(destination: string, body: unknown, headers?: StompHeaders) {
    if (!this.client || !this.connected) {
      console.warn("STOMP client not connected yet");
      return;
    }
    this.client.publish({
      destination,
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers
    });
  }

  isConnected() {
    return !!this.client && this.connected;
  }

  getSocket() {
    return this.client;
  }
}

const socketService = new SocketService();
export default socketService;

export type SocketOnOptions<TBody = Record<string, unknown>> = {
  topic: string;
  name?: string;
  callback: (body: TBody, message?: IMessage) => void;
  headers?: StompHeaders;
};
