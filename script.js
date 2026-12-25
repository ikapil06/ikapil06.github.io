'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
};
const press = (buttons, on) => buttons.forEach(b => b.setAttribute('aria-pressed', b === on));

/* ---------- Ask this page: BM25 over the page's own sentences ---------- */
const STOP = new Set(('a an and are as at be been by can did do does for from had has have he her his him how i in is it its ' +
  'kapil kumar me my of on or she so tell that the their them there they this to was were what when where which who why will with ' +
  'you your about any ever good much many some more than would could should').split(' '));
const SAME = { healthcar: 'health', medicine: 'medical', hospital: 'health', doctor: 'medical', oil: 'brent', forecasting: 'forecast',
  llm: 'language', chatbot: 'chat', website: 'app', ml: 'machine', ai: 'generative', studied: 'study', studie: 'study', worked: 'work' };
const stem = w => {
  if (SAME[w]) return SAME[w];
  const r = w.replace(/(ing|ed|es|s)$/, m => (w.length - m.length >= 4 ? '' : m)).replace(/e$/, '');
  return SAME[r] || r;
};
const words = t => (t.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)).map(stem);

const units = [];
$$('.lead, .open, .copy p:not(.code), .list li p, .job li, .job div > p, dl > div, [data-title="Contact"]').forEach(el => {
  const box = el.closest('.copy, .list li, .job, dl > div');
  const title = el.dataset.title || (box && $('h3, dt', box).textContent) || '';
  const extra = el.closest('[data-k]')?.dataset.k || '';
  const text = el.matches('dl > div') ? $('dd', el).textContent : el.textContent;
  text.trim().replace(/([.!?])\s+(?=[A-Z])/g, '$1\n').split('\n').forEach(line => {
    units.push({ el, title, line, terms: [...words(line), ...words(line), ...words(title), ...words(extra)] });
  });
});
const df = {};
units.forEach(u => new Set(u.terms).forEach(t => { df[t] = (df[t] || 0) + 1; }));
const avg = units.reduce((n, u) => n + u.terms.length, 0) / units.length;

function search(question) {
  const terms = [...new Set(words(question))];
  const scored = units.map(u => {
    let score = 0, hits = 0;
    terms.forEach(t => {
      const f = u.terms.filter(x => x === t).length;
      if (!f) return;
      hits++;
      const idf = Math.log(1 + (units.length - df[t] + 0.5) / (df[t] + 0.5));
      score += idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * u.terms.length / avg));
    });
    return { ...u, score, cover: hits / (terms.length || 1) };
  }).filter(u => u.cover >= 0.5).sort((a, b) => b.score - a.score);
  return scored.filter(u => u.score >= scored[0].score * 0.5).slice(0, 3);
}

const ask = $('#ask'), answer = $('#answer'), input = $('#q');
function goTo(el) {
  if (el.closest('.list')) filterTo('');
  $$('.found').forEach(e => e.classList.remove('found'));
  void el.offsetWidth;
  el.classList.add('found');
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'center' });
}
function reply(question) {
  if (!question.trim()) { input.focus(); return; }
  input.value = question;
  const found = search(question);
  answer.replaceChildren();
  if (!found.length) {
    answer.append(make('p', 'none', "I couldn't find that on this page, so I won't guess. Try asking about projects, jobs or skills."));
    return;
  }
  const list = make('ol');
  found.forEach(u => {
    const li = make('li');
    li.append(make('q', '', u.line));
    const b = make('button', 'source', u.title);
    b.type = 'button';
    b.setAttribute('aria-label', `Show source: ${u.title}`);
    b.onclick = () => goTo(u.el);
    li.append(b);
    list.append(li);
  });
  answer.append(list);
}
$('form', ask).onsubmit = e => { e.preventDefault(); reply(input.value); };
$$('.chips button', ask).forEach(b => { b.onclick = () => reply(b.textContent); });

/* ---------- Recorded demos ---------- */
$$('.demo[data-label]').forEach(demo => {
  const panels = $$('.panel', demo);
  const chips = make('div', 'chips');
  const buttons = panels.map(p => {
    const b = make('button', '', p.dataset.q);
    b.type = 'button';
    b.onclick = () => { press(buttons, b); panels.forEach(x => { x.hidden = x !== p; }); };
    chips.append(b);
    return b;
  });
  demo.prepend(make('p', 'demo-label', demo.dataset.label), chips);
  buttons[0].click();
});

/* ---------- Project filter ---------- */
const filter = $('.filter');
function filterTo(type) {
  press($$('button', filter), $(`button[data-type="${type}"]`, filter));
  $$('.list li').forEach(li => { li.hidden = !!type && li.dataset.type !== type; });
}
$$('button', filter).forEach(b => { b.onclick = () => filterTo(b.dataset.type); });

