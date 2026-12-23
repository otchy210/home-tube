import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import createMockedApi from '../../__mocks__/createMockedApi';
import ApiProvider from '../providers/ApiProvider';
import ViewPage from './ViewPage';

const mockAddError = jest.fn();
const mockReloadTags = jest.fn();
jest.mock('../providers/I18nProvider', () => ({ useI18n: () => ({ t: (key: string) => key }) }));
jest.mock('../providers/ToastsProvider', () => ({ useToast: () => ({ addError: mockAddError }) }));
jest.mock('../providers/AllTagsProvider', () => ({
    useAllTags: () => ({ allTags: { existing: 1, extra: 1 }, sortedTags: [], reload: mockReloadTags }),
}));
jest.mock('../video-player/VideoPlayer', () => () => null);
jest.mock('../view-page/VideoDetailedInfo', () => () => null);

beforeEach(() => {
    jest.clearAllMocks();
});

const renderView = async () => {
    const api = createMockedApi();
    jest.spyOn(api, 'getDetails').mockResolvedValue({
        key: 'video',
        name: 'sample.mp4',
        path: '/videos/sample.mp4',
        names: ['sample.mp4'],
        stars: 2,
        tags: ['existing'],
    });
    const save = jest.spyOn(api, 'postProperties');
    const { container } = render(
        <ApiProvider api={api}>
            <MemoryRouter initialEntries={['/view?key=video']}>
                <ViewPage />
            </MemoryRouter>
        </ApiProvider>
    );
    const existing = await screen.findByRole('link', { name: 'existing (1)' });
    const stars = container.querySelector('mocked-star-selected-svg')!.parentElement!;
    return { save, stars, editTags: existing.parentElement!.querySelector('svg')! };
};

it.each([4, null] as const)('keeps the saved rating when setting stars to %s fails and permits retry', async (rating) => {
    const { save, stars } = await renderView();
    save.mockRejectedValueOnce(new Error('Write failed')).mockResolvedValueOnce({ stars: rating });
    const submit = async () => {
        if (rating === null) {
            fireEvent.click(stars.nextElementSibling!);
            const dialog = await screen.findByRole('dialog');
            fireEvent.transitionEnd(dialog.querySelector('.modal-dialog')!);
            fireEvent.click(within(dialog).getByRole('button', { name: 'Remove raiting' }));
            // Bootstrap removes the dialog role before the backdrop finishes closing.
            await waitFor(() => expect(document.body).not.toHaveClass('modal-open'));
        } else {
            fireEvent.click(stars, { clientX: 100 });
        }
    };
    await submit();
    await waitFor(() => expect(mockAddError).toHaveBeenCalledWith('Video page', 'Failed to update.'));
    expect(stars.querySelectorAll('mocked-star-selected-svg')).toHaveLength(2);
    await submit();
    await waitFor(() => expect(stars.querySelectorAll('mocked-star-selected-svg')).toHaveLength(rating ?? 0));
    expect(save).toHaveBeenNthCalledWith(2, 'video', { stars: rating });
});

it('keeps rapid rating changes in order without showing an unconfirmed value', async () => {
    const { save, stars } = await renderView();
    let confirmFirst!: () => void;
    save.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                confirmFirst = () => resolve({ stars: 3 });
            })
    ).mockResolvedValueOnce({ stars: 4 });
    await act(async () => {
        fireEvent.click(stars, { clientX: 70 });
        fireEvent.click(stars, { clientX: 100 });
    });
    expect(save.mock.calls).toEqual([['video', { stars: 3 }]]);
    expect(stars.querySelectorAll('mocked-star-selected-svg')).toHaveLength(2);

    await act(async () => confirmFirst());
    expect(save).toHaveBeenNthCalledWith(2, 'video', { stars: 4 });
    expect(stars.querySelectorAll('mocked-star-selected-svg')).toHaveLength(4);
});

it('keeps the tag draft on failure and updates the saved tags only after a successful retry', async () => {
    const { save, editTags } = await renderView();
    const tags = ['existing', 'extra'];
    save.mockRejectedValueOnce(new Error('Write failed')).mockResolvedValueOnce({ tags });
    fireEvent.click(editTags);
    const input = await screen.findByRole('combobox');
    await waitFor(() => expect(input).toHaveFocus());
    fireEvent.change(input, { target: { value: 'extra' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    const submit = screen.getByRole('button', { name: 'Save tags' });
    await act(async () => {
        fireEvent.click(submit);
    });
    expect(screen.queryByRole('link', { name: 'extra (1)' })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to update.');
    expect(screen.getByText('extra')).toBeVisible();
    expect(submit).toBeEnabled();
    expect(mockReloadTags).toHaveBeenCalledTimes(1);

    fireEvent.click(submit);
    expect(await screen.findByRole('link', { name: 'extra (1)' })).toBeVisible();
    await waitFor(() => expect(document.body).not.toHaveClass('modal-open'));
    expect(mockReloadTags).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenNthCalledWith(2, 'video', { tags });
});
