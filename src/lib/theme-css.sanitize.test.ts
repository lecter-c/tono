import { describe, expect, it } from 'vitest';
import { MAX_CUSTOM_CSS_LENGTH, sanitizeCustomCss } from './theme-css';

describe('sanitizeCustomCss', () => {
  it('seçicideki dizeler korunur (kaynak yüklemez)', () => {
    const css = 'a[href^="https://x"]{color:red}b{color:blue}';
    const r = sanitizeCustomCss(css);
    expect(r.css).toBe(css);
    expect(r.removed).toEqual([]);
    expect(sanitizeCustomCss('a[href^="//x"]{color:red}').removed).toEqual([]);
  });

  it('yasaklı at-rule başlık bloğunu eşleşen } e kadar tamamen siler', () => {
    const r = sanitizeCustomCss('@media url(https://x){a{c:d}}b{color:blue}');
    expect(r.css).toBe('b{color:blue}');
  });

  it('at-rule başlıklarında url( kuralı geçerli kalır', () => {
    const r = sanitizeCustomCss('@font-face{src:url(https://x/f.woff)}b{c:d}');
    expect(r.css).not.toContain('x/f.woff');
    expect(r.removed.length).toBe(1);
  });

  it('bildirimde yasaklı url içeren blok iç içe yalnız o bildirimi siler, parantez dengesi korunur', () => {
    const r = sanitizeCustomCss('@media (x){a{background:url(https://x)}b{c:d}}');
    expect(r.css).not.toContain('https://x');
    expect(r.css).toContain('b{c:d}');
    expect(r.css.startsWith('@media (x){')).toBe(true);
    expect(r.css.split('{').length).toBe(r.css.split('}').length);
  });

  it('bildirimdeki // veya http dizesi hâlâ silinir', () => {
    expect(sanitizeCustomCss('a{content:"//x"}').removed.length).toBe(1);
    expect(sanitizeCustomCss('a{content:"http://x"}').removed.length).toBe(1);
  });

  it('@import kurallarını kaldırır', () => {
    const r = sanitizeCustomCss('@import url("https://evil.test/a.css");\nbody{color:red}');
    expect(r.css).not.toContain('@import');
    expect(r.css).toContain('body{color:red}');
    expect(r.removed.length).toBeGreaterThan(0);
  });

  it('https, http ve //url dış kaynaklarını kaldırır', () => {
    for (const u of ['https://x.test/a.png', 'http://x.test/a.png', '//x.test/a.png']) {
      const r = sanitizeCustomCss(`a{background:url(${u})}`);
      expect(r.css).not.toContain('x.test');
      expect(r.removed.length).toBe(1);
    }
    const q = sanitizeCustomCss(`a{background:url("https://x.test/a.png")}`);
    expect(q.css).not.toContain('x.test');
  });

  it('data: ve göreli url korunur', () => {
    const css = 'a{background:url(data:image/png;base64,AAAA)} b{background:url("img/a.png")}';
    const r = sanitizeCustomCss(css);
    expect(r.css).toBe(css);
    expect(r.removed).toEqual([]);
  });

  it('expression( ve javascript: kaldırılır', () => {
    const r = sanitizeCustomCss('a{width:expression(alert(1));background:javascript:alert(1)}');
    expect(r.css.toLowerCase()).not.toContain('expression(');
    expect(r.css.toLowerCase()).not.toContain('javascript:');
  });

  it('</style dizisini kaldırır', () => {
    const r = sanitizeCustomCss('a{}</style><script>x</script>');
    expect(r.css.toLowerCase()).not.toContain('</style');
  });

  it('kaçışlı url( ve @import atlatmalarını yakalar', () => {
    const a = sanitizeCustomCss('a{background:u\\72 l(https://x.test/a.png)}');
    expect(a.css).not.toContain('x.test');
    const b = sanitizeCustomCss('@\\69mport "https://x.test/a.css";b{color:red}');
    expect(b.css).not.toContain('x.test');
    expect(b.css).not.toContain('import');
    const c = sanitizeCustomCss('a{background:/*x*/u/**/rl(https://x.test/a.png)}');
    expect(c.css).not.toContain('x.test');
  });

  it('url() olmadan dize ile yüklemeyi kaldırır', () => {
    const r = sanitizeCustomCss('a{background:image-set("https://x.test/a.png" 1x)} @font-face{src:\'//x.test/f.woff\'}');
    expect(r.css).not.toContain('x.test');
    expect(r.removed.length).toBeGreaterThan(0);
  });

  it('content: "\\f00c" gibi dizeler kırılmaz', () => {
    const r = sanitizeCustomCss('a::before{content:"\\f00c"} b::after{content:"Toplam: 5"}');
    expect(r.removed).toEqual([]);
    expect(r.css).toContain('content:"\\f00c"');
    expect(r.css).not.toContain('content:""');
    expect(r.css).toContain('"Toplam: 5"');
  });

  it('uzunluğu sınırlar', () => {
    const r = sanitizeCustomCss('a'.repeat(MAX_CUSTOM_CSS_LENGTH + 100));
    expect(r.css.length).toBe(MAX_CUSTOM_CSS_LENGTH);
    expect(r.removed).toContain('length');
  });

  it('meşru CSS kaçışları ve dizeler aynen korunur', () => {
    for (const css of [
      '.md\\:flex{color:red}',
      'a::before{content:"say \\"hi\\""}',
      "a{background:url(data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'><path d='M0 0'/></svg>)}",
    ]) {
      const r = sanitizeCustomCss(css);
      expect(r.css).toBe(css);
      expect(r.removed).toEqual([]);
    }
  });

  it('EOF ile biten kapanmamış url ve dizeleri yakalar', () => {
    for (const css of ['a{background:url(https://evil', 'a{background:image-set("https://evil', "a{background:url('https://evil"]) {
      const r = sanitizeCustomCss(css);
      expect(r.css).not.toContain('evil');
      expect(r.removed.length).toBeGreaterThan(0);
    }
  });

  it('data: url içindeki // ve ; korunur', () => {
    for (const css of [
      'a{background:url(data:image/png;base64,AAAA//BB==);color:red}',
      'a{background:url("data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\'></svg>");color:red}',
    ]) {
      const r = sanitizeCustomCss(css);
      expect(r.css).toBe(css);
      expect(r.removed).toEqual([]);
    }
  });

  it('yalnızca yasaklı bildirimi çıkarır, kalanını korur', () => {
    const r = sanitizeCustomCss('a{color:red;background:u\\72 l(https://x)}');
    expect(r.css).toContain('color:red');
    expect(r.css).not.toContain('https');
    expect(r.css).not.toContain('url');
    expect(r.removed.length).toBe(1);
  });

  it('yasaklı bildirim `}` ile bitiyorsa blok kapanışı korunur', () => {
    const r = sanitizeCustomCss('a{color:red;background:url(https://x)} b{color:blue}');
    expect((r.css.match(/\{/g) ?? []).length).toBe((r.css.match(/\}/g) ?? []).length);
    expect(r.css).toContain('b{color:blue}');
    expect(sanitizeCustomCss('a{background:url(https://x)}').css).toBe('a{}');
  });

  it('kapanmayan blok dengelenir', () => {
    const r = sanitizeCustomCss('a{color:red; b{color:blue');
    expect((r.css.match(/\{/g) ?? []).length).toBe((r.css.match(/\}/g) ?? []).length);
  });

  it('yanlış pozitifler korunur', () => {
    expect(sanitizeCustomCss('a::after{content:"Not:x"}').removed).toEqual([]);
    expect(sanitizeCustomCss('[data-x="a:b"]{color:red}').removed).toEqual([]);
    expect(sanitizeCustomCss('a{background:url(a//b.png)}').removed).toEqual([]);
  });

  it('image-set ve protokol-göreli url hâlâ yasak', () => {
    expect(sanitizeCustomCss('a{background:image-set("https://x")}').removed.length).toBeGreaterThan(0);
    expect(sanitizeCustomCss('a{background:url(//evil)}').removed.length).toBeGreaterThan(0);
    expect(sanitizeCustomCss('a{background:image-set("//evil" 1x)}').removed.length).toBeGreaterThan(0);
  });

  it('şema eğik çizgisiz ve ters eğik çizgili atlatmalar yasak', () => {
    const bad = [
      'a{background:image-set("https:evil.com/a.png" 1x)}',
      String.raw`a{background:image-set("https:\\\\evil.com/a.png" 1x)}`,
      String.raw`a{background:url(\\\\evil.com/a.png)}`,
    ];
    for (const css of bad) expect(sanitizeCustomCss(css).removed.length).toBeGreaterThan(0);
  });

  it('boşluk/kontrol karakteri ve satır devamı atlatmaları yasak', () => {
    const bad = [
      'a{background:url("ht\ttps://evil/x")}',
      'a{background:url("h\\\nttps://evil/x")}',
      'a{background:url("h\\\r\nttps://evil/x")}',
      'a{background:url("\\1 https://evil/x")}',
      'a{background:url(\\1 https://evil/x)}',
      'a{background:image-set("\\1 https://evil/x" 1x)}',
      'a{background:image-set("ht\ntps://evil/x" 1x)}',
    ];
    for (const css of bad) expect(sanitizeCustomCss(css).removed.length, css).toBeGreaterThan(0);
  });

  it('sekme içeren meşru bildirim korunur', () => {
    const r = sanitizeCustomCss('a{color:\tred}');
    expect(r.removed).toEqual([]);
    expect(r.css).toBe('a{color:\tred}');
  });
});
