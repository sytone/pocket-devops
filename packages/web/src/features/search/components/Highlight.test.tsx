import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Highlight } from './Highlight';

describe('Highlight', () => {
  it('wraps only the matched ranges in <mark>', () => {
    render(
      <p data-testid="line">
        <Highlight text="const meterId = 5;" ranges={[[6, 13]]} />
      </p>,
    );
    const marks = screen.getByTestId('line').querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toBe('meterId');
    expect(screen.getByTestId('line').textContent).toBe('const meterId = 5;');
  });

  it('never interprets text as HTML', () => {
    render(
      <p data-testid="line">
        <Highlight text="<img src=x onerror=alert(1)>" ranges={[[1, 4]]} />
      </p>,
    );
    expect(screen.getByTestId('line').querySelector('img')).toBeNull();
    expect(screen.getByTestId('line').textContent).toBe('<img src=x onerror=alert(1)>');
  });
});
