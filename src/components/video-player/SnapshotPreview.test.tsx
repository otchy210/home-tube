import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import createMockedApi from '../../__mocks__/createMockedApi';
import ApiProvider from '../providers/ApiProvider';
import SnapshotPreview from './SnapshotPreview';

jest.mock('../providers/I18nProvider', () => ({ useI18n: () => ({ t: (key: string) => key }) }));

const originalFetch = globalThis.fetch;

afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
});

it.each([200, 500])('keeps the saved image and permits retry when the snapshot update fails (HTTP %s)', async (status) => {
    const details = { key: 'video', name: 'sample.mp4', path: '/videos/sample.mp4', names: ['sample.mp4'] };
    const api = createMockedApi();
    const setShow = jest.fn();
    const replacement = 'data:image/png;base64,AQ==';
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: jest.fn() } as unknown as CanvasRenderingContext2D);
    jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(replacement);
    if (status === 500) {
        jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    }
    globalThis.fetch = jest
        .fn()
        .mockResolvedValueOnce({ ok: status === 200, status, json: async () => false })
        .mockResolvedValueOnce({ ok: true, json: async () => true });

    const { container } = render(
        <ApiProvider api={api}>
            <SnapshotPreview show setShow={setShow} details={details} video={document.createElement('video')} />
        </ApiProvider>
    );
    const submit = await screen.findByRole('button', { name: 'Update' });
    const current = container.querySelector('img');
    fireEvent.click(submit);
    expect(await screen.findByText('Failed to update.')).toBeVisible();
    expect(current).toHaveAttribute('src', api.getSnapshotUrl(details.key));
    expect(setShow).not.toHaveBeenCalled();
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(setShow).toHaveBeenCalledWith(false));
    expect(current).toHaveAttribute('src', replacement);
});
