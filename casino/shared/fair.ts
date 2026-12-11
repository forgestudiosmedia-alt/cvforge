// "Provably fair" -satunnaisuus.
//
// Jokainen kierros käyttää kolmea arvoa:
//   serverSeed  – palvelimen salainen siemen; pelaaja näkee etukäteen vain sen SHA-256-tiivisteen
//   clientSeed  – pelaajan itse valittavissa oleva siemen
//   nonce       – kierroksen järjestysnumero saman siemenparin sisällä
//
// Satunnaisluvut: HMAC-SHA256(avain = serverSeed, viesti = `${clientSeed}:${nonce}:${cursor}`),
// jokaisesta 32 tavun tiivisteestä saadaan 8 lukua (4 tavua / luku) väliltä [0, 1).
// Kun pelaaja vaihtaa siemenparin, vanha serverSeed paljastetaan ja jokainen
// sillä pelattu kierros voidaan laskea uudelleen selaimessa.

export function bytesToFloats(bytes: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i + 4 <= bytes.length; i += 4) {
    out.push(bytes[i] / 256 + bytes[i + 1] / 256 ** 2 + bytes[i + 2] / 256 ** 3 + bytes[i + 3] / 256 ** 4);
  }
  return out;
}

export function fairMessage(clientSeed: string, nonce: number, cursor: number) {
  return `${clientSeed}:${nonce}:${cursor}`;
}

/** Selaimessa ja Nodessa toimiva (WebCrypto) toteutus todentamista varten. */
export async function fairFloatsAsync(serverSeed: string, clientSeed: string, nonce: number, count: number): Promise<number[]> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(serverSeed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const out: number[] = [];
  for (let cursor = 0; out.length < count; cursor++) {
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(fairMessage(clientSeed, nonce, cursor)));
    out.push(...bytesToFloats(new Uint8Array(sig)));
  }
  return out.slice(0, count);
}

export async function sha256Hex(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
