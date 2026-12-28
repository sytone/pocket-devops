import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoadMore } from './LoadMore';

type Callback = (entries: { isIntersecting: boolean }[]) => void;

let observers: { callback: Callback; disconnected: boolean }[] = [];

class FakeObserver {
  private readonly record: { callback: Callback; disconnected: boolean };
  constructor(callback: Callback) {
    this.record = { callback, disconnected: false };
    observers.push(this.record);
  }
  observe = vi.fn();
  disconnect = () => {
    this.record.disconnected = true;
  };
}

afterEach(() => {
  observers = [];
  vi.unstubAllGlobals();
});

describe('LoadMore', () => {
  it('renders nothing when there is no next page', () => {
    const { container } = render(<LoadMore hasMore={false} loading={false} onLoad={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('loads the next page when scrolled into view', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const onLoad = vi.fn();
    render(<LoadMore hasMore loading={false} onLoad={onLoad} />);
    observers[0]?.callback([{ isIntersecting: true }]);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('stops watching after a failed load and waits for an explicit retry', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const onLoad = vi.fn();
    render(<LoadMore hasMore loading={false} error onLoad={onLoad} />);

    expect(observers.filter((observer) => !observer.disconnected)).toHaveLength(0);
    expect(onLoad).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('shows a spinner instead of the button while loading', () => {
    render(<LoadMore hasMore loading onLoad={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
