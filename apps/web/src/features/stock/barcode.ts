// D108: loaded only when STOCK opens the camera, so the page itself stays small.
import { BarcodeDetector as ZXingDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

// the reader's .wasm comes from our own server (a Vite asset), never from a CDN
prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
  },
});

/** The barcodes on an Apple box label: the serial and the IMEI are Code 128; the others are filtered out by the caller. */
const FORMATS = ['code_128', 'code_39', 'data_matrix'] as const;

export interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

type NativeDetector = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};

/** The browser's own reader where it has one for Code 128 (Chrome on Android), else the zxing-wasm one (Safari on iPhone). */
export async function makeDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats();
      if (supported.includes('code_128')) return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) });
    } catch {
      // fall back to zxing-wasm
    }
  }
  return new ZXingDetector({ formats: [...FORMATS] });
}

/** D221: the barcodes on a product box or price tag (EAN/UPC), for the stock check. */
const PRODUCT_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'] as const;

export async function makeProductDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats();
      const formats = PRODUCT_FORMATS.filter((f) => supported.includes(f));
      if (formats.includes('ean_13')) return new Native({ formats });
    } catch {
      // fall back to zxing-wasm
    }
  }
  return new ZXingDetector({ formats: [...PRODUCT_FORMATS] });
}
