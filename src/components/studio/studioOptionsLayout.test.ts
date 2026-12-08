import { describe, expect, it } from 'vitest';
import { DOCK_POS_OPTIONS } from './studioOptionsLayout';

describe('DOCK_POS_OPTIONS', () => {
  it('etiketler oynatıcının konumunu anlatır ve değerler aynı kalır', () => {
    expect(DOCK_POS_OPTIONS.map((o) => [o.value, o.label])).toEqual([
      ['top', 'Altta'],
      ['bottom', 'Üstte'],
      ['right', 'Solda (yan yana)'],
      ['left', 'Sağda (yan yana)'],
    ]);
  });
});
