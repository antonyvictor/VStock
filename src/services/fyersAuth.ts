import { FYERS_CONFIG, generateAppIdHash } from '../config/fyersConfig';
import { storage, STORAGE_KEYS } from './storage';
import { FyersAuthResponse } from '../types/fyers';

let inMemoryToken: string | null = null;

export const fyersAuth = {
  /**
   * Generates the web login URL where the user authorizes the app.
   * After logging in, FYERS redirects to redirect_uri with ?auth_code=...
   */
  getLoginUrl(state: string = 'stockcompare'): string {
    const encodedRedirect = encodeURIComponent(FYERS_CONFIG.REDIRECT_URI);
    return `${FYERS_CONFIG.AUTH_URL}/generate-authcode?client_id=${FYERS_CONFIG.APP_ID}&redirect_uri=${encodedRedirect}&response_type=code&state=${state}`;
  },

  /**
   * Exchanges an authorization code for a 24-hour access token.
   * Calls POST https://api-t1.fyers.in/api/v3/validate-authcode
   */
  async validateAuthCode(
    authCode: string
  ): Promise<{ success: boolean; token?: string; error?: string }> {
    const cleanCode = authCode.trim();
    if (!cleanCode) {
      return { success: false, error: 'Auth code cannot be empty' };
    }

    try {
      const appIdHash = generateAppIdHash(FYERS_CONFIG.APP_ID, FYERS_CONFIG.SECRET_ID);

      const response = await fetch(`${FYERS_CONFIG.AUTH_URL}/validate-authcode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          appIdHash,
          code: cleanCode,
        }),
      });

      const data: FyersAuthResponse = await response.json();

      if (data.s === 'ok' && data.access_token) {
        await this.setAccessToken(data.access_token);
        return { success: true, token: data.access_token };
      } else {
        return {
          success: false,
          error: data.message || `Authentication failed with code ${data.code}`,
        };
      }
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Network error while validating auth code',
      };
    }
  },

  /**
   * Directly sets and persists a validated access token.
   */
  async setAccessToken(token: string): Promise<void> {
    const clean = token.trim();
    inMemoryToken = clean;
    await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, clean);
    await storage.setItem(STORAGE_KEYS.LAST_AUTH_TIME, Date.now().toString());
  },

  /**
   * Retrieves the currently active access token.
   */
  async getAccessToken(): Promise<string | null> {
    if (inMemoryToken) {
      return inMemoryToken;
    }
    const persisted = await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    if (persisted) {
      inMemoryToken = persisted;
      return persisted;
    }
    return null;
  },

  /**
   * Removes access token and logs out.
   */
  async clearAccessToken(): Promise<void> {
    inMemoryToken = null;
    await storage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    await storage.removeItem(STORAGE_KEYS.LAST_AUTH_TIME);
  },

  /**
   * Returns formatted Authorization header: "APPID:access_token"
   */
  async getAuthHeader(): Promise<string | null> {
    const token = await this.getAccessToken();
    if (!token) return null;
    return `${FYERS_CONFIG.APP_ID}:${token}`;
  },

  /**
   * Checks if an access token is stored.
   */
  async isAuthenticated(): Promise<boolean> {
    const token = await this.getAccessToken();
    return !!token && token.length > 10;
  },
};
