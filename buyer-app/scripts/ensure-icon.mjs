import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const base64Path = resolve('assets/icon.png.b64');
const iconPath = resolve('assets/icon.png');
if (!existsSync(base64Path)) {
  throw new Error('Missing assets/icon.png.b64 fallback source.');
}
mkdirSync(dirname(iconPath), { recursive: true });
const bytes = Buffer.from(readFileSync(base64Path, 'utf8').trim(), 'base64');
if (bytes.length < 1000 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
  throw new Error('Fallback Android icon is not a valid PNG.');
}
writeFileSync(iconPath, bytes);
console.log('Generated Android fallback icon:', bytes.length, 'bytes');
