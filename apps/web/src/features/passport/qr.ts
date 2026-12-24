// The passport QR (screen 29, P73): built on the server from the `qrcode` module matrix as one SVG
// path in `currentColor` (the page colours it with the --fg token on bg-card), so no raw colour
// and no client JS. Error correction M; one module = one unit, no quiet zone (the card pads it).
import QRCode from 'qrcode';

export function qrPath(text: string): { size: number; d: string } {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const { size, data } = qr.modules;
  let d = '';
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (data[y * size + x]) d += `M${String(x)} ${String(y)}h1v1h-1z`;
  return { size, d };
}
