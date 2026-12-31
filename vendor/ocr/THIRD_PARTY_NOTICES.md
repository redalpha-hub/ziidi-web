# OCR asset notices

The local OCR implementation is Tesseract.js 7.0.0, licensed under Apache
License 2.0. Its local WebAssembly core is `tesseract.js-core` 6.1.2, also
licensed under Apache License 2.0. The complete package license texts are in
`LICENSE-tesseract.js.md` and `LICENSE-tesseract.js-core`.

The English trained data is from `@tesseract.js-data/eng` 1.0.0
(`https://github.com/naptha/tessdata`), whose published package metadata
declares the MIT License. The package does not include a separate license
file. Its MIT terms are reproduced here:

MIT License

Copyright attribution: Balearica and contributors Balearica and jeromewu, as
identified in the `@tesseract.js-data/eng` package metadata.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

All OCR scripts, WebAssembly binaries, and the compressed English data are
bundled locally. The application does not load OCR code or language data from a
CDN at runtime.
