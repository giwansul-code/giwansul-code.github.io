/* التشفير الذي يستعمله القفل. يعمل في المتصفح وفي Node (tools/publish.mjs).

   كيف يعمل القفل:
   - الأسئلة كلها في ملف واحد مشفّر data.bin بمفتاح واحد هو «مفتاح الأسئلة».
   - كل هاتف يصنع لنفسه مفتاحين: عام يُرسل مع الطلب، وخاص لا يمكن نسخه من الهاتف.
   - عند الموافقة تلف لوحة التحكم مفتاح الأسئلة بمفتاح الهاتف العام وبكود الطالب معًا (seal).
     لذلك لا يفتحه إلا هذا الهاتف وبهذا الكود (unseal).
   - الحظر يعني حذف سطر الهاتف من القائمة. */
globalThis.vault = (() => {
  const { subtle } = crypto;
  const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
  const utf8 = (text) => new TextEncoder().encode(text);
  const toText = (bytes) =>
    btoa(String.fromCharCode(...new Uint8Array(bytes)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

  // معرّف الهاتف ورقم الطلب محسوبان من مفتاحه العام
  async function identify(pub) {
    const hash = new Uint8Array(await subtle.digest('SHA-256', toBytes(pub)));
    return { id: toText(hash).slice(0, 16), number: String((hash[0] * 256 + hash[1]) % 10000).padStart(4, '0') };
  }
  async function newDevice() {
    const pair = await subtle.generateKey(CURVE, false, ['deriveBits']);
    const pub = toText(await subtle.exportKey('raw', pair.publicKey));
    return { pub, key: pair.privateKey, ...(await identify(pub)) };
  }

  const newKey = () => crypto.getRandomValues(new Uint8Array(32));
  const newCode = () => String((crypto.getRandomValues(new Uint32Array(1))[0] % 90000000) + 10000000);
  // يقبل الأرقام العربية ٠-٩ والفراغات
  const cleanCode = (text) => text.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');

  async function mix(privateKey, pub, code) {
    const other = await subtle.importKey('raw', toBytes(pub), CURVE, false, []);
    const shared = await subtle.deriveBits({ name: 'ECDH', public: other }, privateKey, 256);
    const base = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: utf8('theorieweg'), info: utf8(code) },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  }
  async function encrypt(key, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const box = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
    const all = new Uint8Array(12 + box.length);
    all.set(iv);
    all.set(box, 12);
    return all;
  }
  const decrypt = (key, all) => subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));

  // مفتاح الأسئلة لهاتف واحد وكود واحد. النتيجة نص يُكتب في access.json
  async function seal(contentKey, pub, code) {
    const once = await subtle.generateKey(CURVE, false, ['deriveBits']);
    const box = await encrypt(await mix(once.privateKey, pub, code), contentKey);
    return `${toText(await subtle.exportKey('raw', once.publicKey))}.${toText(box)}`;
  }
  async function unseal(text, privateKey, code) {
    const [pub, box] = text.split('.');
    return new Uint8Array(await decrypt(await mix(privateKey, pub, code), toBytes(box)));
  }

  /* كود مراجعي متجر Google Play وكود الرابط المباشر: 24 رقمًا، ويعملان على أي هاتف بلا طلب.
     طوله هو ما يحميه، لأن مفتاح الأسئلة الملفوف به موجود في الموقع العام (review.txt) */
  const REVIEW = 24;
  async function reviewKey(code) {
    const base = await subtle.importKey('raw', utf8(code), 'HKDF', false, ['deriveKey']);
    const how = { name: 'HKDF', hash: 'SHA-256', salt: utf8('theorieweg'), info: utf8('review') };
    return subtle.deriveKey(how, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const sealReview = async (contentKey, code) => toText(await encrypt(await reviewKey(code), contentKey));
  // في الملف سطر لكل كود. نجرّبها كلها
  async function unsealReview(text, code) {
    const key = await reviewKey(code);
    return new Uint8Array(await Promise.any(text.split(/\s+/).map((line) => decrypt(key, toBytes(line)))));
  }

  const through = (bytes, stream) => new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  const contentKeyOf = (raw) => subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function lockData(text, contentKey) {
    return encrypt(await contentKeyOf(contentKey), await through(utf8(text), new CompressionStream('gzip')));
  }
  async function openData(buffer, contentKey) {
    const zipped = await decrypt(await contentKeyOf(contentKey), new Uint8Array(buffer));
    return new TextDecoder().decode(await through(zipped, new DecompressionStream('gzip')));
  }

  return { identify, newDevice, newKey, newCode, cleanCode, seal, unseal, REVIEW, sealReview, unsealReview, lockData, openData, toText, toBytes, utf8 };
})();
