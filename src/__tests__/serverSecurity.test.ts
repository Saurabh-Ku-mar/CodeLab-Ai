// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  isBlockedHostname,
  isPrivateOrReservedIp,
  redactSensitiveText,
  validateSafePublicUrl,
} from '../lib/serverSecurity';

describe('Server SSRF & Secret Redaction Guards', () => {
  it('blocks private, loopback, link-local, CGNAT, and IPv6 internal addresses', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('100.64.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('blocks localhost, internal hostnames, and private IP literals', () => {
    expect(isBlockedHostname('localhost')).toBe(true);
    expect(isBlockedHostname('metadata.google.internal')).toBe(true);
    expect(isBlockedHostname('db.internal')).toBe(true);
    expect(isBlockedHostname('service.local')).toBe(true);
    expect(isBlockedHostname('127.0.0.1')).toBe(true);
    expect(isBlockedHostname('example.com')).toBe(false);
  });

  it('rejects unsafe URLs via validateSafePublicUrl without external network dependency', async () => {
    await expect(validateSafePublicUrl('http://localhost:3000/api/health')).rejects.toThrow();
    await expect(validateSafePublicUrl('http://127.0.0.1:3000')).rejects.toThrow();
    await expect(validateSafePublicUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow();
    await expect(validateSafePublicUrl('http://10.0.0.1')).rejects.toThrow();
    await expect(validateSafePublicUrl('http://192.168.1.1')).rejects.toThrow();
    await expect(validateSafePublicUrl('file:///etc/passwd')).rejects.toThrow();
    await expect(validateSafePublicUrl('https://user:pass@example.com')).rejects.toThrow();
  });

  it('redacts Bearer tokens and API key prefixes from logs/errors', () => {
    const raw =
      'Authorization: Bearer mySecretToken123 and key ghp_1234567890abcdef and sb_secret_1234567890';
    const clean = redactSensitiveText(raw);
    expect(clean).not.toContain('mySecretToken123');
    expect(clean).not.toContain('ghp_1234567890abcdef');
    expect(clean).not.toContain('sb_secret_1234567890');
    expect(clean).toContain('Bearer [REDACTED]');
    expect(clean).toContain('[REDACTED_SECRET]');
  });
});
