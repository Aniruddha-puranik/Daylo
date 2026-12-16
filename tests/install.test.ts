import { beforeAll, describe, expect, it } from 'vitest';
import { installWay } from '@/lib/install';

const UA = {
  androidChrome:
    'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipadDesktopMode:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  instagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0',
  androidWebView:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36',
};

beforeAll(() => {
  // jsdom has no matchMedia: report a browser tab, not an installed app.
  window.matchMedia = ((query: string) => ({ matches: false, media: query })) as typeof window.matchMedia;
});

describe('install route', () => {
  it('sends each browser the right way', () => {
    expect(installWay(UA.androidChrome, 5)).toBe('menu');
    expect(installWay(UA.iphoneSafari, 5)).toBe('ios');
    expect(installWay(UA.ipadDesktopMode, 5)).toBe('ios');
    expect(installWay(UA.ipadDesktopMode, 0)).toBe('menu'); // a real Mac
    expect(installWay(UA.instagram, 5)).toBe('in-app');
    expect(installWay(UA.androidWebView, 5)).toBe('in-app');
  });

  it('knows when Daylo already runs as an app', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === '(display-mode: standalone)',
      media: query,
    })) as typeof window.matchMedia;
    expect(installWay(UA.androidChrome, 5)).toBe('installed');
  });
});
