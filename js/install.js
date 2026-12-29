/* صفحة التثبيت install.html. الرابط الذي يُرسل إلى الطلاب الجدد.
   في أندرويد والكمبيوتر يفتح الزر نافذة التثبيت. في الآيفون لا تسمح Apple بذلك، فيعرض الزر الخطوات */
(() => {
  const button = document.querySelector('#install');
  const steps = document.querySelector('#steps');
  const agent = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  const phone = apple || /Android/.test(agent);
  const list = (lines) => `<div class="note"><ol>${lines.map((line) => `<li>${line}</li>`).join('')}</ol></div>`;
  const HOW = apple
    ? ['افتح هذه الصفحة في متصفح <bdi>Safari</bdi>.', 'اضغط زر المشاركة: مربع يخرج منه سهم إلى الأعلى. قد تجده داخل زر النقاط الثلاث.', 'اختر «إضافة إلى الشاشة الرئيسية» <bdi>(Add to Home Screen)</bdi>.', 'اضغط «إضافة» <bdi>(Add)</bdi>.']
    : phone
      ? ['افتح هذه الصفحة في متصفح <bdi>Chrome</bdi>.', 'اضغط النقاط الثلاث ⋮ في أعلى المتصفح.', 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'اضغط «تثبيت».']
      : ['افتح هذه الصفحة في متصفح <bdi>Chrome</bdi> أو <bdi>Edge</bdi>.', 'اضغط أيقونة التثبيت في آخر شريط العنوان.', 'اضغط «تثبيت».'];
  const done = () => {
    button.hidden = true;
    steps.innerHTML = '<p class="note"><b>تم التثبيت.</b> افتح التطبيق من أيقونته بين تطبيقاتك.</p>';
  };
  if (!phone) button.textContent = 'ثبّت التطبيق على جهازك';

  let prompt; // نافذة التثبيت التي يعطينا إياها المتصفح
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
    steps.innerHTML = '';
  });
  addEventListener('appinstalled', done);
  button.addEventListener('click', async () => {
    if (!prompt) return (steps.innerHTML = list(HOW));
    const asked = prompt;
    prompt = undefined; // النافذة تُستعمل مرة واحدة
    asked.prompt();
    if ((await asked.userChoice).outcome === 'accepted') steps.innerHTML = '<p class="note">يجري التثبيت…</p>';
  });
})();
