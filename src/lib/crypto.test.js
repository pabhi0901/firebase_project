import { describe, it, expect } from 'vitest';
import { encryptDiaryPayload, decryptDiaryPayload } from './crypto';

describe('diary Web Crypto encryption', () => {
  it('encrypts and decrypts a diary entry with the correct passphrase', async () => {
    const payload = {
      title: 'Evening thoughts',
      body: 'Grateful for a quiet walk today.',
      mood: 'Peaceful',
      tags: ['gratitude', 'walk'],
    };
    const encrypted = await encryptDiaryPayload(payload, 'my-secret-passphrase');
    expect(encrypted.ciphertext).toBeTruthy();
    expect(encrypted.iv).toBeTruthy();
    expect(encrypted.salt).toBeTruthy();

    const decrypted = await decryptDiaryPayload(encrypted, 'my-secret-passphrase');
    expect(decrypted).toEqual(payload);
  });

  it('rejects decryption with the wrong passphrase', async () => {
    const encrypted = await encryptDiaryPayload({ body: 'Private' }, 'correct-pass');
    await expect(decryptDiaryPayload(encrypted, 'wrong-pass')).rejects.toThrow();
  });
});
