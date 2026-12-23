import { Api } from './Api';

const originalFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = originalFetch;
});

it.each(['available', 'unavailable'])('refreshes pending MP4 details on revisit and caches the final status (%s)', async (status) => {
    const api = new Api('');
    const response = (mp4: string) => ({ ok: true, json: async () => ({ key: 'video', mp4 }) });
    globalThis.fetch = jest
        .fn()
        .mockResolvedValueOnce(response('queued'))
        .mockResolvedValueOnce(response('processing'))
        .mockResolvedValueOnce(response(status));

    expect((await api.getDetails('video')).mp4).toBe('queued');
    expect((await api.getDetails('video')).mp4).toBe('processing');
    expect((await api.getDetails('video')).mp4).toBe(status);
    expect((await api.getDetails('video')).mp4).toBe(status);
    expect(fetch).toHaveBeenCalledTimes(3);
});

it('keeps a mismatched tag response from confirming the edit', async () => {
    const api = new Api('');
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ tags: ['old'] }) });
    await expect(api.postProperties('video', { tags: ['new'] })).rejects.toThrow();
});

it.each([{ stars: 2 as const }, { stars: null }, { tags: ['tag'] }])('rejects an unconfirmed property update (%j)', async (properties) => {
    const api = new Api('');
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    await expect(api.postProperties('video', properties)).rejects.toThrow();
});
