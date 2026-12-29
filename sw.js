/* يجعل الموقع يعمل بلا إنترنت بعد أول فتح. القوائم الثلاث يملؤها tools/publish.mjs.
   - ملفات الموقع: من الإنترنت أولًا، ومن الهاتف إذا لم يوجد اتصال.
   - الصور: من الهاتف أولًا. بصمة الصورة جزء من عنوانها المحفوظ، فالصورة المعدّلة تُنزّل من جديد.
   - لوحة التحكم وقائمة الهواتف المسموحة لا تُحفظ أبدًا. */
const VERSION = '780895fdee';
const SHELL = ['index.html', 'privacy.html', 'css/style.css', 'data.bin', 'manifest.webmanifest', 'icon-192.png', 'js/config.js', 'js/icons.js', 'js/vault.js', 'js/period.js', 'js/lock.js', 'js/app.js'];
const IMAGES = {"img/bg-brick5.webp":"751bcffa44","img/bg-city1.webp":"5d44136e7f","img/bg-city2.webp":"3036374502","img/bg-city3.webp":"dded2f8e6d","img/bg-city4.webp":"afb6250809","img/bg-city6.webp":"423c738eca","img/bg-rural10.webp":"4bbd206353","img/bg-rural7.webp":"5714c98095","img/bg-rural8.webp":"bb16c8e5b7","img/bg-rural9.webp":"b21813300c","img/bg-tunnel13.webp":"2d538d35bb","img/bg-tunnel14.webp":"9f97b013dd","img/bg-way11.webp":"b3602789cb","img/bg-way12.webp":"c26ec2901f","img/q00.webp":"9a7a2661ec","img/q01.webp":"2119890c4b","img/q02.webp":"3595b51c15","img/q03.webp":"446f13e571","img/q04.webp":"cfddd6fe46","img/q05.webp":"c73af42d7c","img/q06.webp":"b508fd21e4","img/q07.webp":"216f849a5f","img/q08.webp":"66f10fa617","img/q09.webp":"a5f9fab58c","img/q10.webp":"8f860184eb","img/q11.webp":"0bf14a123f","img/q12.webp":"0946156c4c","img/q13.webp":"313f3e2eb2","img/q14.webp":"672adea90c","img/q15.webp":"36fa3b0306","img/q16.webp":"5dea9cbfa9","img/q17.webp":"d92d0711ce","img/q18.webp":"c40201c039","img/q19.webp":"d0c630a84f","img/q20.webp":"87eb7bf3aa","img/q21.webp":"5d4536e873","img/q22.webp":"ec16293c97","img/q23.webp":"d9ea097804","img/q24.webp":"5923d9d434","img/q25.webp":"a2722e2254","img/q26.webp":"ca0ed5a21f","img/q27.webp":"218841c6cb","img/q28.webp":"6da9b3946b","img/q29.webp":"53928ae879","img/q30.webp":"35a087fa76","img/q31.webp":"b223341e14","img/q32.webp":"42b1e4d163","img/q33.webp":"a7b8ea9f02","img/q34.webp":"ffe42ff5f7","img/q35.webp":"72864a600e","img/q36.webp":"a8f6992e66","img/q37.webp":"e3d9b31ad2","img/q38.webp":"39f5427e8d","img/q39.webp":"7aac2da5dd","img/q40.webp":"241ec668a4","img/q41.webp":"1cc36521bd","img/q42.webp":"d421a5ea0f","img/q43.webp":"795025efad","img/q44.webp":"2b35bfdb7d","img/q45.webp":"ae4b5fed6c","img/q46.webp":"b1e9cabdf5","img/q47.webp":"0ce2c9ac1b","img/q48.webp":"3fbf248212","img/q49.webp":"11185d2ac9","img/q50.webp":"0c788b7dc9","img/q51.webp":"0ea422c49a","img/q52.webp":"4b219b19bf","img/q53.webp":"da946d7f99","img/q54.webp":"4278794f29","img/q55.webp":"b7e83e1a1d","img/q56.webp":"6b325ab74e","img/q57.webp":"906aaced90","img/q58.webp":"d53b27b308","img/q59.webp":"077b09818e","img/q60.webp":"0cff69e036","img/s001.webp":"3f3878d7fb","img/s002.webp":"aedbbdd5f1","img/s003.webp":"54c290cffe","img/s004.webp":"242c18371f","img/s005.webp":"1788246b9e","img/s006.webp":"f0a0a3741a","img/s007.webp":"df878823ff","img/s008.webp":"3839ccedbd","img/s009.webp":"d33e814276","img/s010.webp":"894ce69caf","img/s011.webp":"0a4c4b1388","img/s012.webp":"d4b33c6e2a","img/s013.webp":"2abdf8811c","img/s014.webp":"322a53f6f7","img/s015.webp":"b7d66d2e90","img/s016.webp":"b6387852fb","img/s017.webp":"e0134d32ed","img/s018.webp":"6db2b72498","img/s019.webp":"dd18f75b03","img/s020.webp":"e95c433fc7","img/s021.webp":"a050036c2f","img/s022.webp":"cc34a20b9b","img/s023.webp":"296c2db40d","img/s024.webp":"398c92b428","img/s025.webp":"aa645a317c","img/s026.webp":"d02f7a6e21","img/s027.webp":"9f135c9623","img/s028.webp":"5fb7a78430","img/s029.webp":"2ce4e9d296","img/s030.webp":"ee20697970","img/s031.webp":"935fcfc320","img/s032.webp":"4d1e496189","img/s033.webp":"f3215a1f3f","img/s034.webp":"8f7cbd8201","img/s035.webp":"5706f617e9","img/s036.webp":"d1d1e099e2","img/s037.webp":"e16095c612","img/s038.webp":"a36d51a2e9","img/s039.webp":"6069aa9e31","img/s040.webp":"444b2e2aee","img/s041.webp":"4b2379f247","img/s042.webp":"3f5ac823ae","img/s043.webp":"ea5cf7fae3","img/s044.webp":"40caad0ddf","img/s045.webp":"f9e04c6571","img/s046.webp":"06a9709281","img/s047.webp":"47bc75c61d","img/s048.webp":"05c3d8e2fd","img/s049.webp":"f1cbf60ea8","img/s050.webp":"e5dfab0d51","img/s051.webp":"40529af37a","img/s052.webp":"32f6a21c9c","img/s053.webp":"4a41648a6f","img/s054.webp":"d047a56c2d","img/s055.webp":"228fcf528d","img/s056.webp":"e2737e3a0f","img/s057.webp":"ee72f998a8","img/s058.webp":"e11706751b","img/s059.webp":"0acf683e81","img/s060.webp":"b6f2ace7f5","img/s061.webp":"31926bb164","img/s062.webp":"569d116002","img/s063.webp":"0f2e41fe20","img/s064.webp":"a60a2186af","img/s065.webp":"4279558174","img/s066.webp":"a94d131bbd","img/s067.webp":"234be586b7","img/s068.webp":"500967935e","img/s069.webp":"4b45542502","img/s070.webp":"acb22480f6","img/s071.webp":"9d7e86c3d7","img/s072.webp":"28cef82fb2","img/s073.webp":"07c001679f","img/s074.webp":"b601d2e104","img/s075.webp":"59fbe6792e","img/s076.webp":"709f2bf17b","img/s077.webp":"495f48d3a5","img/s078.webp":"6852e3a42f","img/s079.webp":"8fadc1c4a7","img/s080.webp":"da607e67c0","img/s081.webp":"02814fdae9","img/s082.webp":"8388aaf5f9","img/s083.webp":"403b3b0bd9","img/s084.webp":"5769fe0ea2","img/s085.webp":"0893f6591b","img/s086.webp":"a181e47d7d","img/s087.webp":"506413825f","img/s088.webp":"74802e9fae","img/s089.webp":"911dff0aa5","img/s090.webp":"78e79c3e2a","img/s091.webp":"c2144f7eba","img/s092.webp":"78497c40b2","img/s093.webp":"868cd9d8a5","img/s094.webp":"22bf1edc35","img/s095.webp":"1a21e9f0cf","img/s096.webp":"992763cc8d","img/s097.webp":"4058deaf09","img/s098.webp":"1bec98255b","img/s099.webp":"c9af0abd20","img/s100.webp":"30b14aca3d","img/s101.webp":"5e55658403","img/s102.webp":"982530a8ea","img/s103.webp":"1166c99b96","img/s104.webp":"e51c548468","img/s105.webp":"e6c9619441","img/s106.webp":"6300bf07c7","img/s107.webp":"62346eca79","img/s108.webp":"772bdd2492","img/s109.webp":"74a24cee73","img/s110.webp":"e1dddc0527","img/s111.webp":"cb9d02cc4b","img/s112.webp":"8ffb0693aa","img/s113.webp":"5f96864d70","img/s114.webp":"cb22d1dcd1","img/s115.webp":"36c21492ef","img/s116.webp":"30777eef94","img/s117.webp":"a4d9808a71","img/s118.webp":"f0b6eafa79","img/s119.webp":"f25a1e1c27","img/s120.webp":"9854c06cfc","img/s121.webp":"17d78c5b0e","img/s122.webp":"052907732c","img/s123.webp":"7f2a17a847","img/s124.webp":"ce2cf1b36e","img/s125.webp":"9131340a44","img/s126.webp":"7b28ebcfbc","img/s127.webp":"b61d59f69b","img/s128.webp":"45bc47be28","img/s129.webp":"9b92fbf4a3","img/s130.webp":"55e8e50d85","img/s131.webp":"c96966638a","img/s132.webp":"88cbd9a983","img/s133.webp":"d23941ebd8","img/s134.webp":"b1d1c27147","img/s135.webp":"0d83cec45b","img/s136.webp":"09e339ba43","img/s137.webp":"5de2f4a136","img/s138.webp":"6a5761c772","img/s139.webp":"a40455b629","img/s140.webp":"597f3034b9","img/s141.webp":"c362889d1b","img/s142.webp":"6612135255","img/s143.webp":"fdc6b642ba","img/s144.webp":"bb60171a87","img/s145.webp":"daacccbe7d","img/s146.webp":"e1d226eb83","img/s147.webp":"1fb396cadd","img/s148.webp":"671734cbcd","img/s149.webp":"1cc7d6cc8e","img/s150.webp":"15ed3d67a3","img/s151.webp":"61813a9b4a","img/s152.webp":"f9c0b0ceda","img/s153.webp":"c85d373d14","img/s154.webp":"29e9a68985","img/t01.webp":"0278659aad","img/t02.webp":"51957c9679","img/t03.webp":"2f192065ee","img/t04.webp":"61efb3e1f8","img/t05.webp":"73e09ec5d3","img/t06.webp":"1ce274e6b6","img/t07.webp":"663cbb65fc","img/t08.webp":"a1c11e32e6","img/t09.webp":"4764ee9207","img/t10.webp":"ec9288c352","img/t11.webp":"b268709e2b","img/t12.webp":"8d28240414","img/t13.webp":"33cb18e4c7","img/t14.webp":"50e3fa4a80","img/t15.webp":"312038eb93","img/t16.webp":"704464217e","img/t17.webp":"3ee2a40dc6","img/t18.webp":"b22426a6da","img/t19.webp":"f3e705b348","img/t20.webp":"cab2992a17","img/t21.webp":"09f0ce8a9e","img/t22.webp":"ed15724f59","img/t23.webp":"2108fab3bc","img/t24.webp":"a30ec61680","img/t25.webp":"d88c3d4a5d","img/t26.webp":"3c4db81fe6","img/t27.webp":"03faa752f9","img/t28.webp":"6ed2a07636","img/t29.webp":"34c5b9ee84","img/t30.webp":"71051365f0","img/t31.webp":"b778ee2399","img/t32.webp":"82133f2edd","img/t33.webp":"9f57a65295","img/t34.webp":"d252aa5661","img/t35.webp":"0ed5281764"};
const FILES = 'files';
const PICTURES = 'pictures';
const FONTS = 'fonts';
const WAIT = 6000; // بعد هذا الوقت نستعمل النسخة المحفوظة إن وُجدت

