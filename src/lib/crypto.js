/**
 * Web Crypto AES-GCM + PBKDF2 encryption for the private Diary.
 * The passphrase is NEVER stored anywhere. If forgotten, entries cannot be recovered.
 */

const ITERATIONS = 210_000;

function toBase64(bytes) {
  let binary = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(passphrase, saltBytes) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptDiaryPayload(payload, passphrase) {
  if (!passphrase) throw new Error('Passphrase is required to encrypt diary entries.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  return {
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptDiaryPayload({ salt, iv, ciphertext }, passphrase) {
  if (!passphrase) throw new Error('Passphrase is required to unlock diary.');
  const saltBytes = fromBase64(salt);
  const ivBytes = fromBase64(iv);
  const cipherBytes = fromBase64(ciphertext);
  const key = await deriveKey(passphrase, saltBytes);

  try {
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes },
      key,
      cipherBytes
    );
    const json = new TextDecoder().decode(plainBuffer);
    return JSON.parse(json);
  } catch {
    throw new Error('Incorrect passphrase or corrupted entry.');
  }
}
