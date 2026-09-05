import { AIMarketDataPayload } from '../types';

const WORKER_URL = 'https://vstock-ai.antonyvictor060.workers.dev';
const REQUEST_TIMEOUT_MS = 15000;

export interface AskVStockAIResponse {
  success: boolean;
  answer: string;
  error?: string;
}

/**
 * Sends a message and optional market data context to the VStock AI Cloudflare Worker.
 * Communicates exclusively with the Cloudflare Worker without exposing any API keys on the client.
 */
export async function askVStockAI(
  message: string,
  marketData: AIMarketDataPayload = null
): Promise<AskVStockAIResponse> {
  const cleanMessage = message.trim();
  if (!cleanMessage) {
    return {
      success: false,
      answer: 'Please enter a question about the Indian stock market.',
      error: 'Empty message',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(WORKER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        message: cleanMessage,
        marketData: marketData || null,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        success: false,
        answer: 'VStock AI is temporarily unavailable. Please try again in a few moments.',
        error: `HTTP_${response.status}`,
      };
    }

    const data = await response.json();

    if (data && typeof data.answer === 'string' && data.answer.trim().length > 0) {
      return {
        success: true,
        answer: data.answer.trim(),
      };
    }

    if (data && typeof data.error === 'string') {
      return {
        success: false,
        answer: 'VStock AI could not process your request. Please try again.',
        error: data.error,
      };
    }

    return {
      success: false,
      answer: 'No response received from VStock AI. Please try rephrasing your question.',
      error: 'Empty answer',
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    const isTimeout = error?.name === 'AbortError';

    return {
      success: false,
      answer: isTimeout
        ? 'Connection timed out. Please check your internet connection and try again.'
        : 'Unable to connect to VStock AI. Please verify your internet connection and try again.',
      error: isTimeout ? 'TIMEOUT' : error?.message || 'NETWORK_ERROR',
    };
  }
}
