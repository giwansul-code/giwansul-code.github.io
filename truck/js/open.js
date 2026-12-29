/* يفتح الموقع المنشور: index.html#g ثم 24 رقمًا. نحفظ الأرقام، فيعمل الموقع بعدها بلا الرابط الكامل */
(async () => {
  const KEY = 'trucktheorie-link';
  const app = document.querySelector('#app');
  const say = (title, text) => {
    app.innerHTML = `<div class="wrap"><h2>${title}</h2><p>${text}</p><div class="row"><button class="go">حاول مرة أخرى</button></div></div>`;
    app.querySelector('button').onclick = () => location.reload();
  };
  let code = /^#g(\d{24})$/.exec(location.hash)?.[1];
  try {
    code ||= localStorage.getItem(KEY);
  } catch {}
  if (!code) return say('الرابط ناقص', 'افتح الرابط الكامل الذي وصلك.');
  if (!globalThis.DecompressionStream || !globalThis.crypt) return say('هذا المتصفح قديم', 'حدّث الهاتف أو المتصفح ثم حاول مرة أخرى.');
  let file;
  try {
    const answer = await fetch('data.bin', { cache: 'no-cache' });
    if (!answer.ok) throw new Error('data');
    file = await answer.arrayBuffer();
  } catch {
    return say('لا يوجد اتصال', 'تأكد من الإنترنت ثم حاول مرة أخرى.');
  }
  try {
    Object.assign(window, JSON.parse(await crypt.open(file, code)));
  } catch {
    return say('الرابط غير صالح', 'اطلب الرابط الجديد ممن أرسله إليك.');
  }
  try {
    localStorage.setItem(KEY, code);
  } catch {}
  document.querySelector('nav').hidden = false;
  const script = document.createElement('script');
  script.src = 'js/app.js';
  document.body.append(script);
})();
