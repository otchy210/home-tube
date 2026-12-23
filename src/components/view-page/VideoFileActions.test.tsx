import { VideoConverterStatus } from '@otchy/home-tube-api/dist/types';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import createMockedApi from '../../__mocks__/createMockedApi';
import Toasts from '../common/Toasts';
import ApiProvider from '../providers/ApiProvider';
import ToastProvider from '../providers/ToastsProvider';
import VideoDetailedInfo from './VideoDetailedInfo';
import VideoTitle from './VideoTitle';

jest.mock('rc-tree/assets/index.css', () => ({}));
jest.mock('../providers/I18nProvider', () => ({ useI18n: () => ({ t: (key: string) => key }) }));

const details = { key: 'before', name: 'sample.mp4', path: '/videos/sample.mp4', names: ['sample.mp4'] };
const originalFetch = globalThis.fetch;

beforeEach(() => {
    globalThis.fetch = jest.fn();
});

afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
});

const respond = (body: unknown, status = 200) => {
    if (status >= 400) {
        jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    }
    jest.mocked(fetch).mockResolvedValueOnce({ ok: status === 200, status, json: async () => body } as Response);
};

const prepareRename = async () => {
    const api = createMockedApi();
    const rename = jest.spyOn(api, 'postRename');
    const { container } = render(
        <ApiProvider api={api}>
            <MemoryRouter>
                <VideoTitle details={details} />
            </MemoryRouter>
        </ApiProvider>
    );
    fireEvent.click(container.querySelector('svg')!);
    const input = await screen.findByRole('textbox');
    await waitFor(() => expect(input).toHaveSelection('sample'));
    fireEvent.change(input, { target: { value: 'renamed' } });
    return { submit: screen.getByRole('button', { name: 'Change file name' }), request: rename, target: 'renamed.mp4' };
};

const renderInfo = (mp4?: VideoConverterStatus) => {
    const api = createMockedApi();
    jest.spyOn(api, 'getFolders').mockResolvedValue([{ path: '/destination', name: 'destination', folders: [] }]);
    render(
        <ApiProvider api={api}>
            <ToastProvider>
                <VideoDetailedInfo details={{ ...details, mp4 }} mode="normal" />
                <Toasts />
            </ToastProvider>
        </ApiProvider>
    );
    return api;
};

const prepareMove = async () => {
    const api = renderInfo();
    const move = jest.spyOn(api, 'postMove');
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    fireEvent.click(await screen.findByText('/destination'));
    return { submit: await screen.findByRole('button', { name: 'Move file' }), request: move, target: '/destination' };
};

describe.each([
    { operation: 'rename', prepare: prepareRename },
    { operation: 'move', prepare: prepareMove },
])('$operation', ({ prepare }) => {
    it('focuses the new URL button after a successful update', async () => {
        const { submit, request, target } = await prepare();
        respond({ ...details, key: 'after' });
        fireEvent.click(submit);
        expect(await screen.findByRole('button', { name: 'Open new URL' })).toHaveFocus();
        expect(request).toHaveBeenCalledWith('before', target);
    });

    it.each([
        { reason: 'a legacy collision', status: 200, body: details },
        { reason: 'a missing key', status: 200, body: {} },
        { reason: 'a conflict', status: 409, body: null },
        { reason: 'a storage failure', status: 500, body: null },
    ])('does not show success after $reason and permits retry', async ({ status, body }) => {
        const { submit, request, target } = await prepare();
        respond(body, status);
        await act(async () => {
            fireEvent.click(submit);
        });
        expect(screen.queryByText('Open new URL')).not.toBeInTheDocument();
        const message =
            status === 409 || body === details
                ? 'The destination is in use or the video is being processed. Choose a different destination or try again later.'
                : 'Failed to update.';
        expect(screen.getByText(message)).toBeVisible();
        expect(submit).toBeEnabled();

        respond({ ...details, key: 'after' });
        fireEvent.click(submit);
        expect(await screen.findByRole('button', { name: 'Open new URL' })).toHaveFocus();
        expect(request).toHaveBeenNthCalledWith(2, 'before', target);
    });
});

const submitConversion = async (remove: boolean) => {
    const controls = within(screen.getByText('Recommended MP4').closest('dl')!);
    fireEvent.click(controls.getByRole('button', { name: remove ? 'Remove MP4' : 'Try MP4' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.transitionEnd(dialog.querySelector('.modal-dialog')!);
    fireEvent.click(within(dialog).getByRole('button', { name: remove ? 'Remove MP4' : 'Convert to MP4' }));
    await waitFor(() => expect(document.body).not.toHaveClass('modal-open'));
};

it.each([
    { status: 'queued', message: 'Waiting for converting to recommended MP4 format.' },
    { status: 'processing', message: 'Processing to convert this video to recommended MP4 format.' },
    { status: 'available', message: 'Being ready to play instead of original.' },
])('shows the confirmed conversion status ($status)', async ({ status, message }) => {
    renderInfo();
    respond({ status });
    await submitConversion(false);
    expect(await screen.findByText(message)).toBeVisible();
});

it('switches back to the original video after successful removal', async () => {
    renderInfo('available');
    respond({ status: 'unavailable' });
    await submitConversion(true);
    expect(await screen.findByRole('button', { name: 'Try MP4' })).toBeVisible();
});

it.each([
    { remove: false, status: 500, body: null },
    { remove: true, status: 500, body: null },
    { remove: false, status: 200, body: { status: 'unavailable' } },
    { remove: true, status: 200, body: { status: 'available' } },
])('retains the previous conversion state on a failed request (remove: $remove, HTTP $status)', async ({ remove, status, body }) => {
    renderInfo(remove ? 'available' : 'unavailable');
    respond(body, status);
    await submitConversion(remove);
    const error = await screen.findByText('Failed to update.');
    expect(error).toBeVisible();
    await waitFor(() => expect(error.closest('.toast')).not.toHaveClass('showing'));
    expect(
        screen.getByText(remove ? 'Being ready to play instead of original.' : 'Do you want to convert this video to recommended MP4 format?')
    ).toBeVisible();
});
