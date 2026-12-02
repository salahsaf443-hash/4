(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const EX = {
    factorial: { n: 'Factorial (recursion)', input: '', code: `#include <iostream>
using namespace std;

int factorial(int n) {
    if (n == 0)
        return 1;
    else
        return n * factorial(n - 1);
}

int main() {
    int number;
    cin >> number;
    cout << "Factorial: " << factorial(number) << endl;
    return 0;
}` },
    fib: { n: 'Fibonacci (recursion + for)', input: '', code: `#include <iostream>
using namespace std;

int fibonacci(int n) {
    if (n == 0)
        return 0;
    else if (n == 1)
        return 1;
    else
        return fibonacci(n - 1) + fibonacci(n - 2);
}

int main() {
    int n;
    cin >> n;
    for (int i = 0; i < n; i++) {
        cout << fibonacci(i) << " ";
    }
    cout << endl;
    return 0;
}` },
    grades: { n: 'Arrays + if', input: '', code: `#include <iostream>
using namespace std;

int main() {
    int grades[5];
    int sum = 0;
    for (int i = 0; i < 5; i++) {
        cin >> grades[i];
        sum += grades[i];
    }
    for (int i = 0; i < 5; i++) {
        if (grades[i] >= 50)
            cout << grades[i] << " Pass" << endl;
        else
            cout << grades[i] << " Fail" << endl;
    }
    cout << "Average: " << sum / 5.0 << endl;
    return 0;
}` },
    sw: { n: 'switch (day)', input: '', code: `#include <iostream>
using namespace std;

int main() {
    int day;
    cin >> day;
    switch (day) {
        case 1: cout << "Sunday"; break;
        case 2: cout << "Monday"; break;
        case 3: cout << "Tuesday"; break;
        default: cout << "Invalid day";
    }
    cout << endl;
    return 0;
}` }
  };

  const I18N = {
    ar: { title: 'جرّب كود C++ وشاهده يعمل', sub: 'اختر مثالًا أو اكتب كودك، اضغط «شغّل» ثم تابع كل خطوة.', run: 'شغّل', edit: 'تعديل الكود', example: 'مثال', input: 'مدخلات جاهزة (اختياري): لو تركتها فارغة سيسألك البرنامج وقت cin', vars: 'المتغيرات (Stack)', treeH: 'شجرة الاستدعاءات', outH: 'المخرجات', play: 'تشغيل', pause: 'إيقاف', next: 'خطوة للأمام', prev: 'خطوة للخلف', reset: 'من البداية', speed: 'السرعة', intro: 'اضغط «شغّل» لتبدأ.', wait: 'البرنامج ينتظر إدخالك (cin): اكتب القيمة في خانة المخرجات واضغط Enter', send: 'إدخال', ph: 'اكتب القيمة هنا…', line: 'السطر', lang: 'English', home: 'شرح Fibonacci' },
    en: { title: 'Run C++ code and watch it execute', sub: 'Pick an example or write your own, press Run, then step through.', run: 'Run', edit: 'Edit code', example: 'Example', input: 'Preset input (optional): if empty, the program asks you at cin', vars: 'Variables (Stack)', treeH: 'Call tree', outH: 'Output', play: 'Play', pause: 'Pause', next: 'Next step', prev: 'Previous', reset: 'Restart', speed: 'Speed', intro: 'Press Run to begin.', wait: 'The program is waiting for input (cin): type a value in the output box and press Enter', send: 'Send', ph: 'Type a value…', line: 'Line', lang: 'العربية', home: 'Fibonacci guide' }
  };

  let lang = 'ar', R = { steps: [], tree: [], out: '', error: null }, idx = -1, playing = false, timer = null, speed = 1, running = false, typed = [], resume = false;
  const t = (k) => I18N[lang][k];
  const pre = () => $('inp').value.split('\n').filter((l) => l.trim());

  $('ex').innerHTML = Object.entries(EX).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('');
  const loadEx = () => { const e = EX[$('ex').value]; $('src').value = e.code; $('inp').value = e.input; showEdit(); };

  function showEdit() { pause(); running = false; $('src').hidden = false; $('code').hidden = true; R = { steps: [], tree: [], out: '', error: null }; idx = -1; $('tree').innerHTML = ''; render(); }

  function buildTree() {
    const el = $('tree'); el.innerHTML = ''; const T = R.tree; if (!T.length) return;
    const kids = {}; T.forEach((n) => { (kids[n.parent] = kids[n.parent] || []).push(n); });
    const mk = (n) => {
      const b = document.createElement('div'); b.className = 'branch';
      const c = document.createElement('div'); c.className = 'card';
      c.innerHTML = `<span>${esc(n.label)}</span><span class="res"></span>`;
      b.appendChild(c); n.b = b; n.c = c;
      const ks = kids[n.id];
      if (ks) { const w = document.createElement('div'); w.className = 'children'; ks.forEach((k) => w.appendChild(mk(k))); b.appendChild(w); n.w = w; n.k0 = ks[0]; }
      return b;
    };
    el.appendChild(mk(T[0]));
  }

  function run() {
    pause();
    const src = $('src').value;
    typed = []; resume = false; R = window.CppRun(src, pre());
    $('code').innerHTML = src.split('\n').map((l, i) => `<div class="line" data-l="${i + 1}"><span class="no">${i + 1}</span><span>${esc(l) || ' '}</span></div>`).join('');
    $('src').hidden = true; $('code').hidden = false; running = true;
    buildTree(); idx = R.steps.length ? 0 : -1; render();
  }

  function fmtV(v) { return typeof v === 'string' ? `"${esc(v)}"` : esc(v); }
  function render() {
    const L = lang === 'ar' ? 0 : 1, S = R.steps, s = S[idx], last = running && idx >= S.length - 1, bad = last && !!R.error;
    document.querySelectorAll('.line').forEach((el) => {
      const n = +el.dataset.l;
      el.classList.toggle('on', !!s && !bad && s.line === n);
      el.classList.toggle('err', bad && R.error.line === n);
    });
    const waiting = running && !!R.need && idx >= S.length - 1;
    $('explainBox').classList.toggle('err', bad);
    $('explain').textContent = !running ? t('intro') : waiting ? t('wait') : bad ? `⚠ ${t('line')} ${R.error.line}: ${R.error.msg}` : s ? (s.msg ? s.msg[L] : `${t('line')} ${s.line}`) : t('intro');
    $('count').textContent = running ? `${Math.max(idx + 1, 0)} / ${S.length}` : '';
    $('prev').disabled = !running || idx <= 0;
    $('next').disabled = !running || idx >= S.length - 1;
    $('play').disabled = !running || !S.length || waiting;
    $('reset').disabled = !running;
    $('playIc').textContent = playing ? '❚❚' : '▶';
    $('playTx').textContent = playing ? t('pause') : t('play');
    $('vars').innerHTML = (s ? s.stack.slice().reverse() : []).map((fr) =>
      `<div class="fr"><b dir="ltr">${esc(fr.fn)}</b><div class="vs">${fr.vars.map(([k, v]) =>
        `<span class="vr"><i dir="ltr">${esc(k)}</i>${Array.isArray(v) ? `<span class="arr" dir="ltr">${v.map((x) => `<em>${fmtV(x)}</em>`).join('')}</span>` : `<code>${fmtV(v)}</code>`}</span>`).join('')}</div></div>`).join('');
    $('out').textContent = bad ? R.out : R.out.slice(0, s ? s.out : 0);
    $('inrow').hidden = !waiting; if (waiting) $('cin').focus();
    R.tree.forEach((n) => {
      const seen = n.callStep <= idx, done = n.retStep !== null && n.retStep <= idx, act = !!s && s.cur === n.id;
      n.b.classList.toggle('seen', seen);
      n.c.classList.toggle('done', done); n.c.classList.toggle('active', act); n.c.classList.toggle('wait', seen && !done && !act);
      n.c.querySelector('.res').textContent = done && n.ret !== undefined ? `= ${n.ret}` : '';
      if (n.w) n.w.classList.toggle('on', n.k0.callStep <= idx);
    });
    const a = document.querySelector('.card.active'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    const ln = document.querySelector('.line.on'); if (ln) ln.scrollIntoView({ block: 'nearest' });
  }

  const go = (i) => { idx = Math.min(Math.max(i, 0), R.steps.length - 1); render(); };
  function pause() { playing = false; clearTimeout(timer); if (running) render(); }
  function tick() { if (!playing) return; if (idx >= R.steps.length - 1) { resume = !!R.need; pause(); return; } go(idx + 1); timer = setTimeout(tick, 900 / speed); }
  function play() { if (R.need && idx >= R.steps.length - 1) return; if (idx >= R.steps.length - 1) idx = 0; playing = true; render(); timer = setTimeout(tick, 300); }

  function applyLang() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $('lang').textContent = t('lang'); $('cin').placeholder = t('ph'); render();
  }

  $('run').onclick = run;
  $('edit').onclick = showEdit;
  $('ex').onchange = loadEx;
  $('play').onclick = () => (playing ? pause() : play());
  $('next').onclick = () => { pause(); go(idx + 1); };
  $('prev').onclick = () => { pause(); go(idx - 1); };
  $('reset').onclick = () => { pause(); go(0); };
  $('lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; applyLang(); };
  $('speed').oninput = (e) => { speed = +e.target.value; $('speedOut').textContent = speed + 'x'; };

  function submit() {
    const v = $('cin').value.trim(); if (!v || !running) return;
    $('cin').value = ''; typed.push(v);
    R = window.CppRun($('src').value, pre().concat(typed)); buildTree();
    idx = Math.min(idx + 1, R.steps.length - 1); render();
    if (resume && idx < R.steps.length - 1) { resume = false; play(); }
  }
  $('send').onclick = submit;
  $('cin').onkeydown = (e) => { if (e.key === 'Enter') submit(); };

  loadEx(); applyLang(); run();
})();
