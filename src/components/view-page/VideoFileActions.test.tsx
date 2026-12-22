import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import createMockedApi from '../../__mocks__/createMockedApi';
import ApiProvider from '../providers/ApiProvider';
import VideoDetailedInfo from './VideoDetailedInfo';
import VideoTitle from './VideoTitle';

jest.mock('rc-tree/assets/index.css', () => ({}));
jest.mock('../providers/I18nProvider', () => ({ useI18n: () => ({ t: (key: string) => key }) }));

const details = { key: 'before', name: 'sample.mp4', path: '/videos/sample.mp4', names: ['sample.mp4'] };

it('focuses the new URL button after the rename request succeeds', async () => {
    const api = createMockedApi();
    const rename = jest.spyOn(api, 'postRename').mockResolvedValue({ ...details, key: 'after' });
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
    fireEvent.click(screen.getByRole('button', { name: 'Change file name' }));
    expect(await screen.findByRole('button', { name: 'Open new URL' })).toHaveFocus();
    expect(rename).toHaveBeenCalledWith('before', 'renamed.mp4');
});

it('focuses the new URL button after the move request succeeds', async () => {
    const api = createMockedApi();
    jest.spyOn(api, 'getFolders').mockResolvedValue([{ path: '/destination', name: 'destination', folders: [] }]);
    const move = jest.spyOn(api, 'postMove').mockResolvedValue({ ...details, key: 'after' });
    render(
        <ApiProvider api={api}>
            <VideoDetailedInfo details={details} mode="normal" />
        </ApiProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    fireEvent.click(await screen.findByText('/destination'));
    fireEvent.click(await screen.findByRole('button', { name: 'Move file' }));
    expect(await screen.findByRole('button', { name: 'Open new URL' })).toHaveFocus();
    expect(move).toHaveBeenCalledWith('before', '/destination');
});
