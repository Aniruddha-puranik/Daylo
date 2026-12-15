import { codeChallenge, randomToken, takePending } from '@/lib/openrouter-connect';
import { keyHash, looksLikeKey, maskKey, seal, unseal } from '@/lib/server/sealed-key';

const SECRET = 'a-test-secret-that-is-long-enough-1234567890';
// A made-up key, assembled at runtime so secret scanners do not mistake the source for a real one.
const KEY = ['sk', 'or', 'v1', `${'0'.repeat(60)}4f2a`].join('-');

describe('sealed key cookie', () => {
  it('round-trips and never contains the key in readable form', () => {
    const token = seal({ key: KEY, connectedAt: 1 }, SECRET);
    expect(token).not.toContain('sk-or');
    expect(unseal(token, SECRET)).toEqual({ key: KEY, connectedAt: 1 });
  });

  it('seals the same key differently every time', () => {
    expect(seal({ key: KEY, connectedAt: 1 }, SECRET)).not.toBe(seal({ key: KEY, connectedAt: 1 }, SECRET));
  });

  it('rejects a different secret, tampering and junk', () => {
    const token = seal({ key: KEY, connectedAt: 1 }, SECRET);
    expect(unseal(token, `${SECRET}x`)).toBeNull();
    const flipped = token.slice(0, -3) + (token.at(-3) === 'A' ? 'B' : 'A') + token.slice(-2);
    expect(unseal(flipped, SECRET)).toBeNull();
    expect(unseal('v1.short', SECRET)).toBeNull();
    expect(unseal('nonsense', SECRET)).toBeNull();
    expect(unseal(undefined, SECRET)).toBeNull();
  });

  it('masks keys and recognises their shape', () => {
    expect(maskKey(KEY)).toBe('sk-or-…4f2a');
    expect(looksLikeKey(KEY)).toBe(true);
    expect(looksLikeKey('hello')).toBe(false);
    expect(looksLikeKey('sk-or-v1-abc def ghi jkl mno pqr')).toBe(false);
    expect(keyHash(KEY)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('OpenRouter sign-in (PKCE)', () => {
  it('matches the RFC 7636 example challenge', async () => {
    expect(await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('makes URL-safe verifiers long enough for OpenRouter', () => {
    const token = randomToken(32);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken(32)).not.toBe(token);
  });

  it('only hands back the verifier for the matching state, and only once', () => {
    sessionStorage.setItem('daylo-openrouter-pending', JSON.stringify({ verifier: 'v', state: 's' }));
    expect(takePending('other')).toBeNull();
    sessionStorage.setItem('daylo-openrouter-pending', JSON.stringify({ verifier: 'v', state: 's' }));
    expect(takePending('s')).toBe('v');
    expect(takePending('s')).toBeNull();
  });
});