const nameOf = (url) => url.pathname.slice(new URL(registration.scope).pathname.length) || 'index.html';
const pictureKey = (name) => `${name}?${IMAGES[name]}`;

self.addEventListener('install', (e) => {
  self.skipWaiting(); // آمن هنا، لأن الملفات تأتي من الإنترنت أولًا في كل الأحوال
  e.waitUntil(caches.open(FILES).then((c) => c.addAll(SHELL.map((name) => new Request(name, { cache: 'no-cache' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      await clients.claim();
      const keep = new Set(Object.keys(IMAGES).map((name) => new URL(pictureKey(name), registration.scope).href));
      const pictures = await caches.open(PICTURES);
      for (const request of await pictures.keys()) if (!keep.has(request.url)) await pictures.delete(request);
    })(),
  );
});

async function file(request, name) {
  const cache = await caches.open(FILES);
  const fresh = fetch(request).then(async (answer) => {
    if (answer.ok) await cache.put(name, answer.clone());
    return answer;
  });
  const late = new Promise((done) => setTimeout(done, WAIT));
  const first = await Promise.race([fresh, late]).catch(() => {});
  if (first?.ok) return first;
  return (await cache.match(name)) || fresh;
}
async function picture(name) {
  const cache = await caches.open(PICTURES);
  const key = pictureKey(name);
  const old = await cache.match(key);
  if (old) return old;
  const answer = await fetch(key);
  if (answer.ok) await cache.put(key, answer.clone());
  return answer;
}
async function font(request) {
  const cache = await caches.open(FONTS);
  const old = await cache.match(request);
  if (old) return old;
  const answer = await fetch(request);
  if (answer.ok || answer.type === 'opaque') await cache.put(request, answer.clone());
  return answer;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return; // طلب ساعة الموقع يذهب إلى الإنترنت دائمًا
  const url = new URL(e.request.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return e.respondWith(font(e.request));
  if (url.origin !== location.origin) return;
  const name = nameOf(url);
  if (IMAGES[name]) e.respondWith(picture(name));
  else if (SHELL.includes(name)) e.respondWith(file(e.request, name));
});

// بعد دخول الطالب تطلب الصفحة تنزيل كل الصور
self.addEventListener('message', (e) => {
  if (e.data !== 'images') return;
  e.waitUntil(
    (async () => {
      const names = Object.keys(IMAGES);
      const next = async () => {
        for (let name; (name = names.shift()); ) await picture(name);
      };
      await Promise.all([next(), next(), next(), next()]).catch(() => {}); // ما لم يكتمل يُستكمل في الفتح القادم
    })(),
  );
});
