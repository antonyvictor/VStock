export const FINNHUB_CONFIG = {
  // Configured with user's Finnhub API key
  DEFAULT_API_KEY: 'dacoukpr01qkrahiud5gdacoukpr01qkrahiud60',
  BASE_URL: 'https://finnhub.io/api/v1',
  TIMEOUT_MS: 10000,
};

export function isApiKeyConfigured(key: string): boolean {
  return (
    Boolean(key) &&
    key.trim() !== '' &&
    key !== 'YOUR_FREE_FINNHUB_KEY' &&
    key.length >= 8
  );
}
