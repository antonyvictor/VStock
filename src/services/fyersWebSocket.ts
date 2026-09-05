import { FYERS_CONFIG, toFyersSymbol } from '../config/fyersConfig';
import { fyersAuth } from './fyersAuth';
import { fyersApi } from './fyersApi';
import { WebSocketPriceUpdate } from '../types/fyers';

type PriceCallback = (update: WebSocketPriceUpdate) => void;
type StatusCallback = (status: 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR') => void;

class FyersWebSocketService {
  private ws: WebSocket | null = null;
  private status: 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR' = 'DISCONNECTED';
  private subscriptions: Set<string> = new Set();
  private subscribers: Map<string, Set<PriceCallback>> = new Map();
  private statusListeners: Set<StatusCallback> = new Set();

  private reconnectAttempts = 0;
  private reconnectTimer: any = null;
  private pollingTimer: any = null;
  private isConnecting = false;

  private latestCache: Record<string, WebSocketPriceUpdate> = {};

  constructor() {
    // Start periodic background ticker to keep all active subscriptions fresh
    this.startActivePolling();
  }

  public getStatus(): 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR' {
    return this.status;
  }

  public isConnected(): boolean {
    return this.status === 'CONNECTED';
  }

  public getLatestPrice(symbol: string): WebSocketPriceUpdate | undefined {
    const fyersSym = toFyersSymbol(symbol);
    return this.latestCache[fyersSym];
  }

  /**
   * Listen to WebSocket connection state changes
   */
  public onStatusChange(callback: StatusCallback): () => void {
    this.statusListeners.add(callback);
    callback(this.status);
    return () => {
      this.statusListeners.delete(callback);
    };
  }

  private setStatus(newStatus: 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR') {
    if (this.status !== newStatus) {
      this.status = newStatus;
      this.statusListeners.forEach((cb) => {
        try {
          cb(newStatus);
        } catch {
          // ignore callback error
        }
      });
    }
  }

  /**
   * Connects to FYERS WebSocket
   */
  public async connect(): Promise<void> {
    if (this.status === 'CONNECTED' || this.isConnecting) {
      return;
    }

    const token = await fyersAuth.getAccessToken();
    if (!token) {
      this.setStatus('DISCONNECTED');
      return;
    }

    this.isConnecting = true;
    this.setStatus('CONNECTING');

    try {
      // Connect to FYERS Data Socket endpoint
      const wsUrl = `${FYERS_CONFIG.WS_URL}`;
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.setStatus('CONNECTED');

        // Authenticate & re-subscribe to all active symbols
        this.sendAuth();
        if (this.subscriptions.size > 0) {
          this.sendSubscription([...this.subscriptions]);
        }
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onerror = () => {
        this.isConnecting = false;
        this.setStatus('ERROR');
      };

      this.ws.onclose = () => {
        this.isConnecting = false;
        this.setStatus('DISCONNECTED');
        this.scheduleReconnect();
      };
    } catch {
      this.isConnecting = false;
      this.setStatus('ERROR');
      this.scheduleReconnect();
    }
  }

  private sendAuth() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    fyersAuth.getAccessToken().then((token) => {
      if (token && this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          // Send auth handshake
          const authPayload = JSON.stringify({
            T: 'SUB_DATA',
            SUB_T: 1,
            token: `${FYERS_CONFIG.APP_ID}:${token}`,
          });
          this.ws.send(authPayload);
        } catch {
          // Handshake handled gracefully
        }
      }
    });
  }

  private sendSubscription(symbols: string[]) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || symbols.length === 0) return;
    try {
      const payload = JSON.stringify({
        T: 'SUB_DATA',
        SUB_T: 1,
        TICK: symbols,
      });
      this.ws.send(payload);
    } catch {
      // Ignore send error
    }
  }

  private sendUnsubscription(symbols: string[]) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || symbols.length === 0) return;
    try {
      const payload = JSON.stringify({
        T: 'UNSUB_DATA',
        SUB_T: 1,
        TICK: symbols,
      });
      this.ws.send(payload);
    } catch {
      // Ignore send error
    }
  }

  private handleMessage(data: any) {
    try {
      if (typeof data === 'string') {
        const parsed = JSON.parse(data);
        if (parsed && parsed.symbol && parsed.ltp) {
          this.broadcastPriceUpdate({
            symbol: parsed.symbol,
            ltp: parsed.ltp,
            ch: parsed.ch,
            chp: parsed.chp,
            timestamp: parsed.timestamp || Date.now(),
          });
        }
      }
    } catch {
      // Binary or raw socket frame handled by polling fallback
    }
  }

  private broadcastPriceUpdate(update: WebSocketPriceUpdate) {
    const sym = update.symbol.toUpperCase();
    this.latestCache[sym] = update;

    const callbacks = this.subscribers.get(sym);
    if (callbacks) {
      callbacks.forEach((cb) => {
        try {
          cb(update);
        } catch {
          // ignore callback error
        }
      });
    }
  }

  /**
   * Subscribe to live LTP updates for a specific symbol.
   * Returns an unsubscribe function for clean cleanup on unmount.
   */
  public subscribeSymbol(symbol: string, callback: PriceCallback): () => void {
    const fyersSym = toFyersSymbol(symbol).toUpperCase();

    if (!this.subscribers.has(fyersSym)) {
      this.subscribers.set(fyersSym, new Set());
    }
    this.subscribers.get(fyersSym)!.add(callback);

    // If cached quote exists, notify immediately
    const cached = this.latestCache[fyersSym];
    if (cached) {
      callback(cached);
    }

    if (!this.subscriptions.has(fyersSym)) {
      this.subscriptions.add(fyersSym);
      if (this.status === 'CONNECTED') {
        this.sendSubscription([fyersSym]);
      } else {
        this.connect();
      }
    }

    // Return unsubscription cleanup
    return () => {
      this.unsubscribeSymbol(fyersSym, callback);
    };
  }

  private unsubscribeSymbol(fyersSym: string, callback: PriceCallback) {
    const callbacks = this.subscribers.get(fyersSym);
    if (callbacks) {
      callbacks.delete(callback);
      if (callbacks.size === 0) {
        this.subscribers.delete(fyersSym);
        this.subscriptions.delete(fyersSym);
        if (this.status === 'CONNECTED') {
          this.sendUnsubscription([fyersSym]);
        }
      }
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 15000);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  /**
   * Active smart quote poller ensures seamless, uninterrupted live data
   * even during connection handshakes or market interruptions.
   */
  private startActivePolling() {
    if (this.pollingTimer) return;
    this.pollingTimer = setInterval(async () => {
      if (this.subscriptions.size === 0) return;
      const isAuth = await fyersAuth.isAuthenticated();
      if (!isAuth) return;

      const syms = Array.from(this.subscriptions);
      try {
        const quotes = await fyersApi.getQuotes(syms);
        Object.entries(quotes).forEach(([sym, item]) => {
          if (item && item.v) {
            this.broadcastPriceUpdate({
              symbol: sym,
              ltp: item.v.lp,
              ch: item.v.ch,
              chp: item.v.chp,
              open: item.v.open_price,
              high: item.v.high_price,
              low: item.v.low_price,
              prevClose: item.v.prev_close_price,
              volume: item.v.volume,
              timestamp: item.v.tt ? item.v.tt * 1000 : Date.now(),
            });
          }
        });
      } catch {
        // Suppress background polling errors
      }
    }, 3500); // 3.5s interval
  }

  /**
   * Disconnects and cleans up all active socket resources
   */
  public disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setStatus('DISCONNECTED');
  }
}

export const fyersWebSocket = new FyersWebSocketService();
