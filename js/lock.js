/* صفحة الدخول في موقع GitHub: الطالب يكتب اسمه، يرسل الطلب، ثم يدخل بالكود.
   بعد التحقق نفك تشفير الأسئلة ونشغّل js/app.js. شرح القفل في js/vault.js */
(() => {
  const { SITE, vault, icon, period } = window;
  const app = document.querySelector('#app');
  const nav = document.querySelector('nav');
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const CHECK_EVERY = 5 * 60000; // كل كم نتأكد أن الطالب لم يُحظر ولم تنته مدته

  const OFFLINE_DAYS = 7; // كم يومًا يعمل التطبيق بلا إنترنت بعد آخر تحقق ناجح

  /* ---------- ما يُحفظ على الهاتف: الاسم والمفتاح والكود، وآخر موافقة (pass) ---------- */
  const store = (mode, act) =>
    new Promise((done, fail) => {
      const open = indexedDB.open('theorieweg', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('lock');
      open.onerror = () => fail(open.error);
      open.onsuccess = () => {
        const change = open.result.transaction('lock', mode);
        const request = act(change.objectStore('lock'));
        change.oncomplete = () => done(request.result);
        change.onerror = change.onabort = () => fail(change.error);
      };
    });
  const load = () => store('readonly', (s) => s.get('me'));
  const save = (me) => store('readwrite', (s) => s.put(me, 'me'));
  let me;

  /* ---------- ساعة الموقع ----------
     مدة الاشتراك تُحسب بساعة الموقع، فلا يفيد تغيير تاريخ الهاتف */
  let clock = { time: Date.now(), since: performance.now() };
  const today = () => period.day(clock.time + performance.now() - clock.since);
  async function setClock() {
    try {
      const answer = await fetch('js/config.js', { method: 'HEAD', cache: 'no-store' });
      const time = Date.parse(answer.headers.get('date'));
      if (time) clock = { time, since: performance.now() };
    } catch {}
  }

  /* ---------- قائمة الهواتف المسموحة ----------
     الملف العام السريع قد يتأخر 5 دقائق، فإذا لم يسمح لهذا الهاتف نسأل GitHub مباشرة.
     النتيجة في state:  open مسموح، missing بلا موافقة أو محظور، over انتهت المدة، offline لم نستطع أن نعرف */
  async function permission(code) {
    if (code?.length === vault.REVIEW) return review();
    const file = `${SITE.owner}/${SITE.site}`;
    const places = [
      [`https://raw.githubusercontent.com/${file}/${SITE.branch}/access.json`, {}],
      [`https://api.github.com/repos/${file}/contents/access.json?ref=${SITE.branch}`, { Accept: 'application/vnd.github.raw+json' }],
    ];
    await setClock();
    let seen = { state: 'offline' };
    for (const [url, headers] of places) {
      try {
        const answer = await fetch(url, { cache: 'no-store', headers });
        if (!answer.ok && answer.status !== 404) continue;
        const list = answer.ok ? await answer.json() : {};
        const line = list.phones?.[me.id];
        const until = list.until?.[me.id];
        seen = { line, until, state: period.over(until, today()) ? 'over' : line ? 'open' : 'missing' };
        if (seen.state === 'open') break;
      } catch {}
    }
    return seen;
  }
  // كود المراجعين وكود الرابط المباشر: يعملان ما دام سطرهما موجودًا في review.txt
  async function review() {
    try {
      const answer = await fetch('review.txt', { cache: 'no-store' });
      if (answer.ok) return { state: 'open', line: (await answer.text()).trim() };
      return { state: answer.status === 404 ? 'missing' : 'offline' };
    } catch {
      return { state: 'offline' };
    }
  }
  // بلا إنترنت نعتمد على آخر موافقة، لأيام قليلة، وبشرط ألا تكون ساعة الهاتف قد أُرجعت
  function lastPass() {
    const { line, until, at } = me.pass || {};
    const passed = Date.now() - at;
    if (!line || !(passed >= 0 && passed <= OFFLINE_DAYS * 86400000)) return { state: 'offline' };
    return { line, until, state: period.over(until, period.day(Date.now())) ? 'over' : 'open' };
  }

  /* ---------- الشاشات ---------- */
  const page = (content, first) => {
    nav.hidden = true;
    app.innerHTML = first
      ? `<section class="hero"><div class="wrap">
          <div class="pic"><img src="img/q24.webp" width="960" height="600" alt=""></div>
          <div><h1><bdi class="brand">Start<b>&amp;Theorie</b></bdi></h1><p class="tag">تيوري بالعربي مع مدرسة <bdi>Start&amp;Rijden</bdi></p><p>أسئلة بالصور مع التعليل، وامتحانات، ولوحات المرور. بالعربية مع ترجمة هولندية وإنكليزية.</p></div>
        </div></section><div class="wrap gate">${content}</div>`
      : `<header class="adminBar"><div><b><bdi class="brand">Start<b>&amp;Theorie</b></bdi></b></div></header><div class="wrap gate">${content}</div>`;
    scrollTo(0, 0);
  };
  const say = (text) => {
    const line = document.querySelector('#say');
    if (line) line.innerHTML = text;
  };
  // الآيفون يمسح بيانات الموقع إذا لم يُفتح أسبوعًا، إلا إذا أضيف إلى الشاشة الرئيسية
  const onIphone = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;

  const screens = {
    register() {
      page(
        `<h2>طلب الدخول</h2>
        <p>يعمل هذا التطبيق بموافقة صاحبه. اكتب اسمك ليصلك كود خاص بهاتفك.</p>
        ${onIphone ? '<p class="note">على الآيفون: أضف هذه الصفحة إلى الشاشة الرئيسية أولًا، ثم افتحها من هناك واكتب اسمك. هكذا لا يضيع الكود.</p>' : ''}
        <label for="name">الاسم الكامل</label>
        <input id="name" autocomplete="name" maxlength="60" value="${esc(me?.name || '')}">
        <p id="say" class="say" aria-live="polite"></p>
        <button class="go wide" data-gate="register">متابعة ${icon('next')}</button>
        <p class="muted">يرى اسمك صاحب التطبيق فقط، ويمكنك أن تطلب منه حذفه. <a href="privacy.html">سياسة الخصوصية</a></p>`,
        'first',
      );
    },
    waiting() {
      page(`<h2>بانتظار الموافقة</h2>
        <p>مرحبًا ${esc(me.name)}. أرسل طلبك إلى صاحب التطبيق، وعندما يوافق يرسل لك الكود. رقم طلبك <b><bdi>${me.number}</bdi></b>.</p>
        <div class="row">
          <a class="button go" href="${share(requestText())}" target="_blank" rel="noopener">${icon('send')} أرسل الطلب عبر واتساب</a>
          <button data-gate="copy">${icon('copy')} نسخ الطلب</button>
        </div>
        <label for="code">الكود الذي وصلك</label>
        <input id="code" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="40" placeholder="1234 5678">
        <p id="say" class="say" aria-live="polite"></p>
        <div class="row"><button class="go" data-gate="enter">${icon('key')} ادخل</button><button data-gate="rename">${icon('user')} تعديل الاسم</button></div>`);
    },
    blocked() {
      page(`<h2>توقف حسابك</h2>
        <p>أوقف صاحب التطبيق استعمالك له يا ${esc(me.name)}. تواصل معه إذا كان ذلك خطأ. رقم طلبك <b><bdi>${me.number}</bdi></b>.</p>
        <div class="row"><button class="go" data-gate="again">${icon('mistakes')} حاول مرة أخرى</button></div>`);
    },
    over(until) {
      page(`<h2>انتهت مدة اشتراكك</h2>
        <p>انتهت مدة اشتراكك يا ${esc(me.name)} في <bdi>${period.show(until)}</bdi>. اطلب من صاحب التطبيق أن يمددها، ثم يفتح التطبيق بالكود نفسه، ويبقى تقدمك محفوظًا.</p>
        <div class="row">
          <a class="button go" href="${share(requestText('طلب تمديد الاشتراك في تطبيق Start&Theorie', 'للتمديد افتح'))}" target="_blank" rel="noopener">${icon('send')} اطلب التمديد عبر واتساب</a>
          <button data-gate="again">${icon('mistakes')} حاول مرة أخرى</button>
        </div>`);
    },
    offline() {
      page(`<h2>لا يوجد اتصال</h2>
        <p>يعمل التطبيق بلا إنترنت ${OFFLINE_DAYS} أيام بعد آخر اتصال، ثم يحتاج إلى الإنترنت مرة واحدة. تأكد من الاتصال ثم حاول مرة أخرى.</p>
        <div class="row"><button class="go" data-gate="again">${icon('mistakes')} حاول مرة أخرى</button></div>`);
    },
    failed(message) {
      page(
        `<h2>لم يفتح التطبيق</h2><p>${message}</p><div class="row"><button class="go" data-gate="again">${icon('mistakes')} حاول مرة أخرى</button></div>`,
      );
    },
  };

  // الطلب الذي يصل إلى صاحب التطبيق. الرابط يفتح لوحة التحكم ومعها الاسم ومفتاح الهاتف العام
  const requestText = (title = 'طلب دخول إلى تطبيق Start&Theorie', open = 'للموافقة افتح') =>
    `${title}\nالاسم: ${me.name}\nرقم الطلب: ${me.number}\n\n${open}:\n${SITE.url}admin.html#${me.pub}.${vault.toText(vault.utf8(me.name))}`;
  const share = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

  /* ---------- الدخول ---------- */
  async function open(code) {
    const asked = await permission(code);
    const { state, line, until } = asked.state === 'offline' ? lastPass() : asked;
    // المحظور ومن انتهت مدته لا يبقى له دخول بلا إنترنت
    if (['missing', 'over'].includes(asked.state) && me.pass) await save((me = { ...me, pass: undefined }));
    if (state === 'over') screens.over(until);
    if (state !== 'open') return state;
    let key;
    try {
      key = code.length === vault.REVIEW ? await vault.unsealReview(line, code) : await vault.unseal(line, me.key, code);
    } catch {
      return 'wrong';
    }
    const file = await fetch('data.bin');
    if (!file.ok) throw new Error('data');
    Object.assign(window, JSON.parse(await vault.openData(await file.arrayBuffer(), key)));
    if (asked.state === 'open') await save((me = { ...me, code, pass: { line, until, at: clock.time } }));
    nav.hidden = false;
    const script = document.createElement('script');
    script.src = 'js/app.js';
    document.body.append(script);
    watch();
    saveImages();
    return 'open';
  }
  // نتأكد من وقت لآخر أن الطالب لم يُحظر ولم تنته مدته. إعادة التحميل تُظهر شاشة التوقف
  function watch() {
    let last = Date.now();
    const check = async () => {
      if (document.hidden || Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      if (['missing', 'over'].includes((await permission(me.code)).state)) location.reload();
    };
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
  }

  /* ---------- العمل بلا إنترنت (site/sw.js) ---------- */
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  // بعد الدخول ننزّل كل الصور مرة واحدة، إلا إذا كان توفير البيانات مفعّلًا
  async function saveImages() {
    if (navigator.connection?.saveData) return;
    (await navigator.serviceWorker?.ready)?.active?.postMessage('images');
  }

  async function begin() {
    if (!globalThis.DecompressionStream || !crypto?.subtle)
      return screens.failed('هذا المتصفح قديم. حدّث الهاتف أو المتصفح ثم حاول مرة أخرى.');
    try {
      me = await load();
    } catch {
      return screens.failed('افتح الرابط في متصفح عادي، وليس في التصفح الخاص.');
    }
    // الرابط المباشر: index.html#g ثم 24 رقمًا. يدخل بلا اسم ولا كود، ولا يغيّر كود طالب مسجّل
    const direct = /^#g(\d{24})$/.exec(location.hash)?.[1];
    if (direct && !me?.code) me = { ...(me || { ...(await vault.newDevice()), name: 'ضيف' }), code: direct };
    if (!me) return screens.register();
    if (!me.code) return screens.waiting();
    try {
      const state = await open(me.code);
      if (state === 'missing') screens.blocked();
      if (state === 'offline') screens.offline();
      if (state === 'wrong') {
        // أصدر صاحب التطبيق كودًا جديدًا لهذا الهاتف
        await save((me = { ...me, code: '' }));
        screens.waiting();
        say('تغيّر الكود. اكتب الكود الجديد الذي وصلك.');
      }
    } catch {
      screens.offline();
    }
  }

  const actions = {
    async register() {
      const name = document.querySelector('#name').value.trim().replace(/\s+/g, ' ');
      if (name.length < 3) return say('اكتب اسمك الكامل.');
      try {
        // عند تعديل الاسم يبقى مفتاح الهاتف نفسه
        const next = { ...(me || (await vault.newDevice())), name };
        await save(next);
        me = next;
        navigator.storage?.persist?.();
      } catch {
        return say('لم يُحفظ الاسم. افتح الرابط في متصفح عادي، وليس في التصفح الخاص.');
      }
      screens.waiting();
    },
    rename: () => screens.register(),
    async copy() {
      try {
        await navigator.clipboard.writeText(requestText());
        say('نُسخ الطلب. الصقه في رسالة إلى صاحب التطبيق.');
      } catch {
        say('لم يعمل النسخ. استعمل زر واتساب.');
      }
    },
    async enter() {
      const code = vault.cleanCode(document.querySelector('#code').value);
      if (code.length !== 8 && code.length !== vault.REVIEW) return say('الكود 8 أرقام.');
      say('يجري التحقق…');
      try {
        const state = await open(code);
        if (state === 'missing') say('لم تتم الموافقة على هذا الهاتف. الكود يعمل فقط على الهاتف الذي أُرسل منه الطلب.');
        if (state === 'wrong') say('الكود غير صحيح. تأكد من الأرقام.');
        if (state === 'offline') say('لا يوجد اتصال. حاول بعد قليل.');
      } catch {
        say('لا يوجد اتصال. حاول بعد قليل.');
      }
    },
    again: () => location.reload(),
  };
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-gate]');
    if (button) actions[button.dataset.gate]();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'name') actions.register();
    if (e.key === 'Enter' && e.target.id === 'code') actions.enter();
  });

  begin();
})();
