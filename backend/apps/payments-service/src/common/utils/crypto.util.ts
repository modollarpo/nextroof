import * as crypto from 'crypto';

function keyBuffer(key: string): Buffer {
  const k = (key ?? '').trim();
  if (k.length === 64 && /^[0-9a-fA-F]+$/.test(k)) return Buffer.from(k, 'hex');
  const buf = Buffer.from(k, 'utf8');
  if (buf.length >= 32) return buf.slice(0, 32);
  if (buf.length >= 24) return buf.slice(0, 24);
  if (buf.length >= 16) return buf.slice(0, 16);
  return Buffer.from(k.padEnd(32, '0'), 'utf8');
}

export function encrypt(text: string, key: string): string {
  if (!text) return text;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', keyBuffer(key), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

export function decrypt(text: string, key: string): string {
  if (!text) return text;
  const textParts = text.split(':');
  if (textParts.length < 2) return text;
  const iv = Buffer.from(textParts.shift()!, 'hex');
  const encryptedText = Buffer.from(textParts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', keyBuffer(key), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}
