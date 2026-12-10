/** Basit CSS söz dizimi denetimi: dengesiz süslü parantez, kapanmayan yorum/dize. Satır numaralı Türkçe mesaj döner. */
export function cssSyntaxError(css: string): string | null {
  let depth = 0;
  let line = 1;
  let openLine = 1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '\n') {
      line++;
    } else if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) return `Satır ${line}: yorum "*/" ile kapatılmamış.`;
      line += css.slice(i, end).split('\n').length - 1;
      i = end + 1;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== c && css[j] !== '\n') {
        if (css[j] === '\\') j++;
        j++;
      }
      if (j >= css.length || css[j] === '\n') return `Satır ${line}: dize ${c} ile kapatılmamış.`;
      i = j;
    } else if (c === '{') {
      if (depth === 0) openLine = line;
      depth++;
    } else if (c === '}') {
      if (depth === 0) return `Satır ${line}: beklenmeyen }.`;
      depth--;
    }
  }
  return depth > 0 ? `Satır ${openLine}: { kapatılmamış, eksik } var.` : null;
}
