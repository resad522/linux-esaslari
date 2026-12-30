(function () {
  'use strict';
  const $ = (t, a, ...kids) => {
    const e = document.createElement(t);
    for (const k in a || {}) { if (k === 'html') e.innerHTML = a[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), a[k]); else if (a[k] !== false && a[k] != null) e.setAttribute(k, a[k] === true ? '' : a[k]); }
    e.append(...kids.filter(x => x != null)); return e;
  };
  const CH = Lessons.chapters, main = document.getElementById('main'), nav = document.getElementById('nav'), menu = document.querySelector('.menu-btn');

  /* ---- irəliləyiş ---- */
  const KEY = 'linux-esaslari-v1';
  let prog = {};
  try { prog = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* yaddaş bağlıdır */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (e) { /* */ } drawNav(); };
  const count = ch => ch.units.reduce((s, u) => [s[0] + Math.min(prog[u.id] || 0, u.tasks.length), s[1] + u.tasks.length], [0, 0]);

  /* ---- irəliləyişi başqa ünvana və ya cihaza köçürmək ---- */
  const SITE = 'https://resad522.github.io/linux-esaslari/', onSite = location.href.startsWith(SITE);
  const UNITS = CH.flatMap(c => c.units);
  const moveLink = () => SITE + '?k=1#/kocur/' + UNITS.filter(u => prog[u.id] > 0).map(u => `${u.id}:${Math.min(prog[u.id], u.tasks.length)}`).join(',');
  let moved = null;
  /* linkdəki rəqəm yalnız indikindən böyükdürsə götürülür, yəni heç nə azalmır */
  function receive(code) {
    let ok = false;
    code.split(',').forEach(x => {
      const [id, n] = x.split(':'), u = UNITS.find(y => y.id === id), v = Math.min(parseInt(n, 10) || 0, u ? u.tasks.length : 0);
      if (v > 0) { ok = true; if (v > (prog[id] || 0)) prog[id] = v; }
    });
    moved = ok ? 'İrəliləyişin köçürüldü. Qaldığın yerdən davam edə bilərsən.' : 'Bu linkdə irəliləyiş yoxdur. Onu yenidən yarat.';
    save();
  }
  function mover() {
    if (!onSite) return $('a', { class: 'second', href: moveLink() }, 'İrəliləyişi GitHub saytına köçür');
    return $('button', { type: 'button', onclick: async e => {
      const b = e.currentTarget, note = b.closest('.col').querySelector('.moved');
      try { await navigator.clipboard.writeText(moveLink()); note.textContent = 'Link kopyalandı. Onu başqa cihazda və ya brauzerdə aç.'; }
      catch (err) { note.textContent = 'Kopyalamaq alınmadı. Bu linki özün kopyala: ' + moveLink(); }
    } }, 'Başqa cihaza köçür');
  }

  /* ---- mətn ---- */
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const PERM = /^[-d]?(?:[r-][w-][xsStT-]){1,3}\+?$/;
  const bits = s => s.replace(/[rwxsStT]/g, c => `<span class="bit-${/[sStT]/.test(c) ? 's' : c}">${c}</span>`);
  const color = s => PERM.test(s) || /^[rwx]$/.test(s) ? (s[0] === 'd' ? 'd' + bits(s.slice(1)) : bits(s)) : esc(s);
  const inline = s => {
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return `\u0001${codes.length - 1}\u0001`; });
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\u0001(\d+)\u0001/g, (m, i) => `<code${codes[i].length < 24 ? ' class="nw"' : ''}>${color(codes[i])}</code>`);
  };
  function md(src) {
    const L = src.split('\n'); let o = '', i = 0;
    const cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, '|'));
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      if (l.startsWith('```')) { const b = []; i++; while (i < L.length && !L[i].startsWith('```')) b.push(L[i++]); i++; o += `<pre tabindex="0"><code>${b.map(paint).join('\n')}</code></pre>`; continue; }
      if (l.trim()[0] === '|') { const r = []; while (i < L.length && L[i].trim()[0] === '|') r.push(L[i++]); const h = cells(r[0]);
        o += '<div class="tw"><table>' + (h.some(Boolean) ? `<thead><tr>${h.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>` : '') + `<tbody>${r.slice(2).map(x => `<tr>${cells(x).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; continue; }
      const re = /^- /.test(l) ? /^- / : /^\d+\. /.test(l) ? /^\d+\. / : null;
      if (re) { const t = re.source[1] === '-' ? 'ul' : 'ol'; o += `<${t}>`; while (i < L.length && re.test(L[i])) o += `<li>${inline(L[i++].replace(re, ''))}</li>`; o += `</${t}>`; continue; }
      const p = []; while (i < L.length && L[i].trim() && !/^(```|\||- |\d+\. )/.test(L[i])) p.push(L[i++]);
      o += `<p>${inline(p.join(' '))}</p>`;
    }
    return o;
  }
  /* terminal sətrində icazələri rənglə */
  const paint = l => { const m = /^(\s*(?:\d+\s+)?)([-d](?:[r-][w-][xsStT-]){3}\+?)(\s.*)?$/.exec(l); return m ? esc(m[1]) + color(m[2]) + esc(m[3] || '') : esc(l); };

  /* ---- terminal paneli ---- */
  const LOOK = /^\s*(ls|pwd|cat|stat|id|whoami|groups|man|help|getfacl|history|echo|wc|head|tail|which|clear|ip)\b/;
  function lab(u) {
    let sh, n, hist = [], hi = 0, tries = 0;
    const id = 'in-' + u.id;
    const steps = $('ol', { class: 'steps' }), out = $('div', { class: 'out' }), label = $('label', { for: id }), say = $('div', { class: 'say', role: 'status', 'aria-live': 'polite' });
    const input = $('input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send' });
    const form = $('form', { class: 'line' }, label, input), scroll = $('div', { class: 'scroll' }, out, form), term = $('div', { class: 'term' }, scroll);
    const hintB = $('button', { type: 'button', onclick: () => { const t = u.tasks[n]; if (t) tell('', 'İpucu', [t.h]); input.focus({ preventScroll: true }); } }, 'İpucu');
    const ansB = $('button', { type: 'button', onclick: () => { const t = u.tasks[n]; if (t) { const a = [].concat(t.a); tell('', 'Cavab', [a.map(x => x ? `\`${x}\`` : 'Enter').join(', sonra ') + (t.edit ? ' və redaktorda yuxarıdakı iki sətir.' : ''), 'Özün yaz: əl yaddaşı oxumaqdan güclüdür.']); } input.focus({ preventScroll: true }); } }, 'Cavabı göstər');
    const resetB = $('button', { type: 'button', class: 'end', onclick: () => { const all = n >= u.tasks.length; start(all ? 0 : n); tell('', 'Mühit bərpa olundu', [all ? 'Birinci tapşırıqdan başlayırsan.' : 'Fayllar bu tapşırığın əvvəlindəki vəziyyətə qayıtdı.']); } }, 'Yenidən başla');

    const print = html => out.append($('pre', { html }));
    const down = () => { scroll.scrollTop = scroll.scrollHeight; };
    const tell = (cls, title, ps, extra) => { say.className = 'say ' + cls; say.replaceChildren($('b', { class: 't' }, title), ...ps.filter(Boolean).map(p => $('p', { html: inline(p) })), ...(extra ? [extra] : [])); };
    const promptLine = () => { const l = sh.prompt().split('\n'); const last = l.pop(); if (l.length) print(l.map(esc).join('\n')); label.textContent = last; input.classList.toggle('hidden', !!(sh.pending && sh.pending.hidden)); };

    function drawSteps() {
      steps.replaceChildren(...u.tasks.map((t, i) => $('li', { class: i < n ? 'done' : i === n ? 'now' : 'wait', 'aria-current': i === n ? 'step' : null },
        $('span', { class: 'm' }, i < n ? '✓' : i + 1 + '.'), $('span', { html: inline(t.q) + (i < n ? '<span class="sr"> (hazırdır)</span>' : '') }))));
      const end = n >= u.tasks.length; hintB.hidden = ansB.hidden = end;
    }
    /* əvvəlki tapşırıqları səssiz təkrarlayıb mühiti qurur */
    function start(k) {
      sh = u.setup(); n = k; tries = 0; out.replaceChildren();
      u.tasks.slice(0, k).forEach(t => [].concat(t.a).forEach(l => { const r = sh.run(l); if (r.edit) r.edit.save(t.edit || ''); }));
      closeEditor(); drawSteps(); promptLine();
    }
    function judge(c) {
      const e = Explain(c.res.issues), t = u.tasks[n];
      if (t && t.ok(c)) {
        n++; tries = 0; if (n > (prog[u.id] || 0)) prog[u.id] = n; drawSteps(); save();
        tell('ok', n >= u.tasks.length ? 'Düzdür, mövzu bitdi' : 'Düzdür', [t.w, ...e.notes, n >= u.tasks.length ? 'Terminal açıq qalır, sərbəst sınaqdan keçirə bilərsən.' : '']);
        return;
      }
      if (sh.pending) {
        const p = sh.pending.prompt;
        if (/authenticity/.test(p)) tell('', 'Server özünü təqdim edir', ['Bu, xəta deyil. Birinci dəfə qoşulursan, ona görə SSH bu serverə etibar edib-etmədiyini soruşur. Tam `yes` yaz.']);
        else if (/which to save/.test(p)) tell('', 'Açar harada saxlansın?', ['Mötərizədəki standart yer uyğundur. Boş saxlayıb Enter bas.']);
        else if (/Enter passphrase/.test(p)) tell('', 'Passphrase seç', ['Uydurma bir söz yaz, real parolunu yox. Yazdığın görünmür, bu normaldır.']);
        else tell('', 'Təsdiqlə', ['Eyni sözü bir də yaz.']);
        return;
      }
      if (!c.line.trim()) { if (e.main.length) tell('bad', 'Səhv var', e.main); return; }
      const d = t && t.d ? t.d(c) : null;
      if (e.main.length) { tries++; tell('bad', 'Səhv var', [e.main[0], e.main[1], d && !/^Burada|lazımdır\.$/.test(d) && c.res.code === 0 ? d : '', ...e.notes]); return; }
      if (!t) { say.className = 'say'; say.replaceChildren(); if (e.notes.length) tell('', 'Qeyd', e.notes); return; }
      if (c.res.clear) return;
      if (!d && LOOK.test(c.line)) { tell('near', 'Əmr düzgün işlədi', ['Baxmaq yaxşı vərdişdir. Tapşırıq isə hələ gözləyir: ' + t.q, ...e.notes]); return; }
      tries++;
      tell('near', 'Əmr işlədi, amma tapşırıq hələ həll olunmayıb', [d || 'Yazdığın əmr xətasızdır, sadəcə nəticəsi istənilən deyil. Tapşırığı bir də oxu: ' + t.q, tries >= 2 ? 'İpucu: ' + t.h : '', ...e.notes]);
    }
    function submit(line) {
      const hidden = sh.pending && sh.pending.hidden, was = sh.pending;
      print(`<span class="ps">${esc(label.textContent)}</span><span class="echo">${hidden ? '' : esc(line)}</span>`);
      if (line.trim() && !was) hist.push(line);
      hi = hist.length; input.value = '';
      const res = sh.run(line);
      if (res.clear) out.replaceChildren();
      res.log.forEach(x => { if (x.t) print(x.t.replace(/\n$/, '').split('\n').map(l => x.s === 'err' ? `<span class="err">${esc(l)}</span>` : paint(l)).join('\n')); });
      if (res.edit) { openEditor(res, line); return; }
      promptLine(); judge({ line: was ? sh.active.history[sh.active.history.length - 1] || line : line, res, sh }); down();
    }
    let ed = null;
    function closeEditor() { if (ed) { ed.remove(); ed = null; } scroll.hidden = false; }
    function openEditor(res, line) {
      const eid = 'ed-' + u.id, ta = $('textarea', { id: eid, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' }); ta.value = res.edit.text;
      const fin = keep => { const v = ta.value; closeEditor(); if (keep) { const err = res.edit.save(v); if (err) print(`<span class="err">[ Error writing ${esc(res.edit.path)}: ${esc(err)} ]</span>`); else print(`<span class="ps">[ ${esc(res.edit.path)} yadda saxlandı ]</span>`); } promptLine(); down(); judge({ line, res: Object.assign(res, { issues: sh.active.issues }), sh }); input.focus({ preventScroll: true }); };
      ed = $('div', { class: 'edit' }, $('label', { for: eid }, 'nano: ' + res.edit.path), ta, $('div', { class: 'row' }, $('button', { type: 'button', onclick: () => fin(true) }, 'Yadda saxla'), $('button', { type: 'button', onclick: () => fin(false) }, 'Ləğv et')));
      ta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); fin(true); } });
      scroll.hidden = true; term.append(ed); ta.focus({ preventScroll: true });
      tell('', 'Redaktor açıldı', ['Mətni yaz və "Yadda saxla" düyməsini bas. Real `nano`-da bu, Ctrl+O, Enter, sonra Ctrl+X-dir.']);
    }
    function complete() {
      const v = input.value, m = /(\S*)$/.exec(v)[0], first = !v.slice(0, v.length - m.length).trim(), a = sh.active;
      let c = [], pre = '';
      if (first && !m.includes('/')) c = Object.keys(Shell.commands).filter(x => x.startsWith(m)).map(x => x + ' ');
      else {
        pre = m.includes('/') ? m.slice(0, m.lastIndexOf('/') + 1) : '';
        const d = a.lookup(a.abs(pre.replace(/^~/, a.home) || '.')).node, b = m.slice(pre.length);
        if (d && d.children && a.can(d, 4)) c = Object.keys(d.children).filter(x => x.startsWith(b) && (b[0] === '.' || x[0] !== '.')).map(x => x + (d.children[x].type === 'd' ? '/' : ' '));
      }
      if (!c.length) return;
      let s = c[0]; c.forEach(x => { while (!x.startsWith(s)) s = s.slice(0, -1); });
      if (c.length > 1 && pre + s === m) { print(esc(c.map(x => x.trim()).join('  '))); down(); }
      input.value = v.slice(0, v.length - m.length) + pre + s;
    }
    form.addEventListener('submit', e => { e.preventDefault(); submit(input.value); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { if (!hist.length || sh.pending) return; e.preventDefault(); hi = Math.max(0, Math.min(hist.length, hi + (e.key === 'ArrowUp' ? -1 : 1))); input.value = hist[hi] || ''; }
      else if (e.key === 'Tab' && !e.shiftKey && input.value.trim() && !sh.pending) { e.preventDefault(); complete(); }
      else if (e.ctrlKey && e.key === 'c' && input.selectionStart === input.selectionEnd) { e.preventDefault(); print(`<span class="ps">${esc(label.textContent)}</span>${esc(input.value)}^C`); input.value = ''; sh.pending = null; if (sh.remote) sh.remote.pending = null; promptLine(); down(); }
      else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); out.replaceChildren(); }
    });
    scroll.addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
    start(Math.min(prog[u.id] || 0, u.tasks.length));
    if (n >= u.tasks.length) tell('ok', 'Bu mövzunu bitirmisən', ['Sərbəst sınaqdan keçir və ya "Yenidən başla" ilə təkrarla.']);
    return $('div', { class: 'lab' }, steps, term, say, $('div', { class: 'bar' }, hintB, ansB, resetB));
  }

  /* ---- icazə hesablayıcısı ---- */
  function calc() {
    const box = {}, sum = {}, o = $('output', {});
    const upd = () => {
      const v = k => ['r', 'w', 'x'].reduce((s, b, i) => s + (box[k + b].checked ? 4 >> i : 0), 0);
      let t = '', s = '';
      for (const k of 'ugo') { const n = v(k); sum[k].textContent = n; t += n; s += ['r', 'w', 'x'].map(b => box[k + b].checked ? b : '-').join(''); }
      o.innerHTML = `chmod ${t} fayl &nbsp; ${bits(s)}`;
    };
    const rows = [['u', 'Sahibi'], ['g', 'Qrup'], ['o', 'Qalanlar']].map(([k, name]) => $('tr', {}, $('th', { scope: 'row' }, name),
      ...['r', 'w', 'x'].map((b, i) => { const c = box[k + b] = $('input', { type: 'checkbox', onchange: upd, 'aria-label': `${name}: ${b}` }); c.checked = (6 - (k !== 'u' ? 2 : 0) - (k === 'o' ? 4 : 0)) & (4 >> i); return $('td', {}, $('label', {}, c, $('span', { class: 'bit-' + b }, `${b}=${4 >> i}`))); }), sum[k] = $('td', { class: 'sum' })));
    const el = $('div', { class: 'calc', role: 'group', 'aria-label': 'İcazə hesablayıcısı' }, $('table', {}, $('tbody', {}, ...rows)), o); upd(); return el;
  }

  /* ---- səhifələr ---- */
  function drawNav() {
    const cur = location.hash.split('/')[1];
    nav.replaceChildren($('a', { href: '#/', 'aria-current': cur ? null : 'page' }, $('span', {}), $('span', {}, 'Ümumi baxış')),
      $('ol', {}, ...CH.map((c, i) => $('li', {}, $('a', { href: '#/' + c.id, 'aria-current': c.id === cur ? 'page' : null }, $('span', { class: 'i' }, no(i)), $('span', {}, c.title), stat(c, 'n'))))));
  }
  const no = i => String(i + 1).padStart(2, '0');
  const stat = (c, cls) => { const [a, b] = count(c); return $('span', { class: cls + (a === b ? ' full' : '') }, `${a}/${b}`); };
  function home() {
    const done = CH.some(c => count(c)[0]), next = CH.find(c => { const [a, b] = count(c); return a < b; }) || CH[0];
    return $('div', { class: 'col' }, $('h1', {}, 'Linux-u yazaraq öyrən'),
      $('p', { class: 'lead' }, 'Hər mövzu qısa izahla başlayır, altında kiçik terminal var. Əmri özün yazırsan, səhv edəndə nəyin və niyə səhv olduğunu oxuyursan.'),
      $('div', { class: 'go' }, $('a', { class: 'primary', href: '#/' + next.id }, done ? 'Davam et: ' + next.title : 'Birinci mövzudan başla'), done ? mover() : null),
      $('p', { class: 'moved', role: 'status' }, moved || ''),
      $('div', { class: 'rule' }, $('h2', {}, 'Mövzular')),
      $('ol', { class: 'toc' }, ...CH.map((c, i) => $('li', {}, $('a', { href: '#/' + c.id }, $('span', { class: 'i' }, no(i)), $('b', {}, c.title), stat(c, 'p'), $('span', { class: 's' }, c.sub))))),
      $('div', { class: 'rule' }, $('h2', {}, 'Başlamazdan əvvəl')), $('div', { class: 'src md', html: md(`Terminal simulyasiyadır: heç bir əmr kompüterinə toxunmur, buradakı açar, parol və hash-lər uydurmadır. İstədiyini sına, pozsan "Yenidən başla" bərpa edir.

Dərslər layihənin mövzularını əhatə edir, layihə tapşırıqlarının və quiz-in cavablarını vermir. Orada yazılan tələb buradakından fərqlidirsə, layihəyə əməl et.`) }),
      $('div', { class: 'rule' }, $('h2', {}, 'Mənbələr')), $('ul', { class: 'src' }, ...SRC.map(([t, h]) => $('li', {}, $('a', { href: h, rel: 'noopener' }, t)))));
  }
  const SRC = [['Linux Journey: File Permissions', 'https://labex.io/lesson/file-permissions'], ['Filesystem Hierarchy Standard 3.0', 'https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html'], ['Red Hat: SUID, SGID, Sticky Bit', 'https://www.redhat.com/en/blog/suid-sgid-sticky-bit'], ['The Linux Security Journey: ACL', 'https://medium.com/@boutnaru/the-linux-security-journey-acl-access-control-lists-18310ab2966f'], ['SSH Academy: SSH Protocol', 'https://www.ssh.com/academy/ssh/protocol'], ['Linux man səhifələri', 'https://man7.org/linux/man-pages/'], ['MITRE ATT&CK T1222', 'https://attack.mitre.org/techniques/T1222/'], ['CWE-732', 'https://cwe.mitre.org/data/definitions/732.html'], ['NIST SP 800-123', 'https://csrc.nist.gov/pubs/sp/800/123/final']];
  function chapter(c) {
    const i = CH.indexOf(c), nx = CH[i + 1];
    return $('div', { class: 'col' }, $('div', { class: 'meta' }, $('span', {}, 'Mövzu ' + no(i)), $('span', {}, `${count(c)[1]} tapşırıq`)), $('h1', {}, c.title), $('p', { class: 'lead' }, c.sub), $('div', { class: 'md', html: md(c.intro) }),
      $('dl', { class: 'words' }, ...c.words.map(([t, d]) => $('div', {}, $('dt', { html: inline(t) }), $('dd', { html: inline(d) })))),
      ...c.units.map(u => $('section', { class: 'unit', id: 'u-' + u.id, 'aria-labelledby': 'h-' + u.id }, $('header', {}, $('h2', { id: 'h-' + u.id }, u.title), $('div', { class: 'cmd' }, u.cmd)), $('div', { class: 'md', html: md(u.md) }), u.calc ? calc() : null, lab(u))),
      $('div', { class: 'next' }, $('a', { href: '#/' }, 'Bütün mövzular'), nx ? $('a', { class: 'primary', href: '#/' + nx.id }, 'Növbəti: ' + nx.title) : null));
  }
  function route(first) {
    if (location.hash && !location.hash.startsWith('#/')) return;
    if (location.hash.startsWith('#/kocur/')) { const code = location.hash.slice(8).replace(/%3A/gi, ":").replace(/%2C/gi, ","); history.replaceState(null, '', location.pathname + '#/'); receive(code); } else if (first !== true) moved = null;
    const id = location.hash.split('/')[1], c = CH.find(x => x.id === id);
    main.replaceChildren(c ? chapter(c) : home());
    document.title = (c ? c.title + ' · ' : '') + 'Linux əsasları';
    nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); drawNav(); scrollTo(0, 0);
    if (first !== true) main.focus({ preventScroll: true });
  }
  menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
  addEventListener('hashchange', route); route(true);
})();
