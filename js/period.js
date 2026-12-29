/* مدة الاشتراك. تستعملها صفحة الدخول (lock.js) ولوحة التحكم (admin.js).

   المدة تُحفظ كآخر يوم يعمل فيه التطبيق، مثل 2027-01-29، ويشمل ذلك اليوم كله بتوقيت هولندا.
   بلا تاريخ يعني أن المدة مفتوحة، وهكذا الطلاب الذين ووفق عليهم قبل إضافة المدة. */
globalThis.period = (() => {
  const format = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' });
  // اليوم في هولندا لوقت معيّن: 2027-01-29
  function day(time) {
    const part = Object.fromEntries(format.formatToParts(time).map((p) => [p.type, p.value]));
    return `${part.year}-${part.month}-${part.day}`;
  }

  // يضيف أيامًا أو أسابيع أو أشهرًا أو سنوات إلى يوم. 31 يناير وشهر = آخر يوم في فبراير
  function add(from, count, unit) {
    const [year, month, date] = from.split('-').map(Number);
    const text = (...parts) => new Date(Date.UTC(...parts)).toISOString().slice(0, 10);
    if (unit === 'day') return text(year, month - 1, date + count);
    if (unit === 'week') return text(year, month - 1, date + count * 7);
    const months = month - 1 + count * (unit === 'year' ? 12 : 1);
    const last = new Date(Date.UTC(year, months + 1, 0)).getUTCDate();
    return text(year, months, Math.min(date, last));
  }

  const over = (until, today) => Boolean(until) && today > until;
  const left = (until, today) => (Date.parse(until) - Date.parse(today)) / 86400000; // كم يومًا بقي
  const show = (until) => until.split('-').reverse().join('-'); // 29-01-2027

  const WORDS = {
    day: ['يوم', 'يوم واحد', 'يومان', 'أيام', 'يومًا'],
    week: ['أسبوع', 'أسبوع واحد', 'أسبوعان', 'أسابيع', 'أسبوعًا'],
    month: ['شهر', 'شهر واحد', 'شهران', 'أشهر', 'شهرًا'],
    year: ['سنة', 'سنة واحدة', 'سنتان', 'سنوات', 'سنة'],
  };
  // العدد مع المعدود: شهران، 3 أشهر، 12 شهرًا
  function words(count, unit) {
    const [single, one, two, few, many] = WORDS[unit];
    if (count === 1) return one;
    if (count === 2) return two;
    const rest = count % 100;
    return `${count} ${rest > 10 ? many : rest > 2 ? few : single}`;
  }

  return { day, add, over, left, show, words };
})();
