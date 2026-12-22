import { fireEvent, render } from '@testing-library/react';
import { EditableStars } from './Stars';

it('saves the clicked star once even when the hover preview is missing or stale', () => {
    const saveStars = jest.fn();
    const { container } = render(<EditableStars stars={undefined} saveStars={saveStars} removeStars={jest.fn()} />);
    const stars = container.querySelector('mocked-star-void-svg')!.parentElement!;
    jest.spyOn(stars, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 0, 150, 30));

    fireEvent.click(stars, { clientX: 155 });
    expect(saveStars.mock.calls).toEqual([[4]]);

    fireEvent.mouseMove(stars, { clientX: 65 });
    fireEvent.click(stars, { clientX: 185 });
    expect(saveStars.mock.calls).toEqual([[4], [5]]);
});
