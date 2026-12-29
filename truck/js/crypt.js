/* تشفير ملف الأسئلة data.bin. المفتاح محسوب من الأرقام التي في الرابط المباشر (lock/link.txt).
   يعمل في المتصفح وفي Node (tools/publish.mjs). */
globalThis.crypt = (() => {
  const { subtle } = crypto;
  const utf8 = (text) => new TextEncoder().encode(text);
  async function keyOf(code) {
    const base = await subtle.importKey('raw', utf8(code), 'HKDF', false, ['deriveKey']);
    const how = { name: 'HKDF', hash: 'SHA-256', salt: utf8('trucktheorie'), info: utf8('data') };
    return subtle.deriveKey(how, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const through = (bytes, stream) => new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  async function lock(text, code) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const zipped = await through(utf8(text), new CompressionStream('gzip'));
    const box = await subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(code), zipped);
    return new Uint8Array(await new Blob([iv, box]).arrayBuffer());
  }
  async function open(buffer, code) {
    const all = new Uint8Array(buffer);
    const zipped = await subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await keyOf(code), all.slice(12));
    return new TextDecoder().decode(await through(zipped, new DecompressionStream('gzip')));
  }
  return { lock, open };
})();
