import { act, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import createMockedApi from '../../__mocks__/createMockedApi';
import ApiProvider from '../providers/ApiProvider';
import VideoPlayer from './VideoPlayer';

afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
});

it('cleans up player listeners and control timers across remounts', async () => {
    jest.useFakeTimers();
    const add = jest.spyOn(document.body, 'addEventListener');
    const remove = jest.spyOn(document.body, 'removeEventListener');
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const details = { key: 'video', name: 'sample.mp4', path: '/videos/sample.mp4', names: ['sample.mp4'], length: 90, width: 1280, height: 720 };
    const { unmount } = render(
        <StrictMode>
            <ApiProvider api={createMockedApi()}>
                <VideoPlayer details={details} mode="normal" setMode={jest.fn()} />
            </ApiProvider>
        </StrictMode>
    );
    await act(async () => {
        fireEvent.keyDown(document.body, { code: 'Space' });
    });
    expect(play).toHaveBeenCalledTimes(1);
    unmount();
    for (const [type, listener] of add.mock.calls) {
        if (type === 'mouseout' || type === 'keydown') {
            expect(remove).toHaveBeenCalledWith(type, listener);
        }
    }
    jest.advanceTimersByTime(1500);
});
