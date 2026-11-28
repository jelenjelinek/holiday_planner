import { describe, expect, it } from 'vitest';
import { decodePolyline6 } from '../shared/polyline';

describe('road route geometry', () => {
  it('decodes 6-digit encoded polylines to lon/lat pairs', () => {
    // Two points: (lat 49.2, lon 16.61) then (lat 48.21, lon 16.37), encoded with precision 6.
    const enc = (n: number) => { let v = n < 0 ? ~(n << 1) : n << 1; let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
    const str = enc(49200000) + enc(16610000) + enc(48210000 - 49200000) + enc(16370000 - 16610000);
    expect(decodePolyline6(str)).toEqual([[16.61, 49.2], [16.37, 48.21]]);
  });
});
