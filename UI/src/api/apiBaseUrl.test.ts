import { describe, expect, it } from 'vitest';
import { getApiBaseUrl } from './apiBaseUrl';

describe('getApiBaseUrl', () => {
  it('uses the local API when no URL is configured', () => {
    expect(getApiBaseUrl()).toBe('http://localhost:3000/api');
  });

  it('normalizes trailing slashes and avoids duplicating the API path', () => {
    expect(getApiBaseUrl('https://api.example.com/api///')).toBe('https://api.example.com/api');
    expect(getApiBaseUrl('https://api.example.com///')).toBe('https://api.example.com/api');
  });
});
