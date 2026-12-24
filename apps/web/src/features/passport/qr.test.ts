import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';

import { qrPath } from './qr';

describe('passport QR', () => {
  it('draws exactly the dark modules of the code for the URL', () => {
    const url = 'https://herbproof.example/p/abc123';
    const { size, d } = qrPath(url);
    const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
    expect(size).toBe(qr.modules.size);
    const dark = Array.from(qr.modules.data).filter(Boolean).length;
    expect(d.match(/M/g)?.length).toBe(dark);
    // Finder pattern: the top-left corner module is dark.
    expect(d.startsWith('M0 0h1v1h-1z')).toBe(true);
  });
});
