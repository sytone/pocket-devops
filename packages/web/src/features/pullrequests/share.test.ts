import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareLink } from './share';

const setNavigator = (value: Partial<Navigator>) => {
  vi.stubGlobal('navigator', value);
};

afterEach(() => vi.unstubAllGlobals());

describe('shareLink', () => {
  it('uses the share sheet when the device has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share });
    await expect(shareLink('!1 Title', 'https://x/1')).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: '!1 Title', url: 'https://x/1' });
  });

  it('treats dismissing the share sheet as cancelled, not as a failure', async () => {
    setNavigator({ share: vi.fn().mockRejectedValue(new DOMException('dismissed', 'AbortError')) });
    await expect(shareLink('t', 'https://x/1')).resolves.toBe('cancelled');
  });

  it('copies the link when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ clipboard: { writeText } as unknown as Clipboard });
    await expect(shareLink('t', 'https://x/1')).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://x/1');
  });

  it('falls back to copying when sharing fails for another reason, and reports when nothing works', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({
      share: vi.fn().mockRejectedValue(new Error('nope')),
      clipboard: { writeText } as unknown as Clipboard,
    });
    await expect(shareLink('t', 'u')).resolves.toBe('copied');

    setNavigator({
      clipboard: {
        writeText: vi.fn().mockRejectedValue(new Error('denied')),
      } as unknown as Clipboard,
    });
    await expect(shareLink('t', 'u')).resolves.toBe('failed');
  });
});