/* ---------- Charts ---------- */
const svgEl = (tag, attrs, text) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  if (text) el.textContent = text;
  return el;
};
const path = pts => 'M' + pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L');

/* Daily Brent price, from the wavelet-timeseries-ml repository */
const BRENT = [["2020-01-02",67.05],["2020-01-03",69.08],["2020-01-06",70.25],["2020-01-07",68.74],["2020-01-08",67.31],["2020-01-09",66.58],["2020-01-10",66.77],["2020-01-13",64.14],["2020-01-14",64.45],["2020-01-15",63.29],["2020-01-16",64.63],["2020-01-17",64.05],["2020-01-20",64.63],["2020-01-21",63.66],["2020-01-22",62.11],["2020-01-23",61.26],["2020-01-24",59.34],["2020-01-27",58.54],["2020-01-28",59.37],["2020-01-29",59.46],["2020-01-30",57.72],["2020-01-31",57.77],["2020-02-03",54.0],["2020-02-04",53.9],["2020-02-05",55.36],["2020-02-06",55.18],["2020-02-07",54.53],["2020-02-10",53.39],["2020-02-11",54.0],["2020-02-12",55.54],["2020-02-13",56.34],["2020-02-14",57.37],["2020-02-17",57.83],["2020-02-18",57.35],["2020-02-19",59.72],["2020-02-20",59.57],["2020-02-21",58.6],["2020-02-24",56.71],["2020-02-25",55.29],["2020-02-26",54.96],["2020-02-27",52.19],["2020-02-28",51.31],["2020-03-02",52.52],["2020-03-03",52.24],["2020-03-04",51.86],["2020-03-05",51.29],["2020-03-06",45.6],["2020-03-09",35.33],["2020-03-10",35.57],["2020-03-11",34.45],["2020-03-12",31.02],["2020-03-13",32.25],["2020-03-16",27.98],["2020-03-17",27.97],["2020-03-18",22.79],["2020-03-19",23.98],["2020-03-20",25.55],["2020-03-23",23.75],["2020-03-24",24.5],["2020-03-25",25.62],["2020-03-26",23.55],["2020-03-27",22.39],["2020-03-30",19.19],["2020-03-31",14.85],["2020-04-01",14.97],["2020-04-02",20.24],["2020-04-03",24.33],["2020-04-06",22.58],["2020-04-07",22.1],["2020-04-08",25.22],["2020-04-09",20.23],["2020-04-14",21.74],["2020-04-15",19.8],["2020-04-16",18.69],["2020-04-17",19.75],["2020-04-20",17.36],["2020-04-21",9.12],["2020-04-22",13.77],["2020-04-23",15.06],["2020-04-24",15.87],["2020-04-27",15.17],["2020-04-28",15.6],["2020-04-29",17.86],["2020-04-30",18.11],["2020-05-01",18.49],["2020-05-04",20.4],["2020-05-05",25.46],["2020-05-06",24.2],["2020-05-07",24.23],["2020-05-11",25.53],["2020-05-12",26.67],["2020-05-13",27.89],["2020-05-14",29.87],["2020-05-15",30.95],["2020-05-18",33.3],["2020-05-19",33.06],["2020-05-20",34.76],["2020-05-21",34.78],["2020-05-22",33.8],["2020-05-26",33.95],["2020-05-27",32.73],["2020-05-28",33.98],["2020-05-29",34.15],["2020-06-01",36.74],["2020-06-02",37.72],["2020-06-03",37.98],["2020-06-04",38.41],["2020-06-05",41.0],["2020-06-08",39.66],["2020-06-09",40.45],["2020-06-10",41.18],["2020-06-11",37.76],["2020-06-12",38.54],["2020-06-15",39.44],["2020-06-16",40.75],["2020-06-17",40.47],["2020-06-18",41.75],["2020-06-19",42.33],["2020-06-22",43.2],["2020-06-23",42.72],["2020-06-24",40.4],["2020-06-25",41.18],["2020-06-26",40.97],["2020-06-29",41.58],["2020-06-30",41.64]];
{
  const HALF = 10, WIN = 2 * HALF + 1, svg = $('#price'), slider = $('#day'), n = BRENT.length;
  const x = i => 36 + i * 556 / (n - 1), y = v => 240 - v * 225 / 75;
  const price = i => BRENT[i][1];
  const mean = (a, b) => { let t = 0; for (let i = a; i <= b; i++) t += price(i); return t / (b - a + 1); };
  const AUC = { leaky: 0.745, causal: 0.514 };
  let mode = 'leaky';
  slider.min = WIN - 1; slider.max = n - 1 - HALF; slider.value = BRENT.findIndex(r => r[0] >= '2020-03-06');
  const range = i => mode === 'leaky' ? [i - HALF, i + HALF] : [i - WIN + 1, i];
  const line = (a, b, f) => path(Array.from({ length: b - a + 1 }, (_, k) => [x(a + k), y(f(a + k))]));
  function draw() {
    const d = +slider.value, [a, b] = range(d);
    svg.replaceChildren();
    [0, 25, 50, 75].forEach(v => svg.append(
      svgEl('line', { x1: 36, x2: 592, y1: y(v), y2: y(v), class: 'grid' }),
      svgEl('text', { x: 30, y: y(v) + 5, 'text-anchor': 'end' }, v ? String(v) : '$0')));
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].forEach((m, k) => {
      const i = BRENT.findIndex(r => +r[0].slice(5, 7) === k + 1);
      svg.append(svgEl('text', { x: x(i), y: 262 }, m));
    });
    svg.append(svgEl('rect', { x: x(a), width: x(d) - x(a), y: 15, height: 225, class: 'past' }));
    if (b > d) svg.append(svgEl('rect', { x: x(d), width: x(b) - x(d), y: 15, height: 225, class: 'future' }));
    svg.append(
      svgEl('path', { d: line(d, n - 1, price), class: 'unknown' }),
      svgEl('path', { d: line(0, d, price), class: 'price' }),
      svgEl('path', { d: line(WIN - 1, d, i => mean(...range(i))), class: 'smooth' }),
      svgEl('line', { x1: x(d), x2: x(d), y1: 15, y2: 240, class: 'today' }),
      svgEl('circle', { cx: x(d), cy: y(mean(a, b)), r: 5.5, class: 'dot' }));
    const date = new Date(BRENT[d][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    slider.setAttribute('aria-valuetext', date);
    $('#leak-text').textContent = mode === 'leaky'
      ? `The smoothed value for ${date} uses ${HALF} days of prices that hadn't happened yet.`
      : `The smoothed value for ${date} uses only prices known on that day.`;
    $('#auc-num').textContent = AUC[mode];
    $('#auc-bar').style.width = (AUC[mode] - 0.5) * 200 + '%';
    $('#auc-bar').className = mode;
  }
  const buttons = $$('#leak .chips button');
  buttons.forEach(b => { b.onclick = () => { mode = b.dataset.mode; press(buttons, b); draw(); }; });
  slider.oninput = draw;
  draw();
}
{
  const rows = [[68, 48.9, 25.0, 86.2], [69, 62.6, 19.0, 90.4], [70, 45.2, 17.0, 85.1], [72, 49.4, 18.4, 93.7], [73, 47.4, 25.4, 92.4],
    [74, 53.2, 18.1, 93.4], [75, 58.9, 23.4, 91.6], [76, 54.3, 22.9, 93.4], [80, 54.7, 25.6, 89.2], [81, 58.3, 24.7, 87.9]];
  const svg = $('#coolant'), x = i => 50 + i * 58, y = v => 165 - v * 1.5;
  [0, 50, 100].forEach(v => svg.append(
    svgEl('line', { x1: 36, x2: 592, y1: y(v), y2: y(v), class: 'grid' }),
    svgEl('text', { x: 30, y: y(v) + 5, 'text-anchor': 'end' }, v + '°')));
  svg.append(
    svgEl('path', { d: path([...rows.map((r, i) => [x(i), y(r[3])]), ...rows.map((r, i) => [x(i), y(r[2])]).reverse()]) + 'Z', class: 'band' }),
    svgEl('path', { d: path(rows.map((r, i) => [x(i), y(r[1])])), class: 'price' }));
  rows.forEach((r, i) => {
    const dot = svgEl('circle', { cx: x(i), cy: y(r[1]), r: 4.5, class: 'dot' });
    const hit = svgEl('rect', { x: x(i) - 29, y: 0, width: 58, height: 200, fill: 'transparent' });
    hit.onpointerenter = hit.onclick = () => {
      $$('.dot', svg).forEach(c => c.setAttribute('r', c === dot ? 8 : 4.5));
      $('#coolant-text').textContent = `Session ${r[0]}: average ${r[1]} °C, from ${r[2]} to ${r[3]} °C.`;
    };
    svg.append(dot, svgEl('text', { x: x(i), y: 190, 'text-anchor': 'middle' }, String(r[0])), hit);
  });
}

/* ---------- Current section in the menu ---------- */
const links = $$('nav a');
const spy = new IntersectionObserver(entries => entries.forEach(e => {
  const a = links.find(l => l.hash === '#' + e.target.id);
  if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
}), { rootMargin: '-45% 0px -50% 0px' });
links.forEach(a => spy.observe($(a.hash)));

/* Reveal the interactive parts only once everything above has worked */
ask.hidden = $('#leak').hidden = filter.hidden = false;
