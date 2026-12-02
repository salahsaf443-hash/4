// مفسّر C++ مصغّر (جزء من اللغة المستخدم في Lab 1): متغيرات، مصفوفات، if/switch، حلقات، دوال، recursion، cin/cout
(() => {
  'use strict';
  const TS = new Set(['const','unsigned','signed','long','short','int','float','double','bool','string','char','void','auto','size_t']);
  const SPECIAL = ['float','double','bool','string','char','void','auto'];
  const ESC = (a, c) => ({ n: '\n', t: '\t', '0': '\0' }[c] ?? c);

  function lex(s) {
    const re = /(\s+)|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(#[^\n]*)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])')|(\d+\.?\d*(?:[eE][-+]?\d+)?[fFuUlL]*|\.\d+)|([A-Za-z_]\w*)|(<<|>>|<=|>=|==|!=|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|%=|->|::|[-+*\/%<>=!?:;,(){}\[\].&])/y;
    const T = []; let line = 1;
    while (re.lastIndex < s.length) {
      const st = re.lastIndex, m = re.exec(s);
      if (!m) throw { msg: `رمز غير مفهوم: «${s[st]}»`, line };
      if (m[1] || m[2] || m[3]) { line += (m[0].match(/\n/g) || []).length; continue; }
      let t;
      if (m[4]) t = { t: 'str', v: m[4].slice(1, -1).replace(/\\(.)/g, ESC) };
      else if (m[5]) t = { t: 'chr', v: m[5].slice(1, -1).replace(/\\(.)/g, ESC) };
      else if (m[6]) t = { t: 'num', v: parseFloat(m[6]), f: /[.eE]/.test(m[6]) };
      else if (m[7]) t = { t: 'id', v: m[7] };
      else t = { t: 'op', v: m[8] };
      t.line = line; T.push(t);
    }
    return T.filter((t, i) => !(t.v === 'std' && T[i + 1] && T[i + 1].v === '::') && !(t.v === '::' && T[i - 1] && T[i - 1].v === 'std'));
  }

  function parse(T) {
    let i = 0; const FN = {}, G = [];
    const nx = () => T[i++];
    const is = (v, o = 0) => { const x = T[i + o]; return !!x && (x.t === 'op' || x.t === 'id') && x.v === v; };
    const eat = (v) => (is(v) ? (i++, true) : false);
    const err = (m) => { throw { msg: m, line: (T[i] || T[T.length - 1] || { line: 1 }).line }; };
    const ex = (v) => { if (!eat(v)) err(`متوقَّع «${v}»` + (T[i] ? ` لكن وُجد «${T[i].v}»` : ' في نهاية الكود')); };
    const id = () => { const x = T[i]; if (!x || x.t !== 'id') err('متوقَّع اسم'); i++; return x.v; };
    const tyStart = () => { const x = T[i]; return !!x && x.t === 'id' && TS.has(x.v); };
    const ptype = () => { const a = []; while (tyStart()) a.push(nx().v); return a.find((t) => SPECIAL.includes(t)) || 'int'; };

    function params() {
      const r = []; ex('(');
      if (!eat(')')) {
        do {
          if (is('void') && is(')', 1)) { i++; break; }
          const ty = ptype(), ref = eat('&'), name = id(), arr = eat('[');
          if (arr) ex(']');
          r.push({ ty, ref, name, arr });
        } while (eat(','));
        ex(')');
      }
      return r;
    }
    function decl(ty, first, line) {
      const vars = []; let name = first;
      for (;;) {
        if (name == null) { eat('&'); name = id(); }
        const v = { name, arr: false, size: null, init: null };
        if (eat('[')) { v.arr = true; if (!is(']')) v.size = expr(); ex(']'); }
        if (eat('=')) {
          if (eat('{')) { const l = []; if (!is('}')) do { l.push(expr()); } while (eat(',')); ex('}'); v.init = { list: l }; }
          else v.init = expr();
        }
        vars.push(v); name = null;
        if (!eat(',')) break;
      }
      ex(';'); return { k: 'decl', ty, vars, line };
    }
    function block() {
      const line = T[i] ? T[i].line : 1; ex('{'); const body = [];
      while (!is('}')) { if (i >= T.length) err('قوس «}» ناقص'); body.push(stmt()); }
      i++; return { k: 'block', body, line };
    }
    function stmt() {
      const t = T[i]; if (!t) err('نهاية غير متوقعة'); const line = t.line;
      if (is('{')) return block();
      if (eat('if')) { ex('('); const c = expr(); ex(')'); const a = stmt(); const b = eat('else') ? stmt() : null; return { k: 'if', c, a, b, line }; }
      if (eat('while')) { ex('('); const c = expr(); ex(')'); return { k: 'while', c, b: stmt(), line }; }
      if (eat('do')) { const b = stmt(); ex('while'); ex('('); const c = expr(); ex(')'); ex(';'); return { k: 'do', c, b, line }; }
      if (eat('for')) {
        ex('('); let init = null;
        if (tyStart()) init = decl(ptype(), null, line);
        else if (!eat(';')) { init = { k: 'expr', e: expr(), line }; ex(';'); }
        const c = is(';') ? null : expr(); ex(';');
        const step = is(')') ? null : expr(); ex(')');
        return { k: 'for', init, c, step, b: stmt(), line };
      }
      if (eat('switch')) {
        ex('('); const e = expr(); ex(')'); ex('{'); const body = [];
        while (!is('}')) { if (i >= T.length) err('قوس «}» ناقص'); body.push(stmt()); }
        i++; return { k: 'switch', e, body, line };
      }
      if (eat('case')) { const e = expr(); ex(':'); return { k: 'case', e, line }; }
      if (eat('default')) { ex(':'); return { k: 'default', line }; }
      if (eat('break')) { ex(';'); return { k: 'break', line }; }
      if (eat('continue')) { ex(';'); return { k: 'continue', line }; }
      if (eat('return')) { const e = is(';') ? null : expr(); ex(';'); return { k: 'return', e, line }; }
      if (tyStart()) return decl(ptype(), null, line);
      const e = expr(); ex(';'); return { k: 'expr', e, line };
    }

    const LV = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    const AS = ['=', '+=', '-=', '*=', '/=', '%='];
    function expr() {
      const l = cond(), t = T[i];
      if (t && t.t === 'op' && AS.includes(t.v)) { i++; return { k: 'asg', op: t.v, l, r: expr(), line: t.line }; }
      return l;
    }
    function cond() {
      const c = bin(0);
      if (eat('?')) { const a = expr(); ex(':'); const b = expr(); return { k: 'cond', c, a, b }; }
      return c;
    }
    function bin(l) {
      if (l === LV.length) return un();
      let x = bin(l + 1);
      for (;;) {
        const t = T[i];
        if (t && t.t === 'op' && LV[l].includes(t.v)) { i++; x = { k: 'bin', op: t.v, l: x, r: bin(l + 1), line: t.line }; }
        else return x;
      }
    }
    function un() {
      const t = T[i]; if (!t) err('تعبير ناقص');
      if (t.t === 'op') {
        if (['!', '-', '+'].includes(t.v)) { i++; return { k: 'un', op: t.v, e: un(), line: t.line }; }
        if (t.v === '++' || t.v === '--') { i++; return { k: 'inc', pre: 1, d: t.v === '++' ? 1 : -1, e: un(), line: t.line }; }
        if (t.v === '(' && T[i + 1] && T[i + 1].t === 'id' && TS.has(T[i + 1].v)) { i++; const ty = ptype(); ex(')'); return { k: 'cast', ty, e: un() }; }
      }
      return post();
    }
    function post() {
      let x = prim();
      for (;;) {
        const t = T[i]; if (!t || t.t !== 'op') return x;
        if (t.v === '[') { i++; const ix = expr(); ex(']'); x = { k: 'idx', a: x, i: ix, line: t.line }; }
        else if (t.v === '(' && x.k === 'id') { i++; const args = []; if (!eat(')')) { do { args.push(expr()); } while (eat(',')); ex(')'); } x = { k: 'call', n: x.n, args, line: t.line }; }
        else if (t.v === '++' || t.v === '--') { i++; x = { k: 'inc', pre: 0, d: t.v === '++' ? 1 : -1, e: x, line: t.line }; }
        else if (t.v === '.') { i++; const m = id(); ex('('); ex(')'); x = { k: 'meth', o: x, m, line: t.line }; }
        else return x;
      }
    }
    function prim() {
      const t = nx(); if (!t) err('تعبير ناقص');
      if (t.t === 'num') return { k: 'num', v: t.v, f: t.f };
      if (t.t === 'str' || t.t === 'chr') return { k: 'str', v: t.v };
      if (t.t === 'id') {
        if (t.v === 'true') return { k: 'num', v: 1 };
        if (t.v === 'false') return { k: 'num', v: 0 };
        return { k: 'id', n: t.v, line: t.line };
      }
      if (t.v === '(') { const e = expr(); ex(')'); return e; }
      i--; err(`رمز غير متوقع «${t.v}»`);
    }

    while (i < T.length) {
      if (is('using')) { while (i < T.length && !eat(';')) i++; continue; }
      const line = T[i].line, ty = ptype(), name = id();
      if (is('(')) {
        const p = params();
        if (eat(';')) continue;
        const body = block();
        FN[name] = { ty, params: p, body, end: T[i - 1].line };
      } else G.push(decl(ty, name, line));
    }
    return { FN, G };
  }

  window.CppRun = function (src, input) {
    const steps = [], tree = [], frames = [], G = Object.create(null);
    const IO = { cout: {}, cin: {}, endl: {} };
    const lines = input || [], echoed = new Set(), toks = [];
    lines.forEach((ln, li) => ln.split(/\s+/).filter(Boolean).forEach((t) => toks.push({ t, li })));
    let out = '', ip = 0, cur = -1, pend = null, FN = {}, error = null, need = false;
    const fail = (msg, line) => { throw { msg, line }; };
    const fmt = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? '' + v : '' + +v.toPrecision(6)) : v == null ? '' : '' + v);
    const dflt = (ty) => (ty === 'string' || ty === 'char' ? '' : 0);
    const cn = (v) => (typeof v === 'string' ? v.charCodeAt(0) : v);
    const co = (ty, v) => {
      switch (ty) {
        case 'int': return (typeof v === 'string' ? v.charCodeAt(0) : Math.trunc(v)) | 0;
        case 'bool': return v ? 1 : 0;
        case 'float': case 'double': return cn(v) + 0;
        case 'char': return typeof v === 'number' ? String.fromCharCode(v) : v;
        default: return v;
      }
    };
    const vars = (f) => { const r = []; for (const s of f.sc) for (const k in s) { const c = s[k]; r.push([k, Array.isArray(c.v) ? c.v.slice() : c.v]); } return r; };
    function snap(line, msg) {
      if (steps.length >= 5000) fail('تجاوز الحد الأقصى للخطوات (5000) — ربما حلقة لا نهائية؟', line);
      steps.push({ line, msg: msg || pend, out: out.length, cur, stack: frames.map((f) => ({ fn: f.fn, vars: vars(f) })) });
      pend = null;
    }
    const find = (n, f) => { for (let k = f.sc.length - 1; k >= 0; k--) if (n in f.sc[k]) return f.sc[k][n]; return G[n]; };
    const look = (n, f, line) => find(n, f) || (n in IO ? { v: IO[n] } : fail(`المتغير «${n}» غير معرّف`, line));
    const put = (b) => { out += b === IO.endl ? '\n' : fmt(b); if (out.length > 20000) fail('المخرجات كبيرة جدًا', 0); };

    function isF(n, f) {
      switch (n.k) {
        case 'num': return !!n.f;
        case 'id': { const c = find(n.n, f); return !!c && (c.ty === 'float' || c.ty === 'double'); }
        case 'idx': return isF(n.a, f);
        case 'bin': return ['+', '-', '*', '/'].includes(n.op) && (isF(n.l, f) || isF(n.r, f));
        case 'un': return isF(n.e, f);
        case 'cond': return isF(n.a, f) || isF(n.b, f);
        case 'cast': return n.ty === 'float' || n.ty === 'double';
        case 'asg': return isF(n.l, f);
        case 'call': { const d = FN[n.n]; return !!d && (d.ty === 'float' || d.ty === 'double'); }
        default: return false;
      }
    }
    function arith(op, a, b, fl, line) {
      if (op === '+' && (typeof a === 'string' || typeof b === 'string')) return '' + a + b;
      if (typeof a === 'string' && typeof b === 'string' && ['<', '>', '<=', '>=', '==', '!='].includes(op)) { a = a.length === 1 ? a : a; }
      else { a = cn(a); b = cn(b); }
      let r;
      switch (op) {
        case '+': r = a + b; break;
        case '-': r = a - b; break;
        case '*': r = fl ? a * b : Math.imul(a, b); break;
        case '/': if (!fl && b === 0) fail('القسمة على صفر', line); r = fl ? a / b : Math.trunc(a / b); break;
        case '%': if (!b) fail('باقي القسمة على صفر', line); r = a % b; break;
        case '<': return a < b ? 1 : 0;
        case '>': return a > b ? 1 : 0;
        case '<=': return a <= b ? 1 : 0;
        case '>=': return a >= b ? 1 : 0;
        case '==': return a === b ? 1 : 0;
        case '!=': return a !== b ? 1 : 0;
        case '<<': r = a << b; break;
        case '>>': r = a >> b; break;
        default: fail('عملية غير مدعومة: ' + op, line);
      }
      return fl ? r : r | 0;
    }
    function lv(n, f) {
      if (n.k === 'id') return look(n.n, f, n.line);
      if (n.k === 'idx') {
        const a = ev(n.a, f), i = ev(n.i, f), base = n.a.k === 'id' ? find(n.a.n, f) : null, ty = base ? base.ty : 'int';
        if (!Array.isArray(a)) fail('هذا ليس مصفوفة', n.line);
        if (!(i >= 0 && i < a.length)) fail(`الفهرس ${i} خارج حدود المصفوفة (حجمها ${a.length})`, n.line);
        return { ty, get v() { return a[i]; }, set v(x) { a[i] = co(ty, x); } };
      }
      return fail('لا يمكن الإسناد لهذا التعبير', n.line);
    }
    function readIn(ty, line) {
      if (ip >= toks.length) throw { need: true, line };
      const k = toks[ip++], t = k.t;
      if (!echoed.has(k.li)) { echoed.add(k.li); out += lines[k.li] + '\n'; }
      return ty === 'string' ? t : ty === 'char' ? t[0] : ty === 'float' || ty === 'double' ? parseFloat(t) || 0 : parseInt(t, 10) || 0;
    }
    function ev(n, f) {
      switch (n.k) {
        case 'num': case 'str': return n.v;
        case 'id': return look(n.n, f, n.line).v;
        case 'idx': return lv(n, f).v;
        case 'un': { const v = ev(n.e, f); return n.op === '!' ? (v ? 0 : 1) : n.op === '-' ? -cn(v) : cn(v); }
        case 'cast': return co(n.ty, ev(n.e, f));
        case 'cond': return ev(n.c, f) ? ev(n.a, f) : ev(n.b, f);
        case 'meth': { const o = ev(n.o, f); if (typeof o === 'string' && (n.m === 'length' || n.m === 'size')) return o.length; return fail(`الدالة .${n.m}() غير مدعومة`, n.line); }
        case 'inc': { const c = lv(n.e, f), old = c.v; c.v = co(c.ty, cn(old) + n.d); return n.pre ? c.v : old; }
        case 'asg': {
          const c = lv(n.l, f); let r = ev(n.r, f);
          if (n.op !== '=') r = arith(n.op[0], c.v, r, isF(n.l, f) || isF(n.r, f), n.line);
          c.v = co(c.ty, r); return c.v;
        }
        case 'bin': {
          const op = n.op;
          if (op === '&&') return ev(n.l, f) && ev(n.r, f) ? 1 : 0;
          if (op === '||') return ev(n.l, f) || ev(n.r, f) ? 1 : 0;
          const a = ev(n.l, f);
          if (op === '<<' && a === IO.cout) { put(ev(n.r, f)); return a; }
          if (op === '>>' && a === IO.cin) { const c = lv(n.r, f); c.v = readIn(c.ty, n.line); return a; }
          return arith(op, a, ev(n.r, f), isF(n.l, f) || isF(n.r, f), n.line);
        }
        case 'call': {
          const d = FN[n.n];
          if (!d) fail(`الدالة «${n.n}» غير معرّفة`, n.line);
          if (n.args.length !== d.params.length) fail(`الدالة «${n.n}» تتوقع ${d.params.length} معاملات`, n.line);
          const args = n.args.map((a, k) => { const p = d.params[k]; if (p.ref) return lv(a, f); const v = ev(a, f); return { v: p.arr ? v : co(p.ty, v), ty: p.ty }; });
          return call(d, args, n.n, n.line);
        }
      }
      return fail('تعبير غير مدعوم', n.line);
    }
    function declare(v, ty, f) {
      const sc = f.sc[f.sc.length - 1]; let val;
      if (v.arr) {
        const L = v.init && v.init.list, a = L ? L.map((e) => co(ty, ev(e, f))) : [], n = v.size ? ev(v.size, f) : a.length;
        if (!(n >= 0 && n <= 10000)) fail('حجم المصفوفة غير صالح', 0);
        while (a.length < n) a.push(dflt(ty));
        val = a;
      } else if (v.init) {
        val = ev(v.init, f);
        if (ty === 'auto') ty = typeof val === 'string' ? 'string' : isF(v.init, f) ? 'double' : 'int';
        val = co(ty, val);
      } else val = dflt(ty);
      sc[v.name] = { v: val, ty };
    }
    function loopSig(r) { return r && r.c === 'break' ? 'b' : r && r.c === 'return' ? 'r' : ''; }
    function exec(s, f) {
      switch (s.k) {
        case 'block': {
          f.sc.push(Object.create(null));
          try { for (const x of s.body) { const r = exec(x, f); if (r) return r; } } finally { f.sc.pop(); }
          return;
        }
        case 'decl': snap(s.line); for (const v of s.vars) declare(v, s.ty, f); return;
        case 'expr': snap(s.line); ev(s.e, f); return;
        case 'if': snap(s.line); return ev(s.c, f) ? exec(s.a, f) : s.b ? exec(s.b, f) : undefined;
        case 'while':
          for (;;) { snap(s.line); if (!ev(s.c, f)) break; const r = exec(s.b, f), g = loopSig(r); if (g === 'b') break; if (g === 'r') return r; }
          return;
        case 'do':
          for (;;) { const r = exec(s.b, f), g = loopSig(r); if (g === 'b') break; if (g === 'r') return r; snap(s.line); if (!ev(s.c, f)) break; }
          return;
        case 'for': {
          f.sc.push(Object.create(null));
          try {
            if (s.init) exec(s.init, f);
            for (;;) {
              snap(s.line); if (s.c && !ev(s.c, f)) break;
              const r = exec(s.b, f), g = loopSig(r); if (g === 'b') break; if (g === 'r') return r;
              if (s.step) ev(s.step, f);
            }
          } finally { f.sc.pop(); }
          return;
        }
        case 'switch': {
          snap(s.line); const v = ev(s.e, f), b = s.body;
          let i = b.findIndex((x) => x.k === 'case' && ev(x.e, f) === v);
          if (i < 0) i = b.findIndex((x) => x.k === 'default');
          if (i < 0) return;
          f.sc.push(Object.create(null));
          try {
            for (let j = i; j < b.length; j++) {
              if (b[j].k === 'case' || b[j].k === 'default') continue;
              const r = exec(b[j], f); if (r) return r.c === 'break' ? undefined : r;
            }
          } finally { f.sc.pop(); }
          return;
        }
        case 'break': return { c: 'break' };
        case 'continue': return { c: 'continue' };
        case 'return': {
          snap(s.line); const v = s.e ? ev(s.e, f) : undefined;
          snap(s.line, [v === undefined ? 'ترجع الدالة' : `ترجع ${fmt(v)}`, v === undefined ? 'Function returns' : `Returns ${fmt(v)}`]);
          return { c: 'return', v };
        }
      }
    }
    function call(d, args, name, line) {
      if (frames.length >= 150) fail('تجاوز عمق الاستدعاءات (Stack Overflow) — راجع حالة التوقف', line);
      const label = name + '(' + args.map((c) => (Array.isArray(c.v) ? '…' : fmt(c.v))).join(', ') + ')', id = tree.length, prev = cur;
      tree.push({ id, parent: prev, label, callStep: steps.length, retStep: null, ret: undefined });
      cur = id; pend = [`نستدعي ${label}`, `Call ${label}`];
      const fr = { fn: label, sc: [Object.create(null)] };
      d.params.forEach((p, k) => { fr.sc[0][p.name] = args[k]; });
      frames.push(fr);
      const s = exec(d.body, fr), v = s && s.c === 'return' ? s.v : undefined;
      if (!s || s.c !== 'return') snap(d.end, ['نهاية الدالة', 'Function ends']);
      tree[id].retStep = steps.length - 1; tree[id].ret = v;
      frames.pop(); cur = prev;
      return d.ty === 'void' ? undefined : co(d.ty, v);
    }

    try {
      const P = parse(lex(src)); FN = P.FN;
      if (!FN.main) fail('لا توجد دالة main', 1);
      const gf = { fn: 'global', sc: [G] };
      P.G.forEach((d) => d.vars.forEach((v) => declare(v, d.ty, gf)));
      call(FN.main, [], 'main', 0);
      snap(FN.main.end, ['انتهى البرنامج', 'Program finished']);
    } catch (e) {
      if (e && e.need) need = true;
      else error = e && e.msg !== undefined ? e : { msg: 'خطأ داخلي: ' + (e && e.message || e), line: 0 };
    }
    return { steps, tree, out, error, need };
  };
})();
