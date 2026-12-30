/* لوحة التحكم: موافقة على الطلاب، إصدار الأكواد، مدة الاشتراك وتمديدها، الحظر، والحذف، والإعادة.
   المحذوف يبقى في القائمة الخاصة ومعه removed (تاريخ الحذف)، حتى يمكن أن يعود بالكود نفسه. «حذف نهائي» يمحوه.
   لا يوجد خادم. اللوحة تكتب في GitHub مباشرة بمفتاح صاحب التطبيق:
     المستودع الخاص  lock/students.json  الأسماء والأكواد والمدد
     المستودع العام   access.json         الهواتف المسموحة وآخر يوم لكل هاتف، بلا أسماء */
(() => {
  const { SITE, vault, icon, period } = window;
  const $ = (selector) => document.querySelector(selector);
  const app = $('#app');
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const TOKEN = 'theorieweg-admin';
  const NEW_TOKEN_URL =
    'https://github.com/settings/personal-access-tokens/new?' +
    new URLSearchParams({
      name: 'theorieweg-panel',
      description: 'لوحة التحكم في تطبيق Start&Theorie',
      target_name: SITE.owner,
      expires_in: 365,
      contents: 'write',
    });

  let token = '';
  let contentKey; // مفتاح الأسئلة، من المستودع الخاص
  let students = [];
  let request = null; // الطلب المفتوح الآن {pub, id, number, name}
  let message = ''; // آخر رسالة تظهر في أعلى اللوحة
  let busy = false;
  let asking = ''; // معرّف الطالب الذي نسأل عن حذفه
  let removedOpen = false; // هل قائمة المحذوفين مفتوحة
  let editing = ''; // معرّف الطالب الذي نغيّر مدته

  /* ---------- GitHub ---------- */
  const fail = (text, status) => Object.assign(new Error(text), { status, shown: true });
  async function github(repo, path, options = {}) {
    let answer;
    try {
      answer = await fetch(`https://api.github.com/repos/${SITE.owner}/${repo}/${path}`, {
        cache: 'no-store',
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          ...(options.body && { 'Content-Type': 'application/json' }),
        },
      });
    } catch {
      throw fail('لا يوجد اتصال بالإنترنت. حاول مرة أخرى.');
    }
    if (answer.status === 404) return null;
    if (answer.status === 401) throw fail('المفتاح غير صحيح أو انتهت مدته. أنشئ مفتاحًا جديدًا.', 401);
    if (answer.status === 403) throw fail('المفتاح لا يسمح بالحفظ. أنشئ مفتاحًا جديدًا واختر المستودعين.', 403);
    if (!answer.ok) throw fail(`لم يقبل GitHub الحفظ (${answer.status}). حاول مرة أخرى.`, answer.status);
    return answer.json();
  }
  async function read(repo, path, branch) {
    const file = await github(repo, `contents/${path}${branch ? `?ref=${branch}` : ''}`);
    return file && { sha: file.sha, text: new TextDecoder().decode(vault.toBytes(file.content.replace(/\s/g, ''))) };
  }
  async function write(repo, path, text, sha, branch) {
    let binary = '';
    for (const byte of vault.utf8(text)) binary += String.fromCharCode(byte);
    const body = JSON.stringify({ message: 'تحديث قائمة الطلاب', content: btoa(binary), sha, branch });
    if (!(await github(repo, `contents/${path}`, { method: 'PUT', body })))
      throw fail(`المفتاح لا يصل إلى المستودع ${repo}. أنشئ مفتاحًا جديدًا واختر المستودعين.`, 404);
  }

  async function loadAll() {
    const key = await read(SITE.source, 'lock/key.txt');
    if (!key) throw fail(`المفتاح لا يصل إلى المستودع ${SITE.source}. أنشئ مفتاحًا جديدًا واختر المستودعين.`, 404);
    contentKey = vault.toBytes(key.text.trim());
    const list = await read(SITE.source, 'lock/students.json');
    students = list ? JSON.parse(list.text).students : [];
  }
  // كل تغيير يبدأ من آخر نسخة محفوظة، حتى لا يضيع تغيير من هاتف آخر
  async function change(edit) {
    for (let left = 2; ; left--) {
      const file = await read(SITE.source, 'lock/students.json');
      const next = edit(file ? JSON.parse(file.text).students : []);
      try {
        await write(SITE.source, 'lock/students.json', JSON.stringify({ students: next }, null, 1) + '\n', file?.sha);
        students = next;
        break;
      } catch (error) {
        if (![409, 422].includes(error.status) || !left) throw error; // تغيّر الملف في هذه اللحظة، فنعيد المحاولة
      }
    }
    await publish();
  }
  // القائمة العامة تُحسب دائمًا من القائمة الخاصة
  async function publish() {
    const active = students.filter((s) => s.active);
    // من انتهت مدته يُحذف سطره، ويبقى تاريخه حتى يعرف التطبيق ماذا يقول له
    const phones = Object.fromEntries(active.filter((s) => !isOver(s)).map((s) => [s.id, s.sealed]));
    const until = Object.fromEntries(active.filter((s) => s.until).map((s) => [s.id, s.until]));
    const text = JSON.stringify({ phones, until }, null, 1) + '\n';
    const old = await read(SITE.site, 'access.json', SITE.branch);
    if (old?.text === text) return;
    if (!old && !(await github(SITE.site, `git/ref/heads/${SITE.branch}`))) {
      const main = await github(SITE.site, 'git/ref/heads/main');
      if (!main) throw fail(`المفتاح لا يصل إلى المستودع ${SITE.site}. أنشئ مفتاحًا جديدًا واختر المستودعين.`, 404);
      await github(SITE.site, 'git/refs', {
        method: 'POST',
        body: JSON.stringify({ ref: `refs/heads/${SITE.branch}`, sha: main.object.sha }),
      });
    }
    await write(SITE.site, 'access.json', text, old?.sha, SITE.branch);
  }

  /* ---------- مدة الاشتراك ---------- */
  const UNITS = { day: 'أيام', week: 'أسابيع', month: 'أشهر', year: 'سنة', open: 'مفتوح' };
  const MONTH = { count: 1, unit: 'month' };
  const pick = { new: { ...MONTH }, old: { ...MONTH } }; // المدة المختارة: لطلب جديد، أو لطالب موجود (editing)
  const today = () => period.day(Date.now());
  const isOver = (s) => period.over(s.until, today());
  // آخر يوم إذا بدأت المدة المختارة من يوم معيّن. الفارغ يعني مفتوحة
  const endFrom = (which, start) => (pick[which].unit === 'open' ? '' : period.add(start, pick[which].count, pick[which].unit));
  // التمديد يُضاف إلى المدة الحالية. إذا انتهت أو كانت مفتوحة يبدأ من اليوم
  const startOf = (s) => (s.until && !isOver(s) ? s.until : today());
  const dateOf = (until) => `<bdi>${period.show(until)}</bdi>`;
  function lasts(s) {
    if (!s.until) return 'المدة مفتوحة';
    if (isOver(s)) return `انتهت المدة في ${dateOf(s.until)}`;
    const left = period.left(s.until, today());
    return left ? `حتى ${dateOf(s.until)}، بقي ${period.words(left, 'day')}` : 'اليوم آخر يوم';
  }

  function picker(which) {
    const { count, unit } = pick[which];
    const off = busy ? 'disabled' : '';
    const units = Object.entries(UNITS)
      .map(([name, label]) => `<button data-do="unit" data-arg="${which} ${name}" aria-pressed="${name === unit}" ${off}>${label}</button>`)
      .join('');
    const step = (by, sign, label) => `<button data-do="step" data-arg="${which} ${by}" aria-label="${label}" ${off}>${sign}</button>`;
    return `<div class="period" data-which="${which}">
      <b>مدة الاشتراك</b>
      <div class="units">${units}</div>
      ${unit === 'open' ? '' : `<div class="count">${step(-1, '−', 'أقل')}<input data-count="${which}" inputmode="numeric" maxlength="3" aria-label="العدد" value="${count || ''}" ${off}>${step(1, '+', 'أكثر')}</div>`}
      <div class="result">${which === 'new' ? resultNew() : resultOld()}</div>
    </div>`;
  }
  const NO_COUNT = '<p>اكتب العدد.</p>';
  function resultNew() {
    const { count, unit } = pick.new;
    if (unit === 'open') return '<p>يعمل حتى تحظره أو تحدد له مدة.</p>';
    return count ? `<p>${period.words(count, unit)}، حتى نهاية يوم ${dateOf(endFrom('new', today()))}</p>` : NO_COUNT;
  }
  function resultOld() {
    const s = students.find((x) => x.id === editing);
    const { count, unit } = pick.old;
    const button = (act, look, text) => `<button class="${look}" data-do="${act}" data-arg="${s.id}" ${busy ? 'disabled' : ''}>${text}</button>`;
    let buttons;
    if (unit === 'open') buttons = s.until ? button('extend', 'go', `${icon('ok')} اجعلها مفتوحة`) : '<p>مدته مفتوحة الآن.</p>';
    else if (!count) buttons = NO_COUNT;
    else {
      buttons = button('extend', 'go', `${icon('ok')} ${s.until ? 'تمديد حتى' : 'تنتهي في'} ${dateOf(endFrom('old', startOf(s)))}`);
      if (s.until && !isOver(s)) buttons += button('restart', '', `ابدأ من اليوم: حتى ${dateOf(endFrom('old', today()))}`);
    }
    return `<div class="row">${buttons}<button data-do="closePeriod">إلغاء</button></div>`;
  }
  // يعيد رسم اختيار المدة وحده، فلا يضيع ما كُتب في بقية الصفحة
  function redrawPicker(which, arg) {
    $(`.period[data-which="${which}"]`).outerHTML = picker(which);
    $(`.period [data-arg="${arg}"]`)?.focus({ preventScroll: true });
  }
  function setUntil(id, end) {
    let done;
    run(
      async () => {
        await change((list) => list.map((s) => (s.id === id ? (done = { ...s, until: end(s) }) : s)));
        editing = '';
      },
      () => `مدة ${esc(done.name)} الآن ${done.until ? `حتى نهاية يوم ${dateOf(done.until)}` : 'مفتوحة'}. يعمل عنده الكود نفسه.`,
    );
  }

  /* ---------- الطلبات ---------- */
  // يقرأ الطلب من رابط واتساب، أو من نص ملصوق فيه الرابط
  async function readRequest(text) {
    const found = /#([\w-]{87})\.([\w-]+)/.exec(text);
    if (!found) return null;
    try {
      const name = new TextDecoder().decode(vault.toBytes(found[2])).slice(0, 60);
      return { pub: found[1], name, ...(await vault.identify(found[1])) };
    } catch {
      return null;
    }
  }
  const spaced = (code) => code.replace(/(\d{4})(?=\d)/, '$1 ');
  const share = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
  const codeText = (s) =>
    `تمت الموافقة على دخولك يا ${s.name}.\nالكود: ${spaced(s.code)}${s.until ? `\nيعمل حتى نهاية يوم ${period.show(s.until)}` : ''}\n\nافتح التطبيق على الهاتف نفسه، من المكان الذي أرسلت منه الطلب، واكتب الكود:\n${SITE.url}\nيعمل الكود على هاتفك فقط.`;
  const inviteText = `تطبيق للتدريب على امتحان القيادة النظري في هولندا، بالعربية:\n${SITE.url}\n\nافتح الرابط، اكتب اسمك، ثم أرسل لي الطلب لأرسل لك الكود.`;

  /* ---------- الشاشات ---------- */
  const note = () => (message ? `<p class="note" role="status">${message}</p>` : '');
  function drawLogin() {
    $('#logout').hidden = true;
    app.innerHTML = `<div class="wrap gate">
      <h2>فتح لوحة التحكم</h2>
      ${request ? `<p class="note">وصل طلب من ${esc(request.name)}. افتح اللوحة أولًا لتوافق عليه.</p>` : ''}
      <p>تحتاج مرة واحدة إلى مفتاح من حسابك في GitHub، حتى تستطيع اللوحة أن تحفظ قائمة الطلاب.</p>
      <ol>
        <li>افتح <a href="${NEW_TOKEN_URL}" target="_blank" rel="noopener">صفحة إنشاء المفتاح</a>. أغلب الخيارات مكتوبة فيها.</li>
        <li>عند <bdi>Repository access</bdi> اختر <bdi>Only select repositories</bdi>، ثم حدّد هذين المستودعين:<br><bdi>${SITE.source}</bdi><br><bdi>${SITE.site}</bdi></li>
        <li>اضغط <bdi>Generate token</bdi> وانسخ المفتاح.</li>
        <li>الصق المفتاح هنا.</li>
      </ol>
      <label for="token">المفتاح</label>
      <input id="token" type="password" autocomplete="off" dir="ltr" placeholder="github_pat_…">
      ${note()}
      <button class="go wide" data-do="login" ${busy ? 'disabled' : ''}>${icon('key')} ${busy ? 'يجري الفتح…' : 'افتح اللوحة'}</button>
      <p class="muted">يُحفظ المفتاح على هذا الجهاز فقط. لا ترسله لأحد، ولا تكتبه في أي محادثة.</p>
    </div>`;
  }

  function requestCard() {
    if (!request) return '';
    const known = students.find((s) => s.id === request.id);
    if (known) {
      let content = `<p>${lasts(known)}</p>`;
      if (!known.active) content = `<p>هذا الطالب ${known.removed ? 'محذوف' : 'محظور'}. إذا أعدته يعمل عنده الكود القديم نفسه.</p><div class="row">${restoreButton(known)}</div>`;
      else if (!isOver(known)) content += codeBlock(known);
      else content += editing === known.id ? picker('old') : `<div class="row">${periodButton(known)}</div>`;
      return `<div class="card"><h2>${esc(known.name)}</h2>${content}<div class="row"><button data-do="closeRequest">تم</button></div></div>`;
    }
    const others = students
      .filter((s) => !s.removed)
      .map((s) => `<option value="${s.id}" ${s.name === request.name ? 'selected' : ''}>${esc(s.name)}</option>`)
      .join('');
    return `<div class="card"><h2>طلب جديد</h2>
      <p class="who">${esc(request.name)}<small>رقم الطلب <bdi>${request.number}</bdi></small></p>
      ${picker('new')}
      <div class="row"><button class="go" data-do="approve" ${busy ? 'disabled' : ''}>${icon('ok')} موافقة وإصدار كود</button><button data-do="closeRequest" ${busy ? 'disabled' : ''}>${icon('no')} رفض</button></div>
      ${
        others
          ? `<details><summary>هل هو طالب قديم غيّر هاتفه؟</summary><p>اختر اسمه. يتوقف هاتفه القديم ويصدر كود للهاتف الجديد، وتبقى مدته كما هي.</p><select id="old" aria-label="الطالب القديم">${others}</select><button data-do="move" ${busy ? 'disabled' : ''}>${icon('phone')} انقله إلى الهاتف الجديد</button></details>`
          : ''
      }</div>`;
  }
  const codeBlock = (s) => `<p>كود الدخول:</p><p class="bigCode"><bdi>${spaced(s.code)}</bdi></p>
    <div class="row"><a class="button go" href="${share(codeText(s))}" target="_blank" rel="noopener">${icon('send')} أرسله عبر واتساب</a><button data-do="copy" data-arg="${s.id}">${icon('copy')} نسخ</button></div>`;

  const periodButton = (s) =>
    `<button class="${s.active && isOver(s) ? 'go' : ''}" data-do="period" data-arg="${s.id}" ${busy ? 'disabled' : ''}>${icon('clock')} ${s.until ? 'تمديد' : 'تحديد المدة'}</button>`;

  const restoreButton = (s) =>
    `<button class="go" data-do="restore" data-arg="${s.id}" ${busy ? 'disabled' : ''}>${icon('mistakes')} ${s.removed ? 'إعادة' : 'رفع الحظر'}</button>`;
  const trash = (s) => `<button data-do="askRemove" data-arg="${s.id}" ${busy ? 'disabled' : ''} aria-label="حذف ${esc(s.name)}">${icon('remove')}</button>`;
  // سؤال التأكيد قبل الحذف
  const sure = (s, question, act, yes) =>
    `<b>${question}</b><button class="danger" data-do="${act}" data-arg="${s.id}" ${busy ? 'disabled' : ''}>${icon('remove')} ${yes}</button><button data-do="keep">لا</button>`;

  // المحذوفون: يمكن إعادة كل واحد بضغطة
  function removedList() {
    const list = students.filter((s) => s.removed);
    if (!list.length) return '';
    const rows = list
      .map((s) => {
        const buttons = asking === s.id ? sure(s, `حذف ${esc(s.name)} نهائيًا؟ لا يمكن إعادته بعدها.`, 'erase', 'نعم، نهائيًا') : restoreButton(s) + trash(s);
        return `<div class="student"><p class="who">${esc(s.name)}<small>${lasts(s)}</small><small>حُذف في <bdi>${s.removed}</bdi></small></p><span class="chip no">محذوف</span><div class="row">${buttons}</div></div>`;
      })
      .join('');
    return `<details id="removed" ${removedOpen ? 'open' : ''}><summary>المحذوفون (${list.length})</summary>${rows}</details>`;
  }

  const fold = (text) => text.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
  function studentRows(search) {
    const s = fold(search);
    const found = students.filter((x) => !x.removed && fold(`${x.name} ${x.number} ${x.code}`).includes(s));
    if (!found.length)
      return `<p>${students.some((x) => !x.removed) ? 'لا يوجد طالب بهذا الاسم.' : 'لا يوجد طلاب بعد. أرسل الدعوة، وعندما يصلك طلب في واتساب افتح الرابط الذي فيه.'}</p>`;
    return found
      .map((x) => {
        const off = busy ? 'disabled' : '';
        const buttons =
          asking === x.id
            ? sure(x, `حذف ${esc(x.name)}؟`, 'remove', 'نعم، احذف')
            : `${x.active ? `<a class="button" href="${share(codeText(x))}" target="_blank" rel="noopener">${icon('send')} أرسل الكود</a><button class="danger" data-do="block" data-arg="${x.id}" ${off}>${icon('block')} حظر</button>` : restoreButton(x)}${periodButton(x)}${trash(x)}`;
        const [look, state] = !x.active ? ['no', 'محظور'] : isOver(x) ? ['over', 'انتهت المدة'] : ['ok', 'يعمل'];
        // إذا كان طلب هذا الطالب مفتوحًا في الأعلى فاختيار المدة يظهر هناك
        const edit = editing === x.id && request?.id !== x.id ? picker('old') : '';
        return `<div class="student"><p class="who">${esc(x.name)}<small>${lasts(x)}</small><small>تاريخ الموافقة <bdi>${x.date}</bdi></small><small>الكود <bdi>${spaced(x.code)}</bdi></small></p><span class="chip ${look}">${state}</span><div class="row">${buttons}</div>${edit}</div>`;
      })
      .join('');
  }

  function draw() {
    if (!contentKey) return drawLogin();
    const search = $('#findStudent')?.value || '';
    $('#logout').hidden = false;
    removedOpen = $('#removed') ? $('#removed').open : removedOpen;
    const active = students.filter((s) => s.active);
    const over = active.filter(isOver).length;
    app.innerHTML = `<div class="wrap gate">
      ${note()}
      ${requestCard()}
      <div class="row top"><h2>الطلاب</h2><span class="muted">يعمل: ${active.length - over}${over ? `، انتهت مدتهم: ${over}` : ''}، محظور: ${students.filter((s) => !s.active && !s.removed).length}</span></div>
      <div class="row"><a class="button go" href="${share(inviteText)}" target="_blank" rel="noopener">${icon('send')} أرسل دعوة</a></div>
      <details><summary>وصلك الطلب كنص؟ الصقه هنا</summary><textarea id="paste" rows="4" aria-label="نص الطلب"></textarea><button data-do="paste">${icon('next')} افتح الطلب</button></details>
      ${students.length > 5 ? '<input id="findStudent" type="search" placeholder="ابحث بالاسم أو الكود" aria-label="ابحث عن طالب">' : ''}
      <div id="students">${studentRows(search)}</div>
      ${removedList()}
    </div>`;
    if ($('#findStudent')) $('#findStudent').value = search;
  }

  /* ---------- الأفعال ---------- */
  // يعطّل الأزرار أثناء الحفظ ويُظهر النتيجة أو الخطأ
  async function run(work, done) {
    if (busy) return;
    busy = true;
    message = 'يجري الحفظ…';
    draw();
    try {
      await work();
      message = typeof done === 'function' ? done() : done;
    } catch (error) {
      message = error.shown ? error.message : 'حدث خطأ غير متوقع. حاول مرة أخرى.';
      if (!error.shown) console.error(error);
    }
    busy = false;
    draw();
  }
  // removed الفارغ لا يُكتب في الملف
  const mark = (id, active, removed) => change((list) => list.map((s) => (s.id === id ? { ...s, active, removed } : s)));
  async function accept(replaced) {
    const { pub, id, number, name } = request;
    const code = vault.newCode();
    const sealed = await vault.seal(contentKey, pub, code);
    const student = { name, number, code, active: true, date: period.show(today()), until: endFrom('new', today()), id, pub, sealed };
    await change((list) => {
      const old = list.find((s) => s.id === replaced);
      return [old ? { ...student, until: old.until } : student, ...list.filter((s) => s.id !== id && s.id !== replaced)];
    });
  }

  const actions = {
    async login() {
      const typed = $('#token').value.trim();
      if (!/^(github_pat_|ghp_)\w{20,}$/.test(typed)) {
        message = 'هذا ليس مفتاحًا من GitHub. المفتاح يبدأ بـ github_pat_';
        return draw();
      }
      token = typed;
      await openPanel();
      if (contentKey) localStorage.setItem(TOKEN, token);
    },
    logout() {
      localStorage.removeItem(TOKEN);
      token = message = '';
      contentKey = undefined;
      draw();
    },
    approve() {
      if (!pick.new.count) return $('[data-count=new]').focus();
      run(() => accept(), 'تمت الموافقة. أرسل الكود الآن.');
    },
    move() {
      const old = $('#old').value;
      run(() => accept(old), 'انتقل الطالب إلى هاتفه الجديد. أرسل الكود الآن.');
    },
    closeRequest() {
      request = null;
      history.replaceState(null, '', location.pathname);
      message = '';
      draw();
    },
    unit(arg) {
      const [which, unit] = arg.split(' ');
      pick[which].unit = unit;
      redrawPicker(which, arg);
    },
    step(arg) {
      const [which, by] = arg.split(' ');
      pick[which].count = Math.min(999, Math.max(1, pick[which].count + Number(by)));
      redrawPicker(which, arg);
    },
    period(id) {
      openPeriod(id);
      draw();
    },
    closePeriod() {
      editing = '';
      draw();
    },
    extend: (id) => setUntil(id, (s) => endFrom('old', startOf(s))),
    restart: (id) => setUntil(id, () => endFrom('old', today())),
    block: (id) => run(() => mark(id, false), 'تم الحظر. يتوقف التطبيق عنده خلال دقائق.'),
    restore(id) {
      const s = students.find((x) => x.id === id);
      const next = isOver(s) ? 'لكن مدته انتهت، فاضغط «تمديد» حتى يعمل عنده.' : 'يعمل عنده الكود نفسه على هاتفه نفسه.';
      run(() => mark(id, true), `${s.removed ? `عاد ${esc(s.name)} إلى القائمة` : 'رُفع الحظر'}. ${next}`);
    },
    askRemove(id) {
      asking = id;
      draw();
    },
    keep() {
      asking = '';
      draw();
    },
    remove(id) {
      asking = '';
      run(() => mark(id, false, period.show(today())), 'حُذف الطالب وتوقف التطبيق عنده. تجده في «المحذوفون» إذا أردت إعادته.');
    },
    erase(id) {
      asking = '';
      run(() => change((list) => list.filter((s) => s.id !== id)), 'حُذف نهائيًا. إذا أراد أن يعود فسيحتاج إلى طلب جديد.');
    },
    async copy(id) {
      try {
        await navigator.clipboard.writeText(codeText(students.find((s) => s.id === id)));
        message = 'نُسخت الرسالة مع الكود.';
      } catch {
        message = 'لم يعمل النسخ. استعمل زر واتساب.';
      }
      draw();
    },
    async paste() {
      request = await readRequest($('#paste').value);
      message = request ? '' : 'لم أجد طلبًا في هذا النص. الصق الرسالة كاملة مع الرابط.';
      openOver();
      draw();
      scrollTo(0, 0);
    },
  };
  function openPeriod(id) {
    editing = id;
    asking = message = '';
    pick.old = { ...MONTH };
  }
  // طلب تمديد من طالب انتهت مدته: نفتح له اختيار المدة مباشرة
  function openOver() {
    const known = request && students.find((s) => s.id === request.id);
    if (known?.active && isOver(known)) openPeriod(known.id);
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-do]');
    if (button) actions[button.dataset.do](button.dataset.arg);
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'findStudent') $('#students').innerHTML = studentRows(e.target.value);
    const which = e.target.dataset.count;
    if (which) {
      pick[which].count = Number(vault.cleanCode(e.target.value));
      e.target.closest('.period').querySelector('.result').innerHTML = which === 'new' ? resultNew() : resultOld();
    }
  });

  async function openPanel() {
    busy = true;
    message = '';
    draw();
    try {
      await loadAll();
      await publish(); // يصلح القائمة العامة إذا انقطع حفظ سابق، ويتأكد أن المفتاح يصل إلى المستودعين
    } catch (error) {
      message = error.shown ? error.message : 'لم تُفتح القائمة. حاول مرة أخرى.';
      contentKey = undefined;
    }
    busy = false;
    if (contentKey) openOver();
    draw();
  }
  async function begin() {
    request = (await readRequest(location.hash)) || request;
    $('#logout').innerHTML = `${icon('exit')} خروج`;
    token = localStorage.getItem(TOKEN) || '';
    if (token) await openPanel();
    else draw();
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'token') actions.login();
  });
  addEventListener('hashchange', begin);
  begin();
})();
