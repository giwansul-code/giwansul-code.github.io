/* منطق التطبيق. النصوص في مجلد data، والصور في مجلد img، والشكل في css/style.css */
(() => {
  const { TOPICS, QUESTIONS, TERMS, SIGNS, SIGN_GROUPS, SIGN_ART, EXAMS, icon } = window;
  const EXAM = { questions: 50, pass: 44, minutes: 30 };
  const SET = 20; // عدد الأسئلة في كل مجموعة تدريب
  const LETTERS = ['أ', 'ب', 'ج', 'د'];
  const YES_NO = [
    { ar: 'نعم', nl: 'Ja', en: 'Yes' },
    { ar: 'لا', nl: 'Nee', en: 'No' },
  ];

  /* answer هو رقم الجواب الصحيح. إذا لم يُكتب فالصحيح هو الأول.
     أسئلة نعم/لا لها حقل yes فقط، وأجوبتها تُضاف هنا */
  for (const q of QUESTIONS) {
    if (q.yes !== undefined) Object.assign(q, { options: YES_NO, answer: q.yes ? 0 : 1, fixed: true });
    q.answer ??= 0;
  }

  const $ = (selector) => document.querySelector(selector);
  const app = $('#app');
  const byId = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
  const byCode = Object.fromEntries(SIGNS.map((s) => [s.code, s]));
  const range = (n) => [...Array(n).keys()];
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // العدد مع كلمة سؤال: 4 أسئلة، 50 سؤالًا، 100 سؤال
  const questions = (n) => `${n} ${n % 100 >= 3 && n % 100 <= 10 ? 'أسئلة' : n % 100 >= 11 ? 'سؤالًا' : 'سؤال'}`;
  const idsOf = (topic) => QUESTIONS.filter((q) => q.topic === topic).map((q) => q.id);
  // أسئلة اللوحات معرّفاتها مثل bord-B6-2، فنعرف منها رمز اللوحة
  const signOf = (id) => /^bord-(.+)-\d$/.exec(id)?.[1];
  const idsOfGroup = (group) => idsOf('borden').filter((id) => byCode[signOf(id)]?.group === group);

  /* ما يُحفظ على جهاز الطالب: الأسئلة الصحيحة والخاطئة، ونتائج الامتحانات، وأي ترجمة مفعّلة */
  const KEY = 'theorieweg1';
  const saved = { good: [], bad: [], exams: {}, nl: false, en: false };
  try {
    Object.assign(saved, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {}
  // النسخ الأولى حفظت رقم السؤال، والآن نحفظ معرّفه مثل q07
  const toId = (x) => (typeof x === 'number' ? 'q' + String(x).padStart(2, '0') : x);
  const clean = (list) =>
    new Set(
      []
        .concat(list || [])
        .map(toId)
        .filter((id) => byId[id]),
    );
  const good = clean(saved.good);
  const bad = clean(saved.bad);
  saved.exams ||= {};
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...saved, good: [...good], bad: [...bad] }));
    } catch {}
  };

  /* الشاشة الحالية، والشاشات التي مررنا بها حتى يعمل سهم الرجوع */
  let session = { view: 'home' };
  const trail = [];
  let timer = 0;

  /* ---------- الترجمة ---------- */
  const LANGS = [
    { key: 'nl', label: 'ترجمة هولندية' },
    { key: 'en', label: 'ترجمة إنكليزية' },
  ];
  // زرّا الترجمة، ويظهران في كل شاشة فيها نص تعليمي
  const langButtons = () =>
    `<div class="lang" role="group" aria-label="الترجمة">${LANGS.map(
      (l) =>
        `<button id="lang-${l.key}" data-do="lang" data-arg="${l.key}" aria-pressed="${!!saved[l.key]}">${icon('translate')}${l.label}</button>`,
    ).join('')}</div>`;
  // الترجمات المفعّلة لنص واحد، في كتلة واحدة تحت النص العربي
  const translations = (text) => {
    const lines = LANGS.filter((l) => saved[l.key]).map((l) => `<span class="tr ${l.key}" lang="${l.key}">${esc(text[l.key])}</span>`);
    return lines.length ? `<span class="trs" dir="ltr">${lines.join('')}</span>` : '';
  };
  // النص العربي وتحته الترجمات المفعّلة
  const say = (text) => esc(text.ar) + translations(text);
  const sourceLine = (source) => (source ? `<small class="source">المصدر: <bdi>${esc(source)}</bdi></small>` : '');

  /* ---------- الصور ---------- */
  const signUrl = (code) => 'data:image/svg+xml,' + encodeURIComponent(SIGN_ART[code]);
  const signRatio = (code) => {
    const [, , w, h] = /viewBox="([^"]+)"/.exec(SIGN_ART[code])[1].split(' ').map(Number);
    return w / h;
  };
  const signImage = (code, alt = '') => `<img src="${signUrl(code)}" alt="${esc(alt)}">`;

  // خلفيات توضع عليها اللوحة. المكان المناسب لكل لوحة مكتوب في data/signs.js
  const BACKDROPS = {
    city: ['city1', 'city2', 'city3', 'city4', 'city6'],
    brick: ['brick5'],
    rural: ['rural7', 'rural8', 'rural9', 'rural10'],
    way: ['way11', 'way12'],
    tunnel: ['tunnel13', 'tunnel14'],
  };
  const backdrop = (code) => {
    const list = BACKDROPS[byCode[code]?.place || 'city'];
    return list[[...code].reduce((sum, c) => sum + c.charCodeAt(0), 0) % list.length];
  };
  // لوحة أو لوحتان على جانب الطريق. الأبعاد نسبة مئوية من الصورة (عرضها 8 وارتفاعها 5)
  function roadside(codes) {
    const two = codes.length > 1;
    const posts = codes
      .map((code, i) => {
        const ratio = signRatio(code);
        const standing = /^(BB|hek|J12|J13)/.test(code); // لوحة لها عمودها أو تقف على الأرض
        const height = Math.min(standing ? 60 : two ? 42 : 48, (two ? 38 : 56) / (ratio * 0.625));
        const width = height * ratio * 0.625;
        const center = two ? [70, 30][i] : Math.min(74, 97 - width / 2);
        const top = standing ? 82 - height : 9;
        const pole = standing ? '' : `<i style="left:${center}%;top:${top + height}%;height:${80 - top - height}%"></i>`;
        return `${pole}<img style="left:${center - width / 2}%;top:${top}%;width:${width}%" src="${signUrl(code)}" alt="">`;
      })
      .join('');
    return `<div class="pic road" role="img" aria-label="لوحة مرور على جانب الطريق"><img src="img/bg-${backdrop(codes[0])}.webp" alt="">${posts}</div>`;
  }
  /* img في ملفات الأسئلة يكون:
       q07        ملف مستقل img/q07.webp
       s012.3     الخانة 3 من الورقة img/s012.webp (عمودان وثلاثة صفوف)
       sign:B6    لوحة على خلفية طريق، أو لوحتان sign:E1,E2 */
  function picture(name) {
    if (!name) return '';
    if (name.startsWith('sign:')) return roadside(name.slice(5).split(','));
    const [file, cell] = name.split('.');
    if (cell === undefined) return `<div class="pic"><img src="img/${name}.webp" width="960" height="600" alt="صورة الموقف المروري"></div>`;
    return `<div class="pic cell" role="img" aria-label="صورة الموقف المروري" style="background-image:url(img/${file}.webp);background-position:${(cell % 2) * 100}% ${Math.floor(cell / 2) * 50}%"></div>`;
  }
  const preload = (name) => {
    if (name) new Image().src = `img/${name.startsWith('sign:') ? 'bg-' + backdrop(name.slice(5).split(',')[0]) : name.split('.')[0]}.webp`;
  };

  /* ---------- التدريب والامتحان ---------- */
  function start(ids, mode, more) {
    if (!ids.length) return;
    enter({
      view: 'quiz',
      mode, // train أو exam
      ids,
      index: 0,
      order: ids.map((id) => (byId[id].fixed ? range(byId[id].options.length) : shuffle(range(byId[id].options.length)))), // ترتيب عرض الأجوبة
      answers: {}, // رقم السؤال ← مكان الجواب المختار
      why: false,
      ends: mode === 'exam' ? Date.now() + EXAM.minutes * 60000 : 0,
      ...more, // again: زر «مجموعة أخرى» بعد التدريب، number: رقم الامتحان
    });
  }
  // مجموعة تدريب: حتى 5 أسئلة أخطأ فيها الطالب، ثم أسئلة لم يرها، ثم الباقي
  function trainingSet(ids) {
    const old = shuffle(ids.filter((id) => bad.has(id)));
    const fresh = ids.filter((id) => !bad.has(id) && !good.has(id));
    const known = shuffle(ids.filter((id) => good.has(id)));
    const set = [...old.slice(0, 5), ...fresh.slice(0, SET)].slice(0, SET);
    for (const id of [...old.slice(5), ...known]) if (set.length < SET) set.push(id);
    return shuffle(set);
  }
  // امتحان عشوائي: 12 سؤال لوحات، 9 أولوية، 5 إدراك خطر، والباقي من كل المواضيع الأخرى
  function randomExam() {
    const take = (topic, n) => shuffle(idsOf(topic)).slice(0, n);
    const main = [...take('borden', 12), ...take('voorrang', 9), ...take('gevaar', 5)];
    const others = TOPICS.filter((t) => !['borden', 'voorrang', 'gevaar'].includes(t.id)).map((t) => shuffle(idsOf(t.id)));
    for (let i = 0; main.length < EXAM.questions; i++) main.push(others[i % others.length].pop());
    return shuffle(main);
  }

  const isRight = (i) => session.order[i][session.answers[i]] === byId[session.ids[i]].answer;
  const wrongIds = () => session.ids.filter((_, i) => !isRight(i));

  function remember(id, right) {
    good.delete(id);
    bad.delete(id);
    (right ? good : bad).add(id);
  }
  function finish() {
    if (session.mode === 'exam') {
      session.ids.forEach((id, i) => remember(id, isRight(i)));
      const right = session.ids.length - wrongIds().length;
      if (session.number) saved.exams[session.number] = Math.max(right, saved.exams[session.number] || 0);
      save();
    }
    session.view = 'done';
    draw();
  }

  /* ---------- الشاشات ---------- */
  const answerText = (a) => (a.sign ? `<span class="mini">${signImage(a.sign, byCode[a.sign]?.name.ar)}</span>` : say(a));
  // شريط الشاشات الداخلية: سهم رجوع على اليمين، والقائمة الرئيسية على اليسار
  const topBar = (center = '', first = `<button id="back" data-do="back">${icon('back')} رجوع</button>`) =>
    `<div class="topBar">${first}<b>${center}</b><button id="home" data-do="home" aria-label="القائمة الرئيسية">${icon('home')}</button></div>`;
  const progress = (part, all) => `<div class="bar"><i style="width:${all ? (part / all) * 100 : 0}%"></i></div>`;

  const views = {
    home() {
      const topics = TOPICS.map((t) => {
        const ids = idsOf(t.id);
        const right = ids.filter((id) => good.has(id)).length;
        return `<div class="topic">
          <div><b>${say(t.name)}</b><small>${right} من ${ids.length} صحيحة</small></div>
          <div class="row"><button data-do="learn" data-arg="${t.id}">${icon('rules')} القواعد</button><button class="go" data-do="topic" data-arg="${t.id}">${icon('train')} تدرّب</button></div>
          ${progress(right, ids.length)}
        </div>`;
      }).join('');
      return `<section class="hero"><div class="wrap">
          ${picture('q24')}
          <div>
            <h1><bdi class="brand">Start<b>&amp;Theorie</b></bdi></h1>
            <p class="tag">تيوري بالعربي مع مدرسة <bdi>Start&amp;Rijden</bdi></p>
            <p>${questions(QUESTIONS.length)} مع الصور والشرح، و${EXAMS.length} امتحانًا، و${SIGNS.length} لوحة مرور. كلها بالعربية مع ترجمة هولندية وإنكليزية.</p>
            <div class="row"><button class="go" data-do="exams">${icon('exams')} الامتحانات</button><button class="alt" data-do="signs">${icon('signs')} تعلّم اللوحات</button></div>
          </div>
        </div></section>
        <div class="wrap">
          <h2>المواضيع</h2>
          <p class="muted">مبتدئ تمامًا؟ اقرأ القواعد أولًا، ثم تدرّب على الموضوع نفسه. كل مجموعة ${SET} سؤالًا.</p>
          ${langButtons()}
          ${topics}
          <footer>نسخة تجريبية مستقلة، ليست تابعة لـCBR. الأسئلة من تأليفنا، والقواعد مبنية على نظام المرور الهولندي RVV 1990. يجب أن يراجعها مدرّب قيادة معتمد قبل استخدامها مع الطلاب.</footer>
        </div>`;
    },

    exams() {
      const cards = EXAMS.map((_, i) => {
        const n = i + 1;
        const best = saved.exams[n];
        const state = best === undefined ? '' : best >= EXAM.pass ? 'ok' : 'no';
        const note = best === undefined ? 'لم تبدأه' : `<bdi>${best} / ${EXAM.questions}</bdi>`;
        return `<button class="exam ${state}" data-do="exam" data-arg="${n}"><b>امتحان ${n}</b><small>${note}</small></button>`;
      }).join('');
      const passed = Object.values(saved.exams).filter((best) => best >= EXAM.pass).length;
      return `<div class="wrap">
        <h2>الامتحانات</h2>
        <p class="muted">كل امتحان ${EXAM.questions} سؤالًا في ${EXAM.minutes} دقيقة. النجاح يحتاج إلى ${EXAM.pass} إجابة صحيحة. الجواب الصحيح والتعليل يظهران بعد التسليم.</p>
        <div class="row top" style="margin-top:14px"><b class="score">نجحت في <bdi>${passed} / ${EXAMS.length}</bdi></b><button class="go" data-do="randomExam">${icon('random')} امتحان عشوائي</button></div>
        <div class="exams">${cards}</div>
      </div>`;
    },

    learn() {
      const t = TOPICS.find((x) => x.id === session.topic);
      return `<div class="wrap">
        ${topBar()}
        <h2>${say(t.name)}</h2>
        ${langButtons()}
        ${t.rules.map((r) => `<div class="rule">${picture(r.img)}<p>${say(r)}</p>${sourceLine(r.source)}</div>`).join('')}
        <div class="row" style="margin-top:20px"><button class="go" data-do="topic" data-arg="${t.id}">${icon('train')} تدرّب على هذا الموضوع</button></div>
      </div>`;
    },

    signs() {
      const groups = SIGN_GROUPS.map(
        (g) =>
          `<button id="group-${g.id}" data-do="signs" data-arg="${g.id}" aria-pressed="${g.id === session.group}">${signImage(g.icon)}${esc(g.short)}</button>`,
      ).join('');
      return `<div class="wrap">
        <h2>لوحات المرور</h2>
        <p class="muted">اضغط على اللوحة لترى ماذا تفعل عندها.</p>
        <input id="findSign" type="search" value="${esc(session.search || '')}" placeholder="ابحث بالاسم أو الرمز، مثل B6" aria-label="ابحث في اللوحات">
        <div class="groups" role="group" aria-label="مجموعات اللوحات">${groups}</div>
        ${langButtons()}
        <div id="signList"></div>
      </div>`;
    },

    sign() {
      const s = byCode[session.code];
      const group = SIGNS.filter((x) => x.group === s.group);
      const i = group.indexOf(s);
      const link = (x, name) => (x ? `<button data-do="otherSign" data-arg="${x.code}">${name}</button>` : '');
      return `<div class="wrap">
        ${topBar(`<bdi>${codeName(s.code)}</bdi>`)}
        ${roadside([s.code])}
        ${langButtons()}
        <p class="q">${say(s.name)}</p>
        <div class="why"><p>${say(s.info)}</p></div>
        <div class="row" style="margin-top:16px">${link(group[i - 1], `${icon('back')} السابقة`)}${link(group[i + 1], `التالية ${icon('next')}`)}<button class="go" data-do="signQuiz" data-arg="${s.group}">${icon('train')} اختبر نفسك</button></div>
      </div>`;
    },

    quiz() {
      const i = session.index;
      const q = byId[session.ids[i]];
      const total = session.ids.length;
      const exam = session.mode === 'exam';
      const chosen = session.answers[i];
      const answered = chosen != null && !exam; // في الامتحان لا نكشف الجواب
      const last = i === total - 1;
      const asSigns = !!q.options[0].sign;

      const options = session.order[i]
        .map((original, place) => {
          const right = original === q.answer;
          const picked = chosen === place;
          const state = answered ? (right ? 'ok' : picked ? 'no' : '') : picked ? 'sel' : '';
          const mark = answered && right ? icon('ok') : answered && picked ? icon('no') : LETTERS[place];
          const option = q.options[original];
          const content = asSigns ? signImage(option.sign, 'لوحة ' + LETTERS[place]) : `<span>${say(option)}</span>`;
          return `<button id="opt-${place}" class="opt ${state}" data-do="pick" data-arg="${place}" ${answered ? 'disabled' : ''}><span class="key">${mark}</span>${content}</button>`;
        })
        .join('');

      const feedback = !answered
        ? ''
        : `<p class="verdict ${isRight(i) ? 'ok' : 'no'}">${icon(isRight(i) ? 'ok' : 'no')} ${isRight(i) ? 'إجابة صحيحة' : 'إجابة خاطئة. الصحيحة باللون الأخضر.'}</p>` +
          `<button id="why" class="whyButton" data-do="why" aria-expanded="${session.why}">${icon('why')} لماذا؟</button>` +
          (session.why ? `<div class="why"><p>${say(q.why)}</p>${sourceLine(q.source)}</div>` : '');

      const count = `<bdi>${i + 1} / ${total}</bdi>`;
      const head = exam
        ? topBar(
            `${count} <span class="time">${icon('clock')}<span id="clock" dir="ltr"></span></span>`,
            `<button id="finish" data-do="askFinish">${icon('finish')} تسليم</button>`,
          )
        : topBar(count);
      const missing = total - Object.keys(session.answers).length;
      const ask = {
        finish: `<p>هل تريد تسليم الامتحان الآن؟ ${missing ? `بقي ${missing} بلا إجابة، وتُحسب خطأ.` : 'أجبت عن كل الأسئلة.'}</p><div class="row"><button class="go" data-do="finish">${icon('finish')} نعم، سلّم</button><button data-do="keepGoing">أكمل الامتحان</button></div>`,
        leave: `<p>هل تريد الخروج من الامتحان؟ لن تُحفظ إجاباتك.</p><div class="row"><button class="go" data-do="leave">${icon('home')} نعم، اخرج</button><button data-do="keepGoing">أكمل الامتحان</button></div>`,
      }[session.asking];

      return `<div class="wrap quiz">
        ${head}
        <div style="margin-bottom:12px">${progress(i + 1, total)}</div>
        ${ask ? `<div class="why" style="margin-bottom:12px">${ask}</div>` : ''}
        ${picture(q.img)}
        ${langButtons()}
        <p class="q">${say(q.q)}</p>
        <div class="${asSigns ? 'signOptions' : q.options === YES_NO ? 'yesNo' : ''}">${options}</div>
        <div aria-live="polite">${feedback}</div>
        <div class="row steps">
          ${i ? `<button id="prev" data-do="prev">${icon('back')} السابق</button>` : ''}
          ${answered || exam ? `<button id="next" class="go" data-do="next">${last ? (exam ? `${icon('finish')} تسليم الامتحان` : `${icon('finish')} النتيجة`) : `التالي ${icon('next')}`}</button>` : ''}
        </div>
        ${exam ? '<p class="muted">الجواب الصحيح والتعليل يظهران بعد التسليم.</p>' : ''}
      </div>`;
    },

    done() {
      const exam = session.mode === 'exam';
      const total = session.ids.length;
      const wrong = wrongIds();
      const right = total - wrong.length;
      const name = session.number ? `امتحان ${session.number}` : 'امتحان عشوائي';
      const title = exam ? `${name}: ${right >= EXAM.pass ? 'ناجح' : 'لم تنجح هذه المرة'}` : 'نتيجة التدريب';
      // كل خطأ: السؤال، ثم جواب الطالب بالأحمر، ثم الصحيح بالأخضر، ثم التعليل
      const review = session.ids
        .map((id, i) => {
          if (isRight(i)) return '';
          const q = byId[id];
          const chosen = q.options[session.order[i][session.answers[i]]];
          return `<div class="rule">${picture(q.img)}<p class="q">${say(q.q)}</p>
            <p class="given no">${icon('no')}<span>${chosen ? answerText(chosen) : 'لم تجب عن هذا السؤال'}</span></p>
            <p class="given ok">${icon('ok')}<span>${answerText(q.options[q.answer])}</span></p>
            <div class="why"><p><b class="whyTitle">${icon('why')} لماذا؟</b>${say(q.why)}</p>${sourceLine(q.source)}</div></div>`;
        })
        .join('');
      const again = session.again
        ? `<button class="go" data-do="${session.again[0]}" data-arg="${session.again[1]}">مجموعة أخرى ${icon('next')}</button>`
        : `<button class="go" data-do="${exam ? 'exams' : 'home'}">${exam ? `${icon('exams')} الامتحانات` : `${icon('home')} القائمة الرئيسية`}</button>`;
      return `<div class="wrap">
        ${topBar()}
        <h2>${title}</h2>
        <p class="num ${exam ? (right >= EXAM.pass ? 'ok' : 'no') : ''}">${right} / ${total}</p>
        ${exam ? `<p>النجاح يحتاج إلى ${EXAM.pass} إجابة صحيحة من ${EXAM.questions}.</p>` : ''}
        <div class="row" style="margin:16px 0">${again}${wrong.length ? `<button data-do="retry">${icon('mistakes')} أعد الأسئلة الخاطئة</button>` : ''}</div>
        ${wrong.length ? `<h2>راجع أخطاءك</h2>${langButtons()}${review}` : ''}
      </div>`;
    },

    mistakes() {
      const n = bad.size;
      return `<div class="wrap"><h2>أخطائي</h2>${
        n
          ? `<p style="margin:8px 0 16px">الأسئلة التي تحتاج إلى مراجعة: ${n}. يخرج السؤال من هنا عندما تجيب عنه بشكل صحيح.</p><button class="go" data-do="retrySaved">${icon('mistakes')} أعد أخطائي فقط</button>`
          : `<p style="margin:8px 0 16px">لا توجد أخطاء محفوظة. كل سؤال تخطئ فيه سيظهر هنا لتعيده.</p><button class="go" data-do="home">${icon('home')} اختر موضوعًا</button>`
      }</div>`;
    },

    terms() {
      return `<div class="wrap"><h2>قاموس المصطلحات</h2><p class="muted">الكلمات التي ستراها على الطريق وفي الامتحان الهولندي.</p><input id="find" type="search" placeholder="ابحث بأي لغة" aria-label="ابحث في المصطلحات"><div id="terms"></div></div>`;
    },
  };

  // للبحث: «اولوية» تجد «أولوية»، و«دراجه» تجد «دراجة»
  const fold = (text) =>
    text
      .toLowerCase()
      .replace(/[\u064b-\u0652]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .trim();
  function drawTerms(search) {
    const s = fold(search);
    const found = TERMS.filter((t) => fold(`${t.ar} ${t.nl} ${t.en}`).includes(s));
    $('#terms').innerHTML =
      found
        .map(
          (t) =>
            `<div class="term"><b>${esc(t.ar)}</b><div><div class="nl" lang="nl">${esc(t.nl)}</div><div class="en" lang="en">${esc(t.en)}</div></div></div>`,
        )
        .join('') || '<p>لا توجد نتيجة. جرّب كلمة أقصر.</p>';
  }

  // الرمز كما يُكتب في القانون: A1-30 هي A1، و bocht و hek بلا رمز
  const codeName = (code) =>
    /^(bocht|hek)$/.test(code)
      ? ''
      : code
          .replace(/^(A1)Z?-.*/, '$1')
          .replace(/^(C23|BB23)-.*/, '$1')
          .replace(/^(.\d+)([A-F])$/, (_, a, b) => a + b.toLowerCase());
  function drawSigns(search) {
    const s = fold(search);
    const found = SIGNS.filter((x) =>
      s ? fold(`${x.code} ${x.name.ar} ${x.name.nl} ${x.name.en}`).includes(s) : x.group === session.group,
    );
    const group = SIGN_GROUPS.find((g) => g.id === session.group);
    const quiz = s
      ? ''
      : `<div class="row top"><h2>${say(group.name)}</h2><button class="go" data-do="signQuiz" data-arg="${group.id}">${icon('train')} اختبر نفسك</button></div>`;
    $('#signList').innerHTML = found.length
      ? `${quiz}<div class="signs">${found
          .map(
            (x) =>
              `<button data-do="sign" data-arg="${x.code}"><span class="face">${signImage(x.code)}</span><span>${say(x.name)}</span></button>`,
          )
          .join('')}</div>`
      : '<p>لا توجد نتيجة. جرّب كلمة أقصر.</p>';
  }

  function drawClock() {
    if (session.view !== 'quiz' || session.mode !== 'exam') return;
    const left = Math.round((session.ends - Date.now()) / 1000);
    if (left <= 0) return finish();
    $('#clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  }

  /* يرسم الشاشة الحالية. samePlace تعني: لا تصعد إلى أعلى الصفحة */
  const NAV = [
    ['home', 'الرئيسية', ['learn']],
    ['exams', 'الامتحانات', []],
    ['signs', 'اللوحات', ['sign']],
    ['mistakes', 'أخطائي', []],
    ['terms', 'المصطلحات', []],
  ];
  function draw(samePlace) {
    const focused = document.activeElement?.id;
    $('#nav').innerHTML = NAV.map(
      ([view, name, inside]) =>
        `<button id="nav-${view}" data-do="${view}" ${[view, ...inside].includes(session.view) ? 'aria-current="page"' : ''}>${icon(view)}${name}</button>`,
    ).join('');
    $('nav').hidden = session.view === 'quiz';
    app.innerHTML = views[session.view]();
    if (session.view === 'terms') drawTerms('');
    if (session.view === 'signs') drawSigns(session.search || '');

    clearInterval(timer);
    if (session.view === 'quiz') {
      preload(byId[session.ids[session.index + 1]]?.img); // نحمّل صورة السؤال التالي مسبقًا
      if (session.mode === 'exam') {
        drawClock();
        timer = setInterval(drawClock, 1000);
      }
    }
    if (samePlace && focused) document.getElementById(focused)?.focus({ preventScroll: true });
    if (!samePlace) scrollTo(0, 0);
  }

  /* ---------- الأزرار: كل زر فيه data-do باسم الفعل ---------- */
  // شاشة داخلية: نتذكر الشاشة التي جئنا منها ومكاننا فيها. لا نرجع إلى تدريب انتهى
  function enter(next) {
    if (!['quiz', 'done'].includes(session.view)) trail.push({ session, scroll: scrollY });
    session = next;
    draw();
    guard();
  }
  // شاشة من القائمة العليا: نبدأ من جديد
  function root(view, more) {
    trail.length = 0;
    session = { view, ...more };
    draw();
    guard();
  }
  function back() {
    const last = trail.pop();
    if (!last) return root('home');
    session = last.session;
    draw();
    scrollTo(0, last.scroll);
  }
  const inExam = () => session.view === 'quiz' && session.mode === 'exam';
  function askLeave() {
    session.asking = 'leave';
    draw();
  }

  /* زر الرجوع في الهاتف يعمل مثل السهم بدل أن يغلق التطبيق.
     نضيف خطوة واحدة إلى سجل المتصفح، ونعيدها كلما استُعملت */
  let guarded = false;
  function guard() {
    if (guarded) return;
    try {
      history.pushState({ theorieweg: 1 }, '');
      guarded = true;
    } catch {}
  }
  addEventListener('popstate', () => {
    if (!guarded) return;
    guarded = false;
    if (session.view === 'home') return history.back();
    if (inExam()) askLeave();
    else back();
    guard();
  });

  const actions = {
    back,
    home: () => (inExam() ? askLeave() : root('home')),
    leave: () => root('home'),
    exams: () => root('exams'),
    mistakes: () => root('mistakes'),
    terms: () => root('terms'),
    learn: (topic) => enter({ view: 'learn', topic }),
    sign: (code) => enter({ view: 'sign', code }),
    // السابقة والتالية: نبقى في الشاشة نفسها، فيعود السهم إلى مجموعة هذه اللوحة
    otherSign(code) {
      session = { view: 'sign', code };
      const list = trail.at(-1)?.session;
      if (list?.view === 'signs') Object.assign(list, { group: byCode[code].group });
      draw();
    },
    signs(group) {
      if (session.view !== 'signs') return root('signs', { group: group || SIGN_GROUPS[0].id });
      session = { view: 'signs', group: group || session.group };
      draw(true);
    },
    topic: (topic) => start(trainingSet(idsOf(topic)), 'train', { again: ['topic', topic] }),
    signQuiz: (group) => start(trainingSet(idsOfGroup(group)), 'train', { again: ['signQuiz', group] }),
    exam: (n) => start(EXAMS[n - 1], 'exam', { number: Number(n) }),
    randomExam: () => start(randomExam(), 'exam'),
    retry: () => start(shuffle(wrongIds()), 'train'),
    retrySaved: () => start(shuffle([...bad]).slice(0, SET), 'train', bad.size > SET ? { again: ['retrySaved', ''] } : {}),
    lang(key) {
      saved[key] = !saved[key];
      save();
      draw(true);
    },
    pick(place) {
      session.answers[session.index] = Number(place);
      if (session.mode === 'train') {
        remember(session.ids[session.index], isRight(session.index));
        save();
      }
      draw(true);
    },
    why() {
      session.why = !session.why;
      draw(true);
    },
    next() {
      if (session.index === session.ids.length - 1) {
        if (session.mode === 'exam') return actions.askFinish();
        return finish();
      }
      session.index++;
      session.why = false;
      session.asking = '';
      draw();
    },
    prev() {
      session.index--;
      session.why = false;
      session.asking = '';
      draw();
    },
    askFinish() {
      session.asking = 'finish';
      draw();
    },
    keepGoing() {
      session.asking = '';
      draw(true);
    },
    finish,
  };
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-do]');
    if (button) actions[button.dataset.do](button.dataset.arg);
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'find') drawTerms(e.target.value);
    if (e.target.id === 'findSign') drawSigns((session.search = e.target.value));
  });

  /* عند تحديث الصفحة المنشورة في Claude يعود الطالب إلى مكانه. لا أثر له خارج Claude */
  const restore = (old) => {
    const known =
      old &&
      views[old.view] &&
      (old.ids || []).every((id, i) => byId[id]?.options.length === old.order?.[i]?.length) &&
      (!old.topic || TOPICS.some((t) => t.id === old.topic)) &&
      (!old.code || byCode[old.code]);
    if (known) session = old;
    draw();
  };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => session);
  if (hot?.ready) hot.ready(restore);
  else restore(hot?.data);
})();
