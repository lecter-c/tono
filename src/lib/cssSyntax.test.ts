import { describe, it, expect } from 'vitest';
import { cssSyntaxError } from './cssSyntax';

describe('cssSyntaxError', () => {
  it('geçerli CSS için null döner', () => {
    expect(cssSyntaxError('a { color: red; }\n/* yorum { */\nb { content: "}"; }')).toBeNull();
    expect(cssSyntaxError('')).toBeNull();
  });
  it('beklenmeyen } için satır numarasını bildirir', () => {
    expect(cssSyntaxError('a { }\n}')).toBe('Satır 2: beklenmeyen }.');
  });
  it('kapatılmamış { için açıldığı satırı bildirir', () => {
    expect(cssSyntaxError('\na {\n color: red;')).toMatch(/^Satır 2: \{ kapatılmamış/);
  });
  it('kapatılmamış yorum ve dizeyi yakalar', () => {
    expect(cssSyntaxError('/* x')).toMatch(/yorum/);
    expect(cssSyntaxError('a { content: "x; }')).toMatch(/dize/);
  });
});
