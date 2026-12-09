import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SpeechBubble, TAIL_VIEWBOX, TAIL_WIDTH } from './SpeechBubble';

describe('SpeechBubble kuyruğu', () => {
  it('kuyruk gövdeden ayrı, sabit oranlı bir SVG', () => {
    const { container } = render(<SpeechBubble tail="left">x</SpeechBubble>);
    const tail = container.querySelector('svg.comic-bubble__tail--left');
    expect(tail).not.toBeNull();
    expect(tail!.getAttribute('viewBox')).toBe(TAIL_VIEWBOX);
    expect(tail!.getAttribute('preserveAspectRatio')).toBeNull();
  });
  it('shout ve thought için kuyruk SVG üretilmez', () => {
    expect(render(<SpeechBubble variant="shout">x</SpeechBubble>).container.querySelector('.comic-bubble__tail')).toBeNull();
    expect(render(<SpeechBubble variant="thought">x</SpeechBubble>).container.querySelector('.comic-bubble__tail')).toBeNull();
  });
  it('kuyruk genişliği min(64px, 12%) ile sınırlanır', () => {
    expect(TAIL_WIDTH).toBe('min(64px, 12%)');
    const { container } = render(<SpeechBubble tail="bottom">x</SpeechBubble>);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--bt-w')).toBe(TAIL_WIDTH);
  });
});
