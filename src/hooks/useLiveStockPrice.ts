import { useState, useEffect } from 'react';
import { fyersWebSocket } from '../services/fyersWebSocket';
import { WebSocketPriceUpdate } from '../types/fyers';

export function useLiveStockPrice(symbol: string) {
  const [livePrice, setLivePrice] = useState<WebSocketPriceUpdate | null>(() => {
    return fyersWebSocket.getLatestPrice(symbol) || null;
  });

  useEffect(() => {
    if (!symbol) return;

    const unsubscribe = fyersWebSocket.subscribeSymbol(symbol, (update) => {
      setLivePrice(update);
    });

    return () => {
      unsubscribe();
    };
  }, [symbol]);

  return livePrice;
}
