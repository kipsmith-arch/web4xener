import { APIRequestContext } from '@playwright/test';

/**
 * Lightweight API client wrapping Playwright's APIRequestContext.
 * Base URL is inherited from playwright.config.ts `use.baseURL`.
 */
export class ApiClient {
  constructor(private request: APIRequestContext) {}

  async get(path: string, options?: { token?: string }) {
    return this.request.get(`/api${path}`, {
      headers: this._headers(options?.token),
    });
  }

  async post(path: string, data?: unknown, options?: { token?: string }) {
    return this.request.post(`/api${path}`, {
      headers: this._headers(options?.token),
      data,
    });
  }

  async put(path: string, data?: unknown, options?: { token?: string }) {
    return this.request.put(`/api${path}`, {
      headers: this._headers(options?.token),
      data,
    });
  }

  async delete(path: string, options?: { token?: string }) {
    return this.request.delete(`/api${path}`, {
      headers: this._headers(options?.token),
    });
  }

  private _headers(token?: string): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }
}
