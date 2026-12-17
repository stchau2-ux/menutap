# Sources and third-party materials

## Product category (general knowledge; re-check before pricing)
Many QR / digital menu SaaS tools exist (examples commonly marketed: Menutech, SoftRestaurant digital menus, various “QR menu” apps). Exact pricing changes often — re-check before listing.

## Third-party code in the product
| Piece | Source | Licence | Used for | Sellable reuse |
| --- | --- | --- | --- | --- |
| `app/qrcode.min.js` | https://github.com/davidshimjs/qrcodejs (QRCode.js by davidshimjs / Sangmin Shim) | MIT | Generate QR images in the browser | Yes — MIT allows commercial use and sale of copies when the copyright/permission notice is retained. Full text in `LICENCES.md` (buyer package) and below. |
| Local patches to `qrcode.min.js` | MenuTap (2026-12-17) | Same MIT base + MenuTap changes | Fix UTF-8 buffer reuse, remove hidden UTF-8 BOM, draw sharp squares, quiet zone on exports | Own patches on MIT code |

### MIT License text (QRCode.js)
Copyright (c) 2012 davidshimjs

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Check-only dependencies (not shipped to buyers)
| Piece | Source | Licence | Used for |
| --- | --- | --- | --- |
| jsqr | npm `jsqr` | Apache-2.0 (upstream) | Decode QR PNGs in headless checks |
| pngjs | npm `pngjs` | MIT | Read PNG pixels in checks |

These stay under `checks/` and are **not** included in the buyer zip.

## Materials considered and not included
No other third-party UI kits, fonts, or menu templates were copied into the product for this sale package. System fonts only (`system-ui`, Segoe UI, PingFang / Noto CJK names as fallbacks — not bundled font files).
