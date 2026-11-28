import { describe, expect, it } from 'vitest';
import { shortUrl } from '../src/lib/shortUrl';

describe('a recipe link, shortened for reading', () => {
  it('drops https://, www., the query and a trailing slash', () => {
    expect(shortUrl('https://www.example.com/goulash/?utm_source=x')).toBe('example.com/goulash');
    expect(shortUrl('https://example.com/')).toBe('example.com');
  });
  it('cuts a long path in the middle, keeping the first and last part', () => {
    expect(shortUrl('https://www.example.com/recipes/main-dishes/beef/hungarian-goulash')).toBe('example.com/recipes/…/hungarian-goulash');
    expect(shortUrl('https://example.com/' + 'x'.repeat(80)).length).toBe(48);
  });
  it('shows accents as letters, and leaves anything that is not a web address as it is', () => {
    expect(shortUrl('https://example.com/gul%C3%A1%C5%A1')).toBe('example.com/guláš');
    expect(shortUrl('not a link')).toBe('not a link');
  });
});
