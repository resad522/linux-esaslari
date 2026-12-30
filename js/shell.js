/* Brauzerdə işləyən kiçik Linux terminalı (simulyasiya).
   Heç bir əmr real kompüterə toxunmur: bütün fayllar yaddaşdadır. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Shell = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const ELF = '\x7fELF\0\0';

  /* ---------- Fayl sistemi ---------- */

  class Machine {
    constructor(hostname) {
      this.hostname = hostname || 'lab';
      this.users = {
        root: { uid: 0, gid: 'root', groups: ['root'], home: '/root', shell: '/bin/bash' },
        'www-data': { uid: 33, gid: 'www-data', groups: ['www-data'], home: '/var/www', shell: '/usr/sbin/nologin' },
        student: { uid: 1000, gid: 'student', groups: ['student', 'devs'], home: '/home/student', shell: '/bin/bash' },
        ali: { uid: 1001, gid: 'ali', groups: ['ali'], home: '/home/ali', shell: '/bin/bash' }
      };
      this.gids = { root: 0, 'www-data': 33, student: 1000, ali: 1001, devs: 1002, audit: 1003, shadow: 42 };
      this.root = { type: 'd', mode: 0o755, owner: 'root', group: 'root', mtime: Date.now(), children: {} };
      this._base();
    }
    _base() {
      const d = (p, m, o, g) => this.dir(p, { mode: m || 0o755, owner: o || 'root', group: g || o || 'root' });
      ['/etc', '/etc/ssh', '/home', '/opt', '/srv', '/usr', '/usr/bin', '/var', '/var/log', '/var/www', '/dev', '/proc'].forEach(p => d(p));
      d('/root', 0o700);
      d('/tmp', 0o1777);
      d('/home/student', 0o750, 'student');
      d('/home/ali', 0o750, 'ali');
      const old = { days: 60 };
      Object.keys(COMMANDS).filter(n => !BUILTIN_ONLY.has(n)).forEach(n =>
        this.file('/usr/bin/' + n, ELF + n, Object.assign({ mode: 0o755, prog: n, size: 35000 }, old)));
      ['passwd', 'sudo', 'su', 'mount'].forEach(n =>
        this.file('/usr/bin/' + n, ELF + n, Object.assign({ mode: 0o4755, prog: n, size: 64152 }, old)));
      this.file('/usr/bin/bash', ELF + 'bash', Object.assign({ mode: 0o755, prog: 'bash', size: 1446024 }, old));
      this.file('/etc/passwd', () => Object.keys(this.users).map(u => {
        const x = this.users[u];
        return `${u}:x:${x.uid}:${this.gids[x.gid]}::${x.home}:${x.shell}`;
      }).join('\n') + '\n', old);
      this.file('/etc/shadow', () => Object.keys(this.users).map(u =>
        `${u}:${u === 'www-data' ? '*' : '$y$j9T$SIMULYASIYA$' + u}:20000:0:99999:7:::`).join('\n') + '\n',
        Object.assign({ mode: 0o640, group: 'shadow' }, old));
      this.file('/etc/group', () => Object.keys(this.gids).map(g =>
        `${g}:x:${this.gids[g]}:${Object.keys(this.users).filter(u => this.users[u].groups.includes(g) && this.users[u].gid !== g).join(',')}`
      ).join('\n') + '\n', old);
      this.file('/etc/hostname', this.hostname + '\n', old);
      this.file('/etc/ssh/sshd_config', '# SSH server konfiqurasiyasi\nPort 22\n\nPermitRootLogin no\nPasswordAuthentication no\n', old);
      this.file('/var/log/auth.log', 'Dec 30 03:11:02 lab sshd[812]: Failed password for root from 203.0.113.7 port 50122 ssh2\nDec 30 03:11:09 lab sshd[812]: Failed password for root from 203.0.113.7 port 50122 ssh2\nDec 30 08:40:31 lab sshd[901]: Accepted publickey for student from 198.51.100.4 port 40210 ssh2\n', { mode: 0o644 });
    }
    walk(path) {
      let n = this.root;
      for (const s of path.split('/').filter(Boolean)) {
        if (!n || n.type !== 'd') return null;
        n = n.children[s];
      }
      return n || null;
    }
    dir(path, o) {
      const { parent, name } = this._mk(path, o);
      if (!parent.children[name]) parent.children[name] = this._node('d', o, 0o755);
      else Object.assign(parent.children[name], this._node('d', o, 0o755), { children: parent.children[name].children });
      return this;
    }
    file(path, content, o) {
      const { parent, name } = this._mk(path, o);
      const n = this._node('f', o, 0o644);
      if (typeof content === 'function') Object.defineProperty(n, 'content', { get: content, set(v) { Object.defineProperty(n, 'content', { value: v, writable: true, configurable: true }); }, configurable: true });
      else n.content = content || '';
      if (o && o.prog) n.prog = o.prog;
      if (o && o.size) n.size = o.size;
      if (o && o.keyId) n.keyId = o.keyId;
      parent.children[name] = n;
      return this;
    }
    _mk(path, o) {
      const parts = path.split('/').filter(Boolean);
      const name = parts.pop();
      let n = this.root;
      for (const s of parts) {
        if (!n.children[s]) n.children[s] = this._node('d', { owner: o && o.owner, group: o && o.group }, 0o755);
        n = n.children[s];
      }
      return { parent: n, name };
    }
    _node(type, o, mode) {
      o = o || {};
      const n = {
        type, mode: o.mode === undefined ? mode : o.mode,
        owner: o.owner || 'root', group: o.group || o.owner || 'root',
        mtime: Date.now() - (o.days || 0) * DAY - (o.days ? 3600000 : 0)
      };
      if (type === 'd') n.children = {};
      return n;
    }
  }

  const size = n => n.type === 'd' ? 4096 : (n.size || utf8len(n.content));
  function utf8len(s) {
    let l = 0;
    for (const ch of s) { const c = ch.codePointAt(0); l += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
    return l;
  }
  const isBinary = n => n.type === 'f' && n.content.includes('\0');

  function modeStr(n) {
    const m = n.mode;
    const tri = (b, sp, l) => ((b & 4) ? 'r' : '-') + ((b & 2) ? 'w' : '-') +
      (sp ? ((b & 1) ? l : l.toUpperCase()) : ((b & 1) ? 'x' : '-'));
    return (n.type === 'd' ? 'd' : '-') + tri(m >> 6 & 7, m & 0o4000, 's') + tri(m >> 3 & 7, m & 0o2000, 's') + tri(m & 7, m & 0o1000, 't');
  }
  const oct = m => m.toString(8);
  const rwx = b => ((b & 4) ? 'r' : '-') + ((b & 2) ? 'w' : '-') + ((b & 1) ? 'x' : '-');

  /* Hansı üçlük tətbiq olunur və nə verir */
  function access(machine, user, n) {
    if (user === 'root') {
      const x = n.type === 'd' || (n.mode & 0o111) ? 1 : 0;
      return { cls: 'root', bits: 6 | x };
    }
    if (n.owner === user) return { cls: 'u', bits: n.mode >> 6 & 7 };
    const mask = n.mode >> 3 & 7;
    if (n.acl && user in n.acl.users) return { cls: 'acl', bits: n.acl.users[user] & mask };
    const groups = machine.users[user] ? machine.users[user].groups : [];
    if (n.acl) {
      let hit = false, bits = 0;
      if (groups.includes(n.group)) { hit = true; bits |= n.acl.gobj & mask; }
      for (const g in n.acl.groups) if (groups.includes(g)) { hit = true; bits |= n.acl.groups[g] & mask; }
      if (hit) return { cls: 'g', bits };
    } else if (groups.includes(n.group)) return { cls: 'g', bits: mask };
    return { cls: 'o', bits: n.mode & 7 };
  }

  /* ---------- Sətri təhlil etmək ---------- */

  class ShellError extends Error { constructor(msg, issue) { super(msg); this.issue = issue; } }
  class Pending { constructor(prompt, fn, hidden) { this.prompt = prompt; this.fn = fn; this.hidden = hidden; } }

  function tokenize(line) {
    const out = [];
    let i = 0, cur = null;
    const push = (t, q) => { if (!cur) cur = []; if (t !== '' || q) cur.push({ t, q }); };
    const flush = () => { if (cur) { out.push({ w: cur }); cur = null; } };
    while (i < line.length) {
      const c = line[i];
      if (c === ' ' || c === '\t') { flush(); i++; continue; }
      if (c === '#' && !cur) break;
      if (c === "'") {
        const j = line.indexOf("'", i + 1);
        if (j < 0) throw new ShellError("bash: unexpected EOF while looking for matching `''", { type: 'quote', q: "'" });
        push(line.slice(i + 1, j), "'"); i = j + 1; continue;
      }
      if (c === '"') {
        let s = ''; i++;
        while (i < line.length && line[i] !== '"') {
          if (line[i] === '\\' && '"\\$`'.includes(line[i + 1])) {
            if (s) push(s, '"');
            push(line[i + 1], "'"); s = ''; i += 2;
          } else s += line[i++];
        }
        if (i >= line.length) throw new ShellError('bash: unexpected EOF while looking for matching `"\'', { type: 'quote', q: '"' });
        push(s, '"'); i++; continue;
      }
      if (c === '\\') { push(line[i + 1] || '', "'"); i += 2; continue; }
      if (c === '`' || (c === '$' && line[i + 1] === '(')) throw new ShellError('', { type: 'unsupported', what: '$( )' });
      if (c === '<') throw new ShellError('', { type: 'unsupported', what: '<' });
      const rest = line.slice(i);
      let m;
      if (!cur && (m = /^(2>&1|2>>|2>|1>>|1>|&>)/.exec(rest))) { out.push({ op: m[0].replace(/^1/, '') }); i += m[0].length; continue; }
      if ((m = /^(&&|\|\||>>|>|\||;|&)/.exec(rest))) { flush(); out.push({ op: m[0] }); i += m[0].length; continue; }
      push(c, ''); i++;
    }
    flush();
    return out;
  }

  function parse(line) {
    const toks = tokenize(line);
    const list = [];
    let pipe = [], cmd = { words: [], redir: [] };
    const syn = t => new ShellError(`bash: syntax error near unexpected token \`${t}'`, { type: 'syntax', tok: t });
    const endCmd = t => {
      if (!cmd.words.length && !cmd.redir.length) throw syn(t || 'newline');
      pipe.push(cmd); cmd = { words: [], redir: [] };
    };
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.w) { cmd.words.push(t.w); continue; }
      if (t.op === '2>&1') { cmd.redir.push({ op: t.op }); continue; }
      if (/>/.test(t.op)) {
        const n = toks[++i];
        if (!n || !n.w) throw syn(n ? n.op : 'newline');
        cmd.redir.push({ op: t.op, w: n.w }); continue;
      }
      if (t.op === '&') throw new ShellError('', { type: 'unsupported', what: '&' });
      endCmd(t.op);
      if (t.op === '|') { if (i === toks.length - 1) throw new ShellError('', { type: 'dangling', tok: '|' }); continue; }
      list.push({ pipe, op: t.op }); pipe = [];
      if (t.op !== ';' && i === toks.length - 1) throw new ShellError('', { type: 'dangling', tok: t.op });
    }
    if (cmd.words.length || cmd.redir.length) endCmd();
    if (pipe.length) list.push({ pipe, op: '' });
    return list;
  }

  const globRe = s => new RegExp('^' + s.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\[!/g, '[^') + '$');

  /* ---------- Shell ---------- */

  class Shell {
    constructor(opts) {
      opts = opts || {};
      this.machine = opts.machine || new Machine(opts.hostname);
      this.user = opts.user || 'student';
      this.home = this.machine.users[this.user].home;
      this.cwd = opts.cwd || this.home;
      this.umask = 0o022;
      this.env = { HOME: this.home, USER: this.user, SHELL: '/bin/bash', PATH: '/usr/bin:/bin' };
      this.net = opts.net || { vpn: false, hosts: {} };
      this.known = opts.known || new Set();
      this.args = [];
      this.history = [];
      this.trace = [];
      this.issues = [];
      this.pending = null;
      this.remote = null;
      this.depth = opts.depth || 0;
      this.last = 0;
    }

    get active() { return this.remote ? this.remote.active : this; }
    prompt() {
      const a = this.active;
      if (this.pending) return this.pending.prompt;
      const cwd = a.cwd === a.home ? '~' : a.cwd.startsWith(a.home + '/') ? '~' + a.cwd.slice(a.home.length) : a.cwd;
      return `${a.user}@${a.machine.hostname}:${cwd}${a.user === 'root' ? '#' : '$'} `;
    }

    /* Terminaldan gələn bir sətir */
    run(line) {
      if (this.remote && !this.pending) {
        const r = this.remote.run(line);
        this.pending = this.remote.pending;
        if (r.exit) { this.remote = null; r.exit = false; const t = 'logout\nConnection to server closed.\n'; r.log.push({ s: 'out', t }); r.out += t; }
        return r;
      }
      this.trace = []; this.issues = [];
      let res;
      try {
        if (this.pending) {
          const p = this.pending; this.pending = null;
          res = p.fn(line) || { log: [], code: 0 };
        } else {
          if (line.trim()) this.history.push(line);
          res = this.exec(line, true);
        }
      } catch (e) {
        if (e instanceof Pending) { this.pending = e; res = { log: e.log || [], code: 0 }; }
        else if (e instanceof ShellError) { this.issues.push(e.issue); res = { log: e.message ? [{ s: 'err', t: e.message + '\n' }] : [], code: 2 }; }
        else throw e;
      }
      const cat = k => res.log.filter(x => x.s === k).map(x => x.t).join('');
      return Object.assign(res, { out: cat('out'), err: cat('err'), issues: this.issues, trace: this.trace, pending: !!this.pending });
    }

    exec(line, tty) {
      const log = [];
      let code = 0, extra = {};
      let skip = false;
      for (const item of parse(line)) {
        if (!skip) {
          let r;
          try { r = this.pipeline(item.pipe, tty); }
          catch (e) { if (e instanceof Pending) e.log = log.concat(e.log || []); throw e; }
          log.push(...r.log); code = this.last = r.code;
          Object.assign(extra, r.extra);
          if (r.extra.exit) break;
        }
        skip = item.op === '&&' ? code !== 0 : item.op === '||' ? code === 0 : false;
      }
      return Object.assign({ log, code }, extra);
    }

    pipeline(cmds, tty) {
      const log = [], extra = {};
      let stdin = null, code = 0;
      cmds.forEach((c, i) => {
        const last = i === cmds.length - 1;
        const words = this.expand(c.words);
        let outF = null, errF = null, merge = false, bad = null;
        for (const r of c.redir) {
          if (r.op === '2>&1') { merge = true; continue; }
          const p = this.expand([r.w])[0];
          const f = { path: p, append: r.op.endsWith('>>') };
          const e = p === '/dev/null' ? null : this.openWrite(p, f.append);
          if (e) { bad = `bash: ${p}: ${e}\n`; break; }
          if (r.op[0] === '2') errF = f; else { outF = f; if (r.op === '&>') errF = Object.assign({}, f, { append: true }); }
        }
        let r;
        if (bad) r = { out: '', err: bad, code: 1 };
        else if (!words.length) r = { out: '', err: '', code: 0 };
        else {
          this.tty = tty && last && !outF;
          r = this.command(words, stdin);
        }
        ['exit', 'edit', 'clear'].forEach(k => { if (r[k]) extra[k] = r[k]; });
        code = r.code || 0;
        const entries = r.log || [{ s: 'err', t: r.err || '' }, { s: 'out', t: r.out || '' }];
        let next = '';
        for (const e of entries) {
          if (!e.t) continue;
          const isErr = e.s === 'err' && !merge;
          const f = isErr ? errF : outF;
          if (f) this.append(f.path, e.t);
          else if (isErr) log.push(e);
          else if (last) log.push({ s: 'out', t: e.t });
          else next += e.t;
        }
        stdin = next;
      });
      return { log, code, extra };
    }

    openWrite(p, append) {
      const abs = this.abs(p);
      const r = this.lookup(abs);
      if (r.node) {
        if (r.node.type === 'd') { this.issue('isdir', { path: p, cmd: '>' }); return 'Is a directory'; }
        if (!this.can(r.node, 2)) { this.eacces(p, r.node, 2, '>'); return 'Permission denied'; }
        if (!append) { r.node.content = ''; delete r.node.size; delete r.node.prog; r.node.mtime = Date.now(); }
        return null;
      }
      if (r.err === 'ENOENT') {
        const e = this.create(abs, 'f', 0o666, '');
        if (e) { this.report(e, p, '>'); return MSG[e.err]; }
        return null;
      }
      this.report(r, p, '>');
      return MSG[r.err];
    }
    append(p, t) {
      if (p === '/dev/null') return;
      const n = this.lookup(this.abs(p)).node;
      if (n) { n.content += t; n.mtime = Date.now(); }
    }

    expand(words) {
      const out = [];
      for (const w of words) {
        let s = '', pat = '', hasGlob = false, quoted = false;
        const fields = [];
        const parts = [];
        w.forEach(p => { // bitişik dırnaqsız simvolları birləşdir
          const l = parts[parts.length - 1];
          if (l && l.q === '' && p.q === '') l.t += p.t; else parts.push({ t: p.t, q: p.q });
        });
        parts.forEach((p, i) => {
          let t = p.t;
          if (p.q) quoted = true;
          if (p.q === '' && i === 0 && /^~(\/|$)/.test(t)) t = this.env.HOME + t.slice(1);
          if (p.q !== "'") {
            const ex = t.replace(/\$(\{(\w+)\}|(\w+)|([#?@*]))/g, (m, a, b, c, d) => this.variable(b || c || d));
            if (p.q === '' && ex !== t && /\s/.test(ex)) {
              const f = ex.split(/\s+/);
              s += f[0]; pat += f[0];
              for (let k = 1; k < f.length; k++) { fields.push([s, pat, hasGlob]); s = pat = f[k]; }
              return;
            }
            t = ex;
          }
          s += t;
          if (p.q === '') { if (/[*?[]/.test(t)) hasGlob = true; pat += t; }
          else pat += t.replace(/[*?[\]]/g, '\u0001');
        });
        if (s !== '' || quoted) fields.push([s, pat, hasGlob]);
        for (const [str, pt, g] of fields) {
          const hits = g ? this.glob(pt) : [];
          if (hits.length) out.push(...hits); else out.push(str);
        }
      }
      return out;
    }
    variable(k) {
      if (/^\d+$/.test(k)) return k === '0' ? 'bash' : (this.args[k - 1] || '');
      if (k === '#') return String(this.args.length);
      if (k === '?') return String(this.last);
      if (k === '@' || k === '*') return this.args.join(' ');
      if (k === 'PWD') return this.cwd;
      return this.env[k] || '';
    }
    glob(pat) {
      const absl = pat.startsWith('/');
      let cur = [absl ? '/' : ''];
      for (const seg of pat.split('/').filter(Boolean)) {
        const next = [];
        for (const base of cur) {
          const join = n => base === '' ? n : base.endsWith('/') ? base + n : base + '/' + n;
          if (!/[*?[]/.test(seg)) { if (this.lookup(this.abs(join(seg))).node) next.push(join(seg)); continue; }
          const d = this.lookup(this.abs(base || '.')).node;
          if (!d || d.type !== 'd' || !this.can(d, 4)) continue;
          const re = globRe(seg);
          Object.keys(d.children).sort().forEach(n => { if (re.test(n) && (n[0] !== '.' || seg[0] === '.')) next.push(join(n)); });
        }
        cur = next;
      }
      return cur;
    }

    /* --- yollar və icazələr --- */
    abs(p) {
      const parts = (p.startsWith('/') ? p : this.cwd + '/' + p).split('/');
      const o = [];
      for (const s of parts) { if (!s || s === '.') continue; if (s === '..') o.pop(); else o.push(s); }
      if (o[0] === 'bin') o.splice(0, 1, 'usr', 'bin');
      return '/' + o.join('/');
    }
    lookup(abs) {
      let n = this.machine.root, parent = null;
      const parts = abs.split('/').filter(Boolean);
      let at = '';
      for (let i = 0; i < parts.length; i++) {
        if (n.type !== 'd') return { err: 'ENOTDIR', at };
        if (!this.can(n, 1)) return { err: 'EACCES', at: at || '/', block: n, want: 1 };
        parent = n;
        const c = n.children[parts[i]];
        at += '/' + parts[i];
        if (!c) return { err: 'ENOENT', at, parent: i === parts.length - 1 ? parent : null, name: parts[i] };
        n = c;
      }
      return { node: n, parent, name: parts[parts.length - 1] || '/' };
    }
    can(n, want) { return (access(this.machine, this.user, n).bits & want) === want; }
    create(abs, type, mode, content) {
      const r = this.lookup(abs);
      if (r.node) return { err: 'EEXIST' };
      if (r.err !== 'ENOENT') return r;
      if (!r.parent) return r;
      if (!this.can(r.parent, 3)) return { err: 'EACCES', at: abs.replace(/\/[^/]+$/, '') || '/', block: r.parent, want: 3 };
      const n = { type, mode: mode & ~this.umask, owner: this.user, group: this.machine.users[this.user].gid, mtime: Date.now() };
      if (r.parent.mode & 0o2000) { n.group = r.parent.group; if (type === 'd') n.mode |= 0o2000; }
      if (type === 'd') n.children = {}; else n.content = content || '';
      r.parent.children[r.name] = n; r.parent.mtime = Date.now();
      return null;
    }
    removable(r) {
      if (!this.can(r.parent, 3)) return 'EACCES';
      if ((r.parent.mode & 0o1000) && this.user !== 'root' && this.user !== r.node.owner && this.user !== r.parent.owner) return 'EPERM';
      return null;
    }
    issue(type, o) { this.issues.push(Object.assign({ type, user: this.user }, o)); }
    eacces(path, node, want, cmd, at) {
      const a = access(this.machine, this.user, node);
      this.issue('eacces', { path, cmd, want, at: at || path, isDir: node.type === 'd', mode: modeStr(node), octal: oct(node.mode), owner: node.owner, group: node.group, cls: a.cls, bits: a.bits });
    }
    report(r, path, cmd) {
      if (r.err === 'EACCES' && r.block) this.eacces(path, r.block, r.want, cmd, r.at);
      else if (r.err === 'ENOENT') this.issue('enoent', { path, cmd, at: r.at, near: this.near(path) });
      else if (r.err === 'ENOTDIR') this.issue('notdir', { path, cmd });
      else if (r.err === 'EEXIST') this.issue('exists', { path, cmd });
    }
    near(p) {
      const abs = this.abs(p);
      const name = abs.split('/').pop();
      const dir = this.lookup(abs.replace(/\/[^/]*$/, '') || '/').node;
      if (!dir || dir.type !== 'd' || !this.can(dir, 4)) return null;
      let best = null, bd = 3;
      Object.keys(dir.children).forEach(n => { const d = lev(n.toLowerCase(), name.toLowerCase()); if (d < bd) { bd = d; best = n; } });
      return best;
    }
    /* fayl aç: xəta mətni qaytarır və ya düyünü */
    open(p, want, cmd) {
      const r = this.lookup(this.abs(p));
      if (!r.node) { this.report(r, p, cmd); return { err: MSG[r.err] }; }
      if (want && !this.can(r.node, want)) { this.eacces(p, r.node, want, cmd); return { err: MSG.EACCES }; }
      return r;
    }

    /* --- əmri icra et --- */
    command(words, stdin) {
      let [name, ...args] = words;
      let m;
      if ((m = /^([A-Za-z_]\w*)=(.*)$/.exec(name)) && !args.length) { this.env[m[1]] = m[2]; return ok(''); }
      const t = { name, args, user: this.user, code: 0 };
      this.trace.push(t);
      let r;
      if (name.includes('/')) r = this.runPath(name, args, stdin);
      else if (Object.prototype.hasOwnProperty.call(COMMANDS, name)) r = COMMANDS[name](this, args, stdin);
      else if (OTHER.has(name)) { this.issue('unavailable', { name }); r = fail(`${name}: bu məşq terminalında yoxdur\n`, 127); }
      else {
        const near = nearest(name, r => !!this.lookup(this.abs(r)).node);
        this.issue('notfound', { name, near, here: !!this.lookup(this.abs(name)).node });
        r = fail(`${name}: command not found\n`, 127);
      }
      t.code = r.code || 0;
      return r;
    }
    runPath(p, args, stdin) {
      const r = this.lookup(this.abs(p));
      if (!r.node) { this.report(r, p, 'run'); return fail(`bash: ${p}: ${MSG[r.err]}\n`, r.err === 'EACCES' ? 126 : 127); }
      if (r.node.type === 'd') { this.issue('isdir', { path: p, cmd: 'run' }); return fail(`bash: ${p}: Is a directory\n`, 126); }
      if (!this.can(r.node, 1)) { this.issue('noexec', { path: p, mode: modeStr(r.node) }); return fail(`bash: ${p}: Permission denied\n`, 126); }
      if (r.node.prog) {
        const fn = COMMANDS[r.node.prog];
        const real = this.user;
        if (r.node.mode & 0o4000) this.user = r.node.owner; // SUID
        try { return fn ? fn(this, args, stdin) : fail(`${p}: bu məşq terminalında yoxdur\n`, 1); }
        finally { this.user = real; }
      }
      return this.script(r.node, p, args);
    }
    script(node, p, args) {
      if (!this.can(node, 4)) { this.eacces(p, node, 4, 'run'); return fail(`bash: ${p}: Permission denied\n`, 126); }
      const lines = node.content.split('\n');
      if (/^#!.*\r$/.test(lines[0])) { this.issue('crlf', { path: p }); return fail(`bash: ${p}: /bin/bash^M: bad interpreter: No such file or directory\n`, 126); }
      if (this.depth > 5) return fail('bash: çox dərin çağırış\n', 1);
      const m = /^#!\s*(\S+)/.exec(lines[0]);
      if (m && !/^(\/usr)?\/bin\/(env|ba?sh)$/.test(m[1])) { this.issue('shebang', { path: p, bang: lines[0] }); return fail(`bash: ${p}: ${m[1]}: bad interpreter: No such file or directory\n`, 126); }
      const sub = Object.assign(Object.create(Shell.prototype), this, { args, depth: this.depth + 1, env: Object.assign({}, this.env) });
      const log = []; let code = 0;
      for (const l of lines) {
        if (!l.trim() || l.trim()[0] === '#') continue;
        const r = sub.exec(l, false);
        log.push(...r.log); code = r.code;
        if (r.exit) break;
      }
      return { log, code };
    }
  }

  const MSG = { ENOENT: 'No such file or directory', EACCES: 'Permission denied', ENOTDIR: 'Not a directory', EEXIST: 'File exists', EPERM: 'Operation not permitted' };
  const ok = out => ({ out, err: '', code: 0 });
  const fail = (err, code) => ({ out: '', err, code: code || 1 });

  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function nearest(name, inCwd) {
    const l = name.toLowerCase(), all = Object.keys(COMMANDS);
    if (COMMANDS[l]) return l;
    let best = null, bd = l.length <= 3 ? 2 : 3;
    all.forEach(c => { const x = lev(l, c); if (x < bd) { bd = x; best = c; } });
    if (best && bd < 2) return best;
    // əmrlə söz bitişik yazılıb: cd.., ls-l, mkdirlarry
    const glued = all.filter(c => c.length > 1 && l.startsWith(c)).sort((x, y) => y.length - x.length)
      .filter(c => { const r = name.slice(c.length); return /^[-./~]/.test(r) || (r.length > 1 && (c.length > 3 || inCwd(r))); })[0];
    return glued ? glued + ' ' + name.slice(glued.length) : best;
  }

  /* -abc kimi seçimləri ayır. spec: 'ab' bayraqlar, 'n:' dəyərli */
  function opts(sh, cmd, args, spec, long) {
    const o = { _: [] };
    const val = {};
    spec.replace(/(\w)(:?)/g, (m, c, v) => { val[c] = !!v; });
    let only = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (only || a === '-' || a[0] !== '-') { o._.push(a); continue; }
      if (a === '--') { only = true; continue; }
      if (a.startsWith('--')) {
        const [k, v] = a.slice(2).split('=');
        if (long && k in long) { const t = long[k]; if (t) o[t] = v === undefined ? true : v; continue; }
        sh.issue('badopt', { cmd, opt: a });
        return { bad: fail(`${cmd}: unrecognized option '${a}'\n`, 2) };
      }
      for (let j = 1; j < a.length; j++) {
        const c = a[j];
        if (!(c in val)) {
          sh.issue('badopt', { cmd, opt: '-' + c, whole: a });
          return { bad: fail(`${cmd}: invalid option -- '${c}'\n`, 2) };
        }
        if (val[c]) {
          let v = a.slice(j + 1);
          if (!v) v = args[++i];
          if (v === undefined) { sh.issue('optval', { cmd, opt: '-' + c }); return { bad: fail(`${cmd}: option requires an argument -- '${c}'\n`, 2) }; }
          o[c] = v; break;
        }
        o[c] = true;
      }
    }
    return o;
  }
  const missing = (sh, cmd, what) => { sh.issue('missing', { cmd }); return fail(`${cmd}: missing ${what || 'operand'}\n`); };
  const noInput = (sh, cmd) => { sh.issue('noinput', { cmd }); return { out: '', err: '', code: 1 }; };

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p2 = n => String(n).padStart(2, '0');
  const fdate = t => { const d = new Date(t); return `${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };

  /* chmod: rəqəm və ya hərf → yeni mode, səhvdirsə null */
  function applyMode(spec, n, umask) {
    if (/^[0-7]{1,5}$/.test(spec)) {
      let m = parseInt(spec, 8);
      if (m > 0o7777) return null;
      if (n.type === 'd' && spec.length < 5) m |= n.mode & 0o6000;
      return m;
    }
    let mode = n.mode;
    for (const part of spec.split(',')) {
      const mm = /^([ugoa]*)((?:[-+=](?:[rwxXst]*|[ugo]))+)$/.exec(part);
      if (!mm) return null;
      const who = mm[1] || 'a', um = mm[1] ? 0 : umask;
      const re = /([-+=])([rwxXstugo]*)/g; let a;
      while ((a = re.exec(mm[2]))) {
        const [, op, perms] = a;
        let bits = 0;
        const base = mode;
        const has = c => perms.includes(c);
        if (/^[ugo]$/.test(perms)) bits = base >> ({ u: 6, g: 3, o: 0 })[perms] & 7;
        else bits = (has('r') ? 4 : 0) | (has('w') ? 2 : 0) | (has('x') || (has('X') && (n.type === 'd' || base & 0o111)) ? 1 : 0);
        let mask = 0, set = 0;
        const all = who.includes('a');
        [['u', 6, 0o4000], ['g', 3, 0o2000], ['o', 0, 0]].forEach(([c, sft, sp]) => {
          if (!all && !who.includes(c)) return;
          mask |= 7 << sft; set |= bits << sft;
          if (has('s') && sp) set |= sp;
          if (op === '=' && sp && n.type !== 'd') mask |= sp;
        });
        set &= ~um;
        if (has('t') && (all || who.includes('o') || !mm[1])) set |= 0o1000;
        if (op === '+') mode |= set;
        else if (op === '-') mode &= ~set;
        else mode = (mode & ~mask) | set;
      }
    }
    return mode;
  }

  /* grep regex → JS regex */
  function toRegex(p, ext, flags) {
    let o = '', i = 0;
    while (i < p.length) {
      const c = p[i];
      if (c === '[') {
        let j = i + 1;
        if (p[j] === '^') j++;
        if (p[j] === ']') j++;
        while (j < p.length && p[j] !== ']') { if (p[j] === '[' && p[j + 1] === ':') j = p.indexOf(':]', j) + 1; j++; if (j <= 0) break; }
        if (j >= p.length || j <= 0) throw new Error('Unmatched [, [^, [:, [., or [=');
        let b = p.slice(i + 1, j);
        const neg = b[0] === '^'; if (neg) b = b.slice(1);
        b = b.replace(/\\/g, '\\\\').replace(/\[:(\w+):\]/g, (m, k) => ({ digit: '0-9', alpha: 'a-zA-Z', alnum: 'a-zA-Z0-9', space: '\\s', upper: 'A-Z', lower: 'a-z', punct: '!-\\/:-@\\[-`{-~' })[k] || '')
          .replace(/^\]/, '\\]').replace(/\[/g, '\\[');
        o += '[' + (neg ? '^' : '') + b + ']'; i = j + 1; continue;
      }
      if (c === '\\') {
        const n = p[i + 1];
        if (n === undefined) throw new Error('Trailing backslash');
        if (!ext && '+?|(){}'.includes(n)) o += n;
        else if (/[wWsSbB1-9]/.test(n)) o += '\\' + n;
        else if (n === '<' || n === '>') o += '\\b';
        else o += n.replace(/[.*+?^${}()|[\]\\/]/, '\\$&');
        i += 2; continue;
      }
      if (!ext && '+?|(){}'.includes(c)) { o += '\\' + c; i++; continue; }
      if (ext && c === '{' && !/^\{\d*,?\d*\}/.test(p.slice(i))) { o += '\\{'; i++; continue; }
      if (c === '*' && (o === '' || (!ext && o === '^'))) { o += '\\*'; i++; continue; }
      if (c === '$' && !ext && i < p.length - 1) { o += '\\$'; i++; continue; }
      o += c === '/' ? '\\/' : c; i++;
    }
    try { return new RegExp(o, flags); }
    catch (e) { throw new Error(/paren/i.test(e.message) || /group/i.test(e.message) ? 'Unmatched ( or \\(' : 'Invalid regular expression'); }
  }

  function lsLine(n, name, w) {
    const links = n.type === 'd' ? 2 + Object.values(n.children).filter(c => c.type === 'd').length : 1;
    return `${modeStr(n)}${n.acl ? '+' : ''} ${String(links).padStart(w.l)} ${n.owner.padEnd(w.o)} ${n.group.padEnd(w.g)} ${String(size(n)).padStart(w.s)} ${fdate(n.mtime)} ${name}`;
  }
  function lsLong(items) {
    const w = { l: 1, o: 1, g: 1, s: 1 };
    items.forEach(([, n]) => { w.o = Math.max(w.o, n.owner.length); w.g = Math.max(w.g, n.group.length); w.s = Math.max(w.s, String(size(n)).length); });
    return items.map(([name, n]) => lsLine(n, name, w) + '\n').join('');
  }

  const BUILTIN_ONLY = new Set(['cd', 'help', 'history', 'exit', 'logout', 'export', 'umask', 'bash', 'clear', 'man', 'sudo', 'passwd', 'sh']);
  const OTHER = new Set(['vi', 'vim', 'emacs', 'python', 'python3', 'apt', 'apt-get', 'less', 'more', 'curl', 'wget', 'git', 'ps', 'top', 'kill', 'su', 'mount', 'xargs', 'awk', 'sed', 'tr', 'tee', 'tar', 'systemctl', 'service', 'adduser', 'useradd', 'usermod', 'userdel', 'locate', 'df', 'du', 'diff', 'ln', 'file', 'printf', 'read', 'if', 'for', 'while', 'test', '[', 'source', 'alias', 'ftp', 'telnet', 'nmap', 'ssh-copy-id', 'ssh-add', 'tree', 'watch', 'env', 'whereis']);

  /* ---------- find ---------- */
  function find(sh, args) {
    let i = 0;
    const paths = [];
    while (i < args.length && !/^(-|!|\(|\))/.test(args[i])) paths.push(args[i++]);
    if (!paths.length) paths.push('.');
    let max = Infinity, min = 0, action = false, bad = null;
    const batches = [];
    const need = o => { if (i >= args.length) { sh.issue('optval', { cmd: 'find', opt: o }); throw fail(`find: missing argument to \`${o}'\n`); } return args[i++]; };
    const num = (v, o, re) => {
      const m = re.exec(v);
      if (!m) { sh.issue('findnum', { opt: o, val: v }); throw fail(`find: Invalid argument \`${v}' to ${o}\n`); }
      return m;
    };
    const cmp = (s, x, n) => s === '+' ? x > n : s === '-' ? x < n : x === n;
    const or = () => { let a = and(); while (args[i] === '-o' || args[i] === '-or') { i++; const l = a, r = and(); a = f => l(f) || r(f); } return a; };
    const and = () => { let a = not(); while (i < args.length && !['-o', '-or', ')'].includes(args[i])) { if (args[i] === '-a' || args[i] === '-and') i++; const l = a, r = not(); a = f => l(f) && r(f); } return a; };
    const not = () => { if (args[i] === '!' || args[i] === '-not') { i++; const a = not(); return f => !a(f); } return prim(); };
    const prim = () => {
      const t = args[i++];
      switch (t) {
        case '(': { const e = or(); if (args[i++] !== ')') { sh.issue('syntax', { tok: '(' }); throw fail("find: invalid expression; I was expecting to find a ')' somewhere but did not see one.\n"); } return e; }
        case '-type': {
          const v = need(t);
          if (!/^[fdlbcps]$/.test(v)) { sh.issue('findtype', { val: v }); throw fail(`find: Unknown argument to -type: ${v[0]}\n`); }
          return f => f.n.type === v;
        }
        case '-name': case '-iname': { const v = need(t); const re = new RegExp(globRe(v).source, t === '-iname' ? 'i' : ''); return f => re.test(f.base); }
        case '-path': { const re = globRe(need(t)); return f => re.test(f.p); }
        case '-user': case '-group': {
          const v = need(t); const k = t === '-user' ? 'owner' : 'group';
          if (!((t === '-user' ? sh.machine.users : sh.machine.gids)[v])&& v !== 'root') { sh.issue('nouser', { name: v }); throw fail(`find: '${v}' is not the name of ${t === '-user' ? 'a known user' : 'an existing group'}\n`); }
          return f => f.n[k] === v;
        }
        case '-nouser': return f => !sh.machine.users[f.n.owner];
        case '-empty': return f => f.n.type === 'd' ? !Object.keys(f.n.children).length : size(f.n) === 0;
        case '-size': {
          const v = need(t); const m = num(v, t, /^([+-]?)(\d+)([bcwkMG]?)$/);
          const u = { b: 512, '': 512, c: 1, w: 2, k: 1024, M: 1048576, G: 1073741824 }[m[3]];
          return f => cmp(m[1], Math.ceil(size(f.n) / u), +m[2]);
        }
        case '-mtime': { const m = num(need(t), t, /^([+-]?)(\d+)$/); return f => cmp(m[1], Math.floor((Date.now() - f.n.mtime) / DAY), +m[2]); }
        case '-mmin': { const m = num(need(t), t, /^([+-]?)(\d+)$/); return f => cmp(m[1], Math.ceil((Date.now() - f.n.mtime) / 60000), +m[2]); }
        case '-perm': {
          const v = need(t); const s = v[0] === '-' || v[0] === '/' ? v[0] : '';
          const md = applyMode(v.slice(s.length), { type: 'f', mode: 0 }, 0);
          if (md === null) { sh.issue('findperm', { val: v }); throw fail(`find: invalid mode '${v}'\n`); }
          return f => s === '-' ? (f.n.mode & md) === md : s === '/' ? !md || (f.n.mode & md) !== 0 : f.n.mode === md;
        }
        case '-maxdepth': max = +num(need(t), t, /^(\d+)$/)[1]; return () => true;
        case '-mindepth': min = +num(need(t), t, /^(\d+)$/)[1]; return () => true;
        case '-print': action = true; return f => { out(f.p + '\n'); return true; };
        case '-ls': action = true; return f => { out('  ' + lsLine(f.n, f.p, { l: 3, o: 8, g: 8, s: 8 }) + '\n'); return true; };
        case '-delete': action = true; return f => { const r = COMMANDS[f.n.type === 'd' ? 'rmdir' : 'rm'](sh, [f.p]); if (r.err) { log.push({ s: 'err', t: r.err }); code = 1; } return !r.code; };
        case '-exec': {
          action = true;
          const c = [];
          while (i < args.length && args[i] !== ';' && !(args[i] === '+' && c[c.length - 1] === '{}')) c.push(args[i++]);
          if (i >= args.length || !c.length) { sh.issue('execend', {}); throw fail("find: missing argument to `-exec'\n"); }
          const run = list => {
            const r = sh.command(list, '');
            log.push(...(r.log || [{ s: 'err', t: r.err || '' }, { s: 'out', t: r.out || '' }]));
            return r.code === 0;
          };
          if (args[i++] === '+') { const b = { c: c.slice(0, -1), files: [], run }; batches.push(b); return f => { b.files.push(f.p); return true; }; }
          return f => run(c.map(x => x.split('{}').join(f.p)));
        }
        default:
          sh.issue('findpred', { val: t });
          throw fail(/^-/.test(t) ? `find: unknown predicate \`${t}'\n` : `find: paths must precede expression: \`${t}'\n`);
      }
    };
    const log = []; let code = 0;
    const out = t => log.push({ s: 'out', t });
    let expr = () => true;
    try { if (i < args.length) expr = or(); if (i < args.length) { sh.issue('findpred', { val: args[i] }); throw fail(`find: paths must precede expression: \`${args[i]}'\n`); } }
    catch (e) { if (e && e.err) return e; throw e; }
    const visit = (p, n, d) => {
      const f = { p, n, base: p.split('/').filter(Boolean).pop() || p };
      if (d >= min && expr(f) && !action) out(p + '\n');
      if (n.type === 'd' && d < max) {
        if (!sh.can(n, 4)) { log.push({ s: 'err', t: `find: '${p}': Permission denied\n` }); code = 1; sh.issue('findnoise', { path: p }); return; }
        Object.keys(n.children).sort().forEach(k => { if (n.children[k]) visit((p.endsWith('/') ? p : p + '/') + k, n.children[k], d + 1); });
      }
    };
    for (const p of paths) {
      const r = sh.lookup(sh.abs(p));
      if (!r.node) { sh.report(r, p, 'find'); log.push({ s: 'err', t: `find: '${p}': ${MSG[r.err]}\n` }); code = 1; continue; }
      visit(p, r.node, 0);
    }
    batches.forEach(b => { if (b.files.length && !b.run(b.c.concat(b.files))) code = 1; });
    return { log, code: bad || code };
  }

  /* ---------- grep ---------- */
  function grep(sh, args, stdin) {
    const o = opts(sh, 'grep', args, 'rRinlLvocEFIwqhHse:P', { color: '', recursive: 'r', 'ignore-case': 'i', include: '' });
    if (o.bad) return o.bad;
    const files = o._.slice();
    const pat = o.e !== undefined ? o.e : files.shift();
    if (pat === undefined) { sh.issue('missing', { cmd: 'grep' }); return fail('Usage: grep [OPTION]... PATTERNS [FILE]...\n', 2); }
    let re;
    try {
      let src = o.F ? pat.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') : toRegex(pat, !!(o.E || o.P), '').source;
      if (o.w) src = `\\b(?:${src})\\b`;
      re = new RegExp(src, o.i ? 'gi' : 'g');
    } catch (e) { sh.issue('regex', { pat, msg: e.message }); return fail(`grep: ${e.message}\n`, 2); }
    const rec = o.r || o.R;
    const log = []; let any = false, errs = false;
    const err = t => { errs = true; if (!o.s) log.push({ s: 'err', t }); };
    const list = [];
    const add = (p, n, top) => {
      if (n.type === 'd') {
        if (!rec) { sh.issue('grepdir', { path: p }); return err(`grep: ${p}: Is a directory\n`); }
        if (!sh.can(n, 4)) { sh.issue('findnoise', { path: p, cmd: 'grep' }); return err(`grep: ${p}: Permission denied\n`); }
        Object.keys(n.children).sort().forEach(k => add((p.endsWith('/') ? p : p + '/') + k, n.children[k]));
        return;
      }
      if (!sh.can(n, 4)) {
        if (top) sh.eacces(p, n, 4, 'grep'); else sh.issue('findnoise', { path: p, cmd: 'grep' });
        return err(`grep: ${p}: Permission denied\n`);
      }
      list.push([p, n]);
    };
    if (!files.length) {
      if (rec) Object.keys(sh.lookup(sh.cwd).node.children).sort().forEach(k => add(k, sh.lookup(sh.cwd).node.children[k]));
      else if (stdin === null || stdin === undefined) return noInput(sh, 'grep');
      else list.push(['(standard input)', { type: 'f', content: stdin }]);
    }
    files.forEach(p => { const r = sh.lookup(sh.abs(p)); if (!r.node) { sh.report(r, p, 'grep'); err(`grep: ${p}: ${MSG[r.err]}\n`); } else add(p, r.node, true); });
    const pre = o.h ? false : o.H || rec || files.length > 1;
    let out = '';
    for (const [p, n] of list) {
      if (o.I && isBinary(n)) continue;
      const lines = n.content.split('\n'); if (lines[lines.length - 1] === '') lines.pop();
      let c = 0;
      for (let k = 0; k < lines.length; k++) {
        re.lastIndex = 0;
        const hit = re.test(lines[k]);
        if (hit === !!o.v) continue;
        c++; any = true;
        if (o.q || o.l || o.L || o.c) continue;
        if (isBinary(n)) { out += `grep: ${p}: binary file matches\n`; break; }
        const pf = (pre ? p + ':' : '') + (o.n ? (k + 1) + ':' : '');
        if (o.o) { if (!o.v) { re.lastIndex = 0; (lines[k].match(re) || []).filter(Boolean).forEach(x => { out += pf + x + '\n'; }); } }
        else out += pf + lines[k] + '\n';
      }
      if (o.c && !o.q) out += (pre ? p + ':' : '') + c + '\n';
      else if (o.l && c) out += p + '\n';
      else if (o.L && !c) out += p + '\n';
    }
    if (o.q) out = '';
    log.push({ s: 'out', t: out });
    if (!any && !errs) sh.issue('nomatch', { pat, ci: !!o.i });
    return { log, code: errs ? 2 : any ? 0 : 1 };
  }

  /* ---------- SSH / SCP ---------- */
  function sshCheck(sh, spec, keyPath, port) {
    const m = /^(?:([^@]+)@)?(.+)$/.exec(spec);
    const user = m[1] || sh.user, host = m[2];
    const h = sh.net.hosts[host];
    if (!h) {
      if (/^\d+(\.\d+){3}$/.test(host)) { sh.issue('nohost', { host, hosts: Object.keys(sh.net.hosts) }); return { bad: fail(`ssh: connect to host ${host} port ${port || 22}: Connection timed out\n`, 255) }; }
      sh.issue('resolve', { host, hosts: Object.keys(sh.net.hosts) });
      return { bad: fail(`ssh: Could not resolve hostname ${host}: Name or service not known\n`, 255) };
    }
    if (!sh.net.vpn) { sh.issue('novpn', { host }); return { bad: fail(`ssh: connect to host ${host} port ${port || 22}: Connection timed out\n`, 255) }; }
    if (port && +port !== 22) { sh.issue('port', { port }); return { bad: fail(`ssh: connect to host ${host} port ${port}: Connection refused\n`, 255) }; }
    if (!sh.known.has(host)) {
      const line = sh.history[sh.history.length - 1];
      throw new Pending(`The authenticity of host '${host} (${host})' can't be established.\nED25519 key fingerprint is SHA256:q7Vh2mNsimulyasiya4TzK8.\nAre you sure you want to continue connecting (yes/no/[fingerprint])? `, a => {
        if (a.trim() === 'yes') {
          sh.known.add(host);
          const kh = sh.lookup(sh.abs('~/.ssh'.replace('~', sh.home)));
          if (kh.node && !kh.node.children.known_hosts) sh.create(sh.home + '/.ssh/known_hosts', 'f', 0o600, `${host} ssh-ed25519 AAAAC3NzaSimulyasiya\n`);
          const r = sh.exec(line, true);
          r.log.unshift({ s: 'err', t: `Warning: Permanently added '${host}' (ED25519) to the list of known hosts.\n` });
          return r;
        }
        sh.issue('hostkeyno', { said: a.trim() });
        return { log: [{ s: 'err', t: 'Host key verification failed.\n' }], code: 255 };
      });
    }
    let pre = '';
    const deny = t => ({ bad: fail(pre + `${user}@${host}: Permission denied (publickey).\n`, 255), t });
    const kp = keyPath || sh.home + '/.ssh/id_ed25519';
    const k = sh.lookup(sh.abs(kp)).node;
    if (!k) {
      if (keyPath) pre = `Warning: Identity file ${keyPath} not accessible: No such file or directory.\n`;
      sh.issue('nokey', { key: keyPath, near: keyPath ? sh.near(keyPath) : null }); return deny();
    }
    if (!sh.can(k, 4)) { sh.eacces(kp, k, 4, 'ssh'); return deny(); }
    if (k.mode & 0o077) {
      pre = '@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n' +
        `Permissions 0${oct(k.mode)} for '${kp}' are too open.\nThis private key will be ignored.\n`;
      sh.issue('keyperm', { key: kp, mode: oct(k.mode) }); return deny();
    }
    if (/\.pub$/.test(kp)) { sh.issue('pubkey', { key: kp }); return deny(); }
    if (!h.keys.includes(k.keyId)) { sh.issue('wrongkey', { key: kp }); return deny(); }
    if (user !== (h.user || 'student')) { sh.issue('wronguser', { said: user, want: h.user || 'student' }); return deny(); }
    const r = new Shell({ machine: h.machine, user, net: { vpn: false, hosts: {} }, depth: sh.depth + 1 });
    return { sh: r, host };
  }

  function putFile(sh, node, abs) {
    const r = sh.lookup(abs);
    let e;
    if (r.node) {
      if (!sh.can(r.node, 2)) return { err: 'EACCES', block: r.node, want: 2, at: abs };
      r.node.mtime = Date.now();
    } else if ((e = sh.create(abs, 'f', node.mode & 0o777, ''))) return e;
    const n = sh.lookup(abs).node;
    n.content = node.content;
    ['prog', 'size', 'keyId'].forEach(k => { if (node[k] !== undefined) n[k] = node[k]; else delete n[k]; });
    return null;
  }

  /* ---------- Əmrlər ---------- */
  const COMMANDS = {
    pwd: sh => ok(sh.cwd + '\n'),
    whoami: sh => ok(sh.user + '\n'),
    hostname: sh => ok(sh.machine.hostname + '\n'),
    date: () => ok(new Date().toString().slice(0, 24) + '\n'),
    uname: (sh, a) => ok(a.length ? `Linux ${sh.machine.hostname} 6.8.0-lab x86_64 GNU/Linux\n` : 'Linux\n'),
    true: () => ok(''), false: () => fail('', 1),
    clear: () => ({ out: '', err: '', code: 0, clear: true }),
    exit: sh => { if (sh.depth === 0) { sh.issue('exit', {}); return ok(''); } return { out: '', code: 0, exit: true }; },
    logout: (sh, a) => COMMANDS.exit(sh, a),
    history: sh => ok(sh.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}\n`).join('')),
    export: (sh, a) => { a.forEach(x => { const m = /^(\w+)=(.*)$/.exec(x); if (m) sh.env[m[1]] = m[2]; }); return ok(''); },
    which: (sh, a) => { const o = a.filter(x => COMMANDS[x] && !['cd'].includes(x)).map(x => '/usr/bin/' + x + '\n').join(''); return { out: o, err: '', code: o ? 0 : 1 }; },
    help: () => ok('Bu terminalda olan əmrlər:\n  ' + Object.keys(COMMANDS).sort().join('  ').replace(/(.{1,70})(\s\s|$)/g, '$1\n  ').trimEnd() + '\n'),
    man: (sh, a) => {
      if (!a.length) return fail('What manual page do you want?\n');
      const t = MAN[a[a.length - 1]];
      return t ? ok(t + '\n') : fail(`No manual entry for ${a[a.length - 1]}\n`, 16);
    },
    groups: (sh, a) => {
      const u = a[0] || sh.user, x = sh.machine.users[u];
      if (!x) { sh.issue('nouser', { name: u }); return fail(`groups: '${u}': no such user\n`); }
      return ok((a[0] ? u + ' : ' : '') + x.groups.join(' ') + '\n');
    },
    id: (sh, a) => {
      const o = opts(sh, 'id', a, 'unGg'); if (o.bad) return o.bad;
      const u = o._[0] || sh.user, x = sh.machine.users[u];
      if (!x) { sh.issue('nouser', { name: u }); return fail(`id: '${u}': no such user\n`); }
      if (o.u) return ok((o.n ? u : x.uid) + '\n');
      if (o.G) return ok(x.groups.map(g => o.n ? g : sh.machine.gids[g]).join(' ') + '\n');
      return ok(`uid=${x.uid}(${u}) gid=${sh.machine.gids[x.gid]}(${x.gid}) groups=${x.groups.map(g => `${sh.machine.gids[g]}(${g})`).join(',')}\n`);
    },
    umask: (sh, a) => { if (!a.length) return ok('0' + sh.umask.toString(8).padStart(3, '0') + '\n'); if (!/^[0-7]{1,4}$/.test(a[0])) return fail(`bash: umask: ${a[0]}: octal number out of range\n`); sh.umask = parseInt(a[0], 8) & 0o777; return ok(''); },

    cd: (sh, a) => {
      if (a.length > 1) { sh.issue('toomany', { cmd: 'cd' }); return fail('bash: cd: too many arguments\n'); }
      const t = a[0] === undefined ? sh.home : a[0] === '-' ? sh.env.OLDPWD || sh.cwd : a[0];
      const abs = sh.abs(t), r = sh.lookup(abs);
      if (!r.node) { sh.report(r, t, 'cd'); return fail(`bash: cd: ${t}: ${MSG[r.err]}\n`); }
      if (r.node.type !== 'd') { sh.issue('notdir', { path: t, cmd: 'cd' }); return fail(`bash: cd: ${t}: Not a directory\n`); }
      if (!sh.can(r.node, 1)) { sh.eacces(t, r.node, 1, 'cd'); return fail(`bash: cd: ${t}: Permission denied\n`); }
      sh.env.OLDPWD = sh.cwd; sh.cwd = abs;
      return ok(a[0] === '-' ? abs + '\n' : '');
    },
    ls: (sh, a) => {
      const o = opts(sh, 'ls', a, 'laAdh1RtrFisn', { all: 'a', color: '' }); if (o.bad) return o.bad;
      const log = []; let code = 0;
      const files = [], dirs = [];
      (o._.length ? o._ : ['.']).forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (!r.node) { sh.report(r, p, 'ls'); log.push({ s: 'err', t: `ls: cannot access '${p}': ${MSG[r.err]}\n` }); code = 2; return; }
        (r.node.type === 'd' && !o.d ? dirs : files).push([p, r.node]);
      });
      const show = (items, total) => {
        if (o.t) items.sort((x, y) => y[1].mtime - x[1].mtime);
        if (o.r) items.reverse();
        if (o.l) return (total ? `total ${items.reduce((s, [, n]) => s + Math.ceil(size(n) / 4096) * 4, 0)}\n` : '') + lsLong(items);
        if (!items.length) return '';
        return items.map(x => x[0]).join(sh.tty && !o['1'] ? '  ' : '\n') + '\n';
      };
      let out = files.length ? show(files) : '';
      const many = o._.length > 1 || o.R;
      const doDir = (p, n) => {
        if (!sh.can(n, 4)) { sh.eacces(p, n, 4, 'ls'); log.push({ s: 'err', t: `ls: cannot open directory '${p}': Permission denied\n` }); code = 2; return; }
        let items = Object.keys(n.children).sort().filter(k => o.a || o.A || k[0] !== '.').map(k => [k, n.children[k]]);
        if (o.a) items = [['.', n], ['..', sh.lookup(sh.abs(p + '/..')).node || n]].concat(items);
        out += (many ? (out ? '\n' : '') + p + ':\n' : '') + show(items, true);
        if (o.R) items.filter(x => x[1].type === 'd' && !/^\.\.?$/.test(x[0])).forEach(x => doDir((p.endsWith('/') ? p : p + '/') + x[0], x[1]));
      };
      dirs.forEach(([p, n]) => doDir(p, n));
      log.push({ s: 'out', t: out });
      return { log, code };
    },
    cat: (sh, a, stdin) => {
      const o = opts(sh, 'cat', a, 'nA'); if (o.bad) return o.bad;
      if (!o._.length && (stdin === null || stdin === undefined)) return noInput(sh, 'cat');
      const log = []; let code = 0, txt = '';
      if (!o._.length) txt = stdin;
      o._.forEach(p => {
        const r = sh.open(p, 4, 'cat');
        if (r.err) { log.push({ s: 'err', t: `cat: ${p}: ${r.err}\n` }); code = 1; return; }
        if (r.node.type === 'd') { sh.issue('isdir', { path: p, cmd: 'cat' }); log.push({ s: 'err', t: `cat: ${p}: Is a directory\n` }); code = 1; return; }
        if (isBinary(r.node)) sh.issue('binary', { path: p });
        txt += isBinary(r.node) ? r.node.content.replace(/[\0\x7f]/g, '\ufffd') + '\n' : r.node.content;
      });
      if (o.n) txt = txt.split('\n').map((l, i, all) => i === all.length - 1 && !l ? '' : String(i + 1).padStart(6) + '\t' + l).join('\n');
      if (o.A) txt = txt.replace(/\r/g, '^M').replace(/\n/g, '$\n');
      log.push({ s: 'out', t: txt });
      return { log, code };
    },
    echo: (sh, a) => {
      let nl = true, esc = false;
      while (a[0] === '-n' || a[0] === '-e') { if (a.shift() === '-n') nl = false; else esc = true; }
      let t = a.join(' ');
      if (esc) t = t.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\r/g, '\r');
      return ok(t + (nl ? '\n' : ''));
    },
    mkdir: (sh, a) => {
      const o = opts(sh, 'mkdir', a, 'pvm:', { parents: 'p' }); if (o.bad) return o.bad;
      if (!o._.length) return missing(sh, 'mkdir');
      let err = '';
      o._.forEach(p => {
        const abs = sh.abs(p);
        if (o.p) { let cur = ''; for (const s of abs.split('/').filter(Boolean)) { cur += '/' + s; const e = sh.create(cur, 'd', 0o777); if (e && e.err !== 'EEXIST') { sh.report(e, p, 'mkdir'); err += `mkdir: cannot create directory '${p}': ${MSG[e.err]}\n`; return; } } }
        else { const e = sh.create(abs, 'd', 0o777); if (e) { sh.report(e, p, 'mkdir'); err += `mkdir: cannot create directory '${p}': ${MSG[e.err]}\n`; return; } }
        if (o.m) { const n = sh.lookup(abs).node, md = applyMode(o.m, n, 0); if (md !== null) n.mode = md; }
      });
      return { out: '', err, code: err ? 1 : 0 };
    },
    touch: (sh, a) => {
      const o = opts(sh, 'touch', a, 'cam'); if (o.bad) return o.bad;
      if (!o._.length) return missing(sh, 'touch', 'file operand');
      let err = '';
      o._.forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (r.node) { if (r.node.owner === sh.user || sh.can(r.node, 2)) r.node.mtime = Date.now(); else { sh.eacces(p, r.node, 2, 'touch'); err += `touch: cannot touch '${p}': Permission denied\n`; } return; }
        const e = sh.create(sh.abs(p), 'f', 0o666, '');
        if (e) { sh.report(e, p, 'touch'); err += `touch: cannot touch '${p}': ${MSG[e.err]}\n`; }
      });
      return { out: '', err, code: err ? 1 : 0 };
    },
    rm: (sh, a) => {
      const o = opts(sh, 'rm', a, 'rRfiv', { recursive: 'r', force: 'f' }); if (o.bad) return o.bad;
      if (!o._.length) return o.f ? ok('') : missing(sh, 'rm');
      let err = '';
      o._.forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (!r.node) { if (r.err === 'ENOENT' && o.f) return; sh.report(r, p, 'rm'); err += `rm: cannot remove '${p}': ${MSG[r.err]}\n`; return; }
        if (!r.parent) { err += "rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe\n"; return; }
        if (r.node.type === 'd' && !o.r && !o.R) { sh.issue('isdir', { path: p, cmd: 'rm' }); err += `rm: cannot remove '${p}': Is a directory\n`; return; }
        const e = sh.removable(r);
        if (e) {
          if (e === 'EPERM') sh.issue('sticky', { path: p, owner: r.node.owner }); else sh.eacces(p, r.parent, 3, 'rm', sh.abs(p).replace(/\/[^/]+$/, '') || '/');
          err += `rm: cannot remove '${p}': ${MSG[e]}\n`; return;
        }
        delete r.parent.children[r.name];
      });
      return { out: '', err, code: err ? 1 : 0 };
    },
    rmdir: (sh, a) => {
      if (!a.length) return missing(sh, 'rmdir');
      let err = '';
      a.forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (!r.node) { sh.report(r, p, 'rmdir'); err += `rmdir: failed to remove '${p}': ${MSG[r.err]}\n`; }
        else if (r.node.type !== 'd') { sh.issue('notdir', { path: p, cmd: 'rmdir' }); err += `rmdir: failed to remove '${p}': Not a directory\n`; }
        else if (Object.keys(r.node.children).length) { sh.issue('notempty', { path: p }); err += `rmdir: failed to remove '${p}': Directory not empty\n`; }
        else if (sh.removable(r)) err += `rmdir: failed to remove '${p}': Permission denied\n`;
        else delete r.parent.children[r.name];
      });
      return { out: '', err, code: err ? 1 : 0 };
    },
    cp: (sh, a) => copyMove(sh, 'cp', a), mv: (sh, a) => copyMove(sh, 'mv', a),
    stat: (sh, a) => {
      const o = opts(sh, 'stat', a, 'c:', { format: 'c' }); if (o.bad) return o.bad;
      if (!o._.length) return missing(sh, 'stat');
      let out = '', err = '';
      o._.forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (!r.node) { sh.report(r, p, 'stat'); err += `stat: cannot statx '${p}': ${MSG[r.err]}\n`; return; }
        const n = r.node;
        const v = { a: oct(n.mode), A: modeStr(n), U: n.owner, G: n.group, n: p, s: size(n), F: n.type === 'd' ? 'directory' : 'regular file', u: (sh.machine.users[n.owner] || {}).uid, g: sh.machine.gids[n.group] };
        if (o.c) out += o.c.replace(/%([aAUGnsFug])/g, (m, k) => v[k]) + '\n';
        else out += `  File: ${p}\n  Size: ${v.s}\t${v.F}\nAccess: (${oct(n.mode).padStart(4, '0')}/${v.A})  Uid: (${String(v.u).padStart(5)}/${n.owner.padStart(8)})   Gid: (${String(v.g).padStart(5)}/${n.group.padStart(8)})\nModify: ${new Date(n.mtime).toISOString().slice(0, 19).replace('T', ' ')}\n`;
      });
      return { out, err, code: err ? 1 : 0 };
    },
    chmod: (sh, a) => {
      // -x, -w kimi mode-lar seçim deyil
      let rec = false; const rest = [];
      a.forEach(x => { if (x === '-R' || x === '--recursive') rec = true; else if (x === '-v' || x === '-c') return; else rest.push(x); });
      if (!rest.length) return missing(sh, 'chmod');
      const [spec, ...files] = rest;
      const valid = applyMode(spec, { type: 'f', mode: 0 }, 0) !== null;
      if (!valid) { sh.issue('badmode', { mode: spec, isFile: !!sh.lookup(sh.abs(spec)).node, other: files[0] }); return fail(`chmod: invalid mode: '${spec}'\n`); }
      if (!files.length) { sh.issue('chmodnofile', { mode: spec }); return fail(`chmod: missing operand after '${spec}'\n`); }
      let err = '';
      const one = (p, n) => {
        if (sh.user !== 'root' && sh.user !== n.owner) { sh.issue('notowner', { path: p, owner: n.owner, cmd: 'chmod' }); err += `chmod: changing permissions of '${p}': Operation not permitted\n`; return; }
        n.mode = applyMode(spec, n, sh.umask);
        if (rec && n.type === 'd') {
          if (!sh.can(n, 5)) { sh.issue('chmodR', { path: p, mode: spec }); err += `chmod: cannot read directory '${p}': Permission denied\n`; return; }
          Object.keys(n.children).forEach(k => one(p + '/' + k, n.children[k]));
        }
      };
      files.forEach(p => { const r = sh.lookup(sh.abs(p)); if (!r.node) { sh.report(r, p, 'chmod'); err += `chmod: cannot access '${p}': ${MSG[r.err]}\n`; } else one(p, r.node); });
      return { out: '', err, code: err ? 1 : 0 };
    },
    chown: (sh, a) => own(sh, 'chown', a), chgrp: (sh, a) => own(sh, 'chgrp', a),
    gpasswd: (sh, a) => {
      const o = opts(sh, 'gpasswd', a, 'd:a:'); if (o.bad) return o.bad;
      const u = o.d || o.a, g = o._[0];
      if (!u || !g) return missing(sh, 'gpasswd', 'argument');
      if (sh.user !== 'root') { sh.issue('needroot', { cmd: 'gpasswd' }); return fail('gpasswd: Permission denied.\n'); }
      if (!sh.machine.users[u]) { sh.issue('nouser', { name: u }); return fail(`gpasswd: user '${u}' does not exist\n`, 3); }
      if (!(g in sh.machine.gids)) { sh.issue('nouser', { name: g }); return fail(`gpasswd: group '${g}' does not exist in /etc/group\n`, 3); }
      const gs = sh.machine.users[u].groups;
      if (o.d) { if (!gs.includes(g)) return fail(`gpasswd: user '${u}' is not a member of '${g}'\n`, 3); gs.splice(gs.indexOf(g), 1); return ok(`Removing user ${u} from group ${g}\n`); }
      if (!gs.includes(g)) gs.push(g); return ok(`Adding user ${u} to group ${g}\n`);
    },
    sudo: (sh, a, stdin) => {
      if (!a.length) return missing(sh, 'sudo', 'command');
      if (a[0] === 'cd') { sh.issue('sudocd', {}); return fail('sudo: cd: command not found\n'); }
      const real = sh.user; sh.user = 'root';
      try { return sh.command(a, stdin); } finally { sh.user = real; }
    },
    passwd: () => fail('passwd: bu məşq terminalında parol dəyişmək olmur\n'),
    wc: (sh, a, stdin) => {
      const o = opts(sh, 'wc', a, 'lwc', { lines: 'l' }); if (o.bad) return o.bad;
      if (!o._.length && (stdin === null || stdin === undefined)) return noInput(sh, 'wc');
      const cnt = t => { const r = [(t.match(/\n/g) || []).length, t.split(/\s+/).filter(Boolean).length, utf8len(t)]; return (o.l || o.w || o.c) ? r.filter((x, i) => [o.l, o.w, o.c][i]) : r; };
      if (!o._.length) return ok(cnt(stdin).join(' ') + '\n');
      let err = ''; const rows = [];
      o._.forEach(p => {
        const r = sh.open(p, 4, 'wc');
        if (r.err) { err += `wc: ${p}: ${r.err}\n`; return; }
        if (r.node.type === 'd') { sh.issue('isdir', { path: p, cmd: 'wc' }); err += `wc: ${p}: Is a directory\n`; return; }
        rows.push([cnt(r.node.content), p, r.node]);
      });
      if (rows.length > 1) rows.push([rows[0][0].map((_, i) => rows.reduce((s, r) => s + r[0][i], 0)), 'total']);
      const w = rows.length === 1 && rows[0][0].length === 1 ? 1 : Math.max(...rows.map(r => String(Math.max(...r[0])).length), 1);
      return { out: rows.map(r => r[0].map(x => String(x).padStart(w)).join(' ') + ' ' + r[1] + '\n').join(''), err, code: err ? 1 : 0 };
    },
    head: (sh, a, i) => slice(sh, 'head', a, i), tail: (sh, a, i) => slice(sh, 'tail', a, i),
    sort: (sh, a, stdin) => text(sh, 'sort', a, stdin, 'rnu', (l, o) => {
      l.sort(o.n ? (x, y) => (parseFloat(x) || 0) - (parseFloat(y) || 0) : (x, y) => x < y ? -1 : x > y ? 1 : 0);
      if (o.r) l.reverse(); return o.u ? l.filter((x, i) => x !== l[i - 1]) : l;
    }),
    uniq: (sh, a, stdin) => text(sh, 'uniq', a, stdin, 'cd', (l, o) => {
      const r = []; l.forEach(x => { const t = r[r.length - 1]; if (t && t[0] === x) t[1]++; else r.push([x, 1]); });
      return r.filter(x => !o.d || x[1] > 1).map(x => o.c ? String(x[1]).padStart(7) + ' ' + x[0] : x[0]);
    }),
    cut: (sh, a, stdin) => text(sh, 'cut', a, stdin, 'd:f:', (l, o) => {
      const f = String(o.f || 1).split(',').map(Number);
      return l.map(x => { const p = x.split(o.d || '\t'); return p.length < 2 ? x : f.map(i => p[i - 1]).filter(y => y !== undefined).join(o.d || '\t'); });
    }),
    find, grep: grep, egrep: (sh, a, i) => grep(sh, ['-E'].concat(a), i),

    getfacl: (sh, a) => {
      const o = opts(sh, 'getfacl', a, 'p'); if (o.bad) return o.bad;
      if (!o._.length) return missing(sh, 'getfacl');
      let out = '', err = '';
      o._.forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (!r.node) { sh.report(r, p, 'getfacl'); err += `getfacl: ${p}: ${MSG[r.err]}\n`; return; }
        const n = r.node, m = n.mode, mask = m >> 3 & 7;
        const eff = b => rwx(b) + (n.acl && (b & mask) !== b ? '\t#effective:' + rwx(b & mask) : '');
        out += `# file: ${p.replace(/^\//, '')}\n# owner: ${n.owner}\n# group: ${n.group}\n`;
        if (m & 0o7000) out += `# flags: ${m & 0o4000 ? 's' : '-'}${m & 0o2000 ? 's' : '-'}${m & 0o1000 ? 't' : '-'}\n`;
        out += `user::${rwx(m >> 6 & 7)}\n`;
        if (n.acl) for (const u in n.acl.users) out += `user:${u}:${eff(n.acl.users[u])}\n`;
        out += `group::${n.acl ? eff(n.acl.gobj) : rwx(mask)}\n`;
        if (n.acl) { for (const g in n.acl.groups) out += `group:${g}:${eff(n.acl.groups[g])}\n`; out += `mask::${rwx(mask)}\n`; }
        out += `other::${rwx(m & 7)}\n\n`;
      });
      return { out, err, code: err ? 1 : 0 };
    },
    setfacl: (sh, a) => {
      const o = opts(sh, 'setfacl', a, 'm:x:bRd'); if (o.bad) return o.bad;
      if (o.d) { sh.issue('unavailable', { name: 'setfacl -d' }); return fail('setfacl -d: bu məşq terminalında yoxdur\n'); }
      if (!o.m && !o.x && !o.b) { sh.issue('aclusage', {}); return fail('Usage: setfacl [-bkndRLP] { -m|-M|-x|-X ... } file ...\n', 2); }
      if (!o._.length) return missing(sh, 'setfacl', 'file');
      const ents = [];
      if (o.m || o.x) for (const e of (o.m || o.x).split(',')) {
        const m = o.m ? /^(u|user|g|group|o|other|m|mask):([^:]*):([rwxX-]+|[0-7])$/.exec(e) : /^(u|user|g|group|m|mask):([^:]*):?$/.exec(e);
        if (!m) { sh.issue('badacl', { ent: e, x: !!o.x }); return fail(`setfacl: Option -${o.m ? 'm' : 'x'}: Invalid argument near character 1\n`, 2); }
        const k = m[1][0], who = m[2];
        if (who && !((k === 'u' ? sh.machine.users : sh.machine.gids)[who] !== undefined)) { sh.issue('nouser', { name: who }); return fail(`setfacl: Option -${o.m ? 'm' : 'x'}: Invalid argument near character 3\n`, 2); }
        const b = o.m ? /^[0-7]$/.test(m[3]) ? +m[3] : (/r/.test(m[3]) ? 4 : 0) | (/w/.test(m[3]) ? 2 : 0) | (/[xX]/.test(m[3]) ? 1 : 0) : 0;
        ents.push([k, who, b]);
      }
      let err = '';
      o._.forEach(p => {
        const r = sh.lookup(sh.abs(p));
        if (!r.node) { sh.report(r, p, 'setfacl'); err += `setfacl: ${p}: ${MSG[r.err]}\n`; return; }
        const n = r.node;
        if (sh.user !== 'root' && sh.user !== n.owner) { sh.issue('notowner', { path: p, owner: n.owner, cmd: 'setfacl' }); err += `setfacl: ${p}: Operation not permitted\n`; return; }
        if (o.b) { if (n.acl) { n.mode = (n.mode & ~0o070) | n.acl.gobj << 3; delete n.acl; } if (!ents.length) return; }
        let mask = null;
        const A = n.acl || { users: {}, groups: {}, gobj: n.mode >> 3 & 7 };
        let changed = !!n.acl;
        for (const [k, who, b] of ents) {
          if (k === 'm') { mask = b; changed = true; continue; }
          if (o.x) { delete (k === 'u' ? A.users : A.groups)[who]; continue; }
          if (k === 'o') n.mode = (n.mode & ~7) | b;
          else if (!who) { if (k === 'u') n.mode = (n.mode & ~0o700) | b << 6; else A.gobj = b; }
          else { (k === 'u' ? A.users : A.groups)[who] = b; changed = true; }
        }
        if (mask === null) mask = [A.gobj, ...Object.values(A.users), ...Object.values(A.groups)].reduce((x, y) => x | y, 0);
        n.mode = (n.mode & ~0o070) | mask << 3;
        if (changed) n.acl = A;
      });
      return { out: '', err, code: err ? 1 : 0 };
    },

    nano: (sh, a) => {
      const p = a.filter(x => x[0] !== '-')[0];
      if (!p) return missing(sh, 'nano', 'file name');
      const r = sh.lookup(sh.abs(p));
      if (r.node && r.node.type === 'd') { sh.issue('isdir', { path: p, cmd: 'nano' }); return fail(`nano: ${p} is a directory\n`); }
      if (!r.node && r.err !== 'ENOENT') { sh.report(r, p, 'nano'); return fail(`nano: ${p}: ${MSG[r.err]}\n`); }
      const self = sh;
      return { out: '', code: 0, edit: { path: p, text: r.node ? r.node.content : '', save(t) { if (t && !t.endsWith('\n')) t += '\n'; /* real nano da belə edir */ const e = self.openWrite(p); if (e) return e; self.append(p, t); return null; } } };
    },
    bash: (sh, a) => {
      if (!a.length) return ok('');
      if (a[0] === '-c') { const r = sh.exec(a[1] || '', false); return { log: r.log, code: r.code }; }
      const r = sh.lookup(sh.abs(a[0]));
      if (!r.node) { sh.report(r, a[0], 'run'); return fail(`bash: ${a[0]}: ${MSG[r.err]}\n`, 127); }
      if (r.node.type === 'd') return fail(`bash: ${a[0]}: Is a directory\n`, 126);
      if (r.node.prog) return fail(`bash: ${a[0]}: cannot execute binary file\n`, 126);
      return sh.script(r.node, a[0], a.slice(1));
    },
    sh: (sh, a) => COMMANDS.bash(sh, a),

    ip: (sh, a) => {
      if (!a.length || !/^(a|addr|address)$/.test(a[0])) { sh.issue('missing', { cmd: 'ip' }); return fail('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n'); }
      return ok('1: lo: <LOOPBACK,UP>\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,UP>\n    inet 192.168.1.20/24 scope global eth0\n' + (sh.net.vpn ? '3: tun0: <POINTOPOINT,UP>\n    inet 10.8.0.6/24 scope global tun0\n' : ''));
    },
    ping: (sh, a) => {
      const o = opts(sh, 'ping', a, 'c:W:'); if (o.bad) return o.bad;
      const h = o._[0];
      if (!h) return missing(sh, 'ping', 'destination');
      const up = sh.net.hosts[h] && sh.net.vpn, n = Math.min(+o.c || 3, 5);
      if (!sh.net.hosts[h] && !/^\d+(\.\d+){3}$/.test(h)) { sh.issue('resolve', { host: h, hosts: Object.keys(sh.net.hosts) }); return fail(`ping: ${h}: Name or service not known\n`, 2); }
      let t = `PING ${h} (${h}) 56(84) bytes of data.\n`;
      if (up) for (let i = 1; i <= n; i++) t += `64 bytes from ${h}: icmp_seq=${i} ttl=63 time=${(20 + i * 1.3).toFixed(1)} ms\n`;
      else sh.issue(sh.net.hosts[h] ? 'novpn' : 'nohost', { host: h, hosts: Object.keys(sh.net.hosts) });
      t += `\n--- ${h} ping statistics ---\n${n} packets transmitted, ${up ? n : 0} received, ${up ? 0 : 100}% packet loss\n`;
      return { out: t, err: '', code: up ? 0 : 1 };
    },
    openvpn: (sh, a) => {
      let f = null, had = false;
      for (let i = 0; i < a.length; i++) { if (a[i] === '--config') { had = true; f = a[++i]; } else if (a[i] === '--version') return ok('OpenVPN 2.6.12 x86_64-pc-linux-gnu\n'); else if (a[i][0] !== '-') { f = a[i]; had = true; } else { sh.issue('badopt', { cmd: 'openvpn', opt: a[i] }); return fail(`Options error: Unrecognized option: ${a[i]}\n`); } }
      if (!f) { sh.issue('missing', { cmd: 'openvpn' }); return fail(had ? 'Options error: --config needs a file\n' : 'Options error: --config <file> is required\n'); }
      const r = sh.lookup(sh.abs(f));
      if (!r.node) { sh.report(r, f, 'openvpn'); return fail(`Options error: Error opening configuration file: ${f}\n`); }
      if (!/^client/m.test(r.node.content)) { sh.issue('notovpn', { path: f }); return fail(`Options error: Unrecognized option in ${f}\n`); }
      if (sh.user !== 'root') { sh.issue('needroot', { cmd: 'openvpn' }); return fail('ERROR: Cannot ioctl TUNSETIFF tun: Operation not permitted (errno=1)\nExiting due to fatal error\n'); }
      sh.net.vpn = true;
      return ok('OpenVPN 2.6.12 x86_64-pc-linux-gnu\nTUN/TAP device tun0 opened\nInitialization Sequence Completed\n');
    },
    'ssh-keygen': (sh, a) => {
      const o = opts(sh, 'ssh-keygen', a, 't:C:f:N:b:R:lq'); if (o.bad) return o.bad;
      if (o.R) { sh.known.delete(o.R); return ok(`# Host ${o.R} found\n${sh.home}/.ssh/known_hosts updated.\n`); }
      const type = o.t || 'ed25519';
      if (!['ed25519', 'rsa', 'ecdsa'].includes(type)) { sh.issue('keytype', { t: type }); return fail(`unknown key type ${type}\n`, 255); }
      const def = `${sh.home}/.ssh/id_${type}`;
      const make = (path, pass) => {
        if (!sh.lookup(sh.home + '/.ssh').node) sh.create(sh.home + '/.ssh', 'd', 0o700);
        const abs = sh.abs(path);
        const e = sh.create(abs, 'f', 0o600, '-----BEGIN OPENSSH PRIVATE KEY-----\nSIMULYASIYA-real-acar-deyil\n-----END OPENSSH PRIVATE KEY-----\n');
        if (e) { sh.report(e, path, 'ssh-keygen'); return fail(e.err === 'EEXIST' ? `${path} already exists.\n` : `Saving key "${path}" failed: ${MSG[e.err]}\n`); }
        sh.lookup(abs).node.keyId = 'gen'; sh.lookup(abs).node.pass = !!pass;
        sh.create(abs + '.pub', 'f', 0o644, `ssh-${type} AAAAC3NzaC1lZDI1NTE5AAAASIMULYASIYA ${o.C || sh.user + '@' + sh.machine.hostname}\n`);
        return ok(`Your identification has been saved in ${path}\nYour public key has been saved in ${path}.pub\nThe key fingerprint is:\nSHA256:9f2bSimulyasiyaK1x ${o.C || sh.user + '@' + sh.machine.hostname}\n`);
      };
      const res = r => ({ log: [{ s: 'err', t: r.err }, { s: 'out', t: r.out }], code: r.code });
      const askPass = path => {
        if (o.N !== undefined) return make(path, o.N);
        throw new Pending('Enter passphrase (empty for no passphrase): ', p1 => {
          throw new Pending('Enter same passphrase again: ', p => {
            if (p !== p1) { sh.issue('passmatch', {}); return { log: [{ s: 'err', t: 'Passphrases do not match.  Try again.\n' }], code: 1 }; }
            if (!p) sh.issue('nopass', {});
            return res(make(path, p));
          }, true);
        }, true);
      };
      if (o.f) return askPass(o.f);
      throw new Pending(`Generating public/private ${type} key pair.\nEnter file in which to save the key (${def}): `, f => {
        const r = askPass(f.trim() || def); return res(r);
      });
    },
    ssh: (sh, a) => {
      let key = null, port = null, i = 0;
      for (; i < a.length; i++) {
        if (a[i] === '-i') key = a[++i]; else if (a[i] === '-p') port = a[++i];
        else if (a[i][0] === '-') { sh.issue('badopt', { cmd: 'ssh', opt: a[i] }); return fail(`unknown option -- ${a[i].slice(1)}\n`, 255); }
        else break;
      }
      const spec = a[i++];
      if (!spec) return missing(sh, 'ssh', 'destination');
      if (/:/.test(spec)) sh.issue('sshcolon', { spec });
      const c = sshCheck(sh, spec, key, port);
      if (c.bad) return c.bad;
      const cmd = a.slice(i).join(' ');
      if (!cmd) { sh.remote = c.sh; return ok(`Welcome to Ubuntu 24.04 LTS (${c.sh.machine.hostname})\n`); }
      c.sh.history.push(cmd);
      let r;
      try { r = c.sh.exec(cmd, false); } catch (e) { if (!(e instanceof ShellError)) throw e; c.sh.issues.push(e.issue); r = { log: [{ s: 'err', t: e.message + '\n' }], code: 2 }; }
      sh.issues.push(...c.sh.issues.map(x => Object.assign({ remote: true }, x)));
      sh.trace.push(...c.sh.trace.map(x => Object.assign({ remote: true }, x)));
      return { log: r.log, code: r.code };
    },
    scp: (sh, a) => {
      const o = opts(sh, 'scp', a, 'ri:P:pqC'); if (o.bad) return o.bad;
      if (o._.length < 2) { sh.issue('scpargs', { n: o._.length }); return fail('usage: scp [-r] [-i identity_file] [-P port] source ... target\n'); }
      const parse = s => { const m = /^([^/:]+):(.*)$/.exec(s); return m ? { host: m[1], path: m[2] } : { path: s }; };
      const dst = parse(o._[o._.length - 1]), srcs = o._.slice(0, -1).map(parse);
      if (!dst.host && !srcs.some(s => s.host)) {
        const raw = o._[o._.length - 1];
        if (/@|^\d+(\.\d+){3}/.test(raw)) sh.issue('scpcolon', { raw }); else sh.issue('scplocal', {});
        const n = sh.open(srcs[0].path, 4, 'scp');
        if (n.err) return fail(`cp: cannot stat '${srcs[0].path}': ${n.err}\n`);
        const e = putFile(sh, n.node, sh.abs(raw)); return e ? fail(`scp: ${raw}: ${MSG[e.err]}\n`) : ok('');
      }
      let out = '', err = '';
      const conn = {};
      const side = x => {
        if (!x.host) return { sh };
        return conn[x.host] || (conn[x.host] = sshCheck(sh, x.host, o.i, o.P));
      };
      // əvvəlcə lokal mənbə yoxlanır
      for (const s of srcs) if (!s.host) { const r = sh.open(s.path, 4, 'scp'); if (r.err) return fail(`scp: stat local "${s.path}": ${r.err}\n`); if (r.node.type === 'd' && !o.r) { sh.issue('isdir', { path: s.path, cmd: 'scp' }); return fail(`scp: local "${s.path}" is not a regular file\n`); } }
      for (const s of srcs) {
        const A = side(s), B = side(dst);
        if (A.bad) return A.bad; if (B.bad) return B.bad;
        const sp = s.path || '.', dp = dst.path || (dst.host ? '.' : '');
        const r = A.sh.open(sp, 4, 'scp');
        if (r.err) { sh.issues.push(...(A.sh !== sh ? A.sh.issues : [])); err += `scp: ${sp}: ${r.err}\n`; continue; }
        const base = A.sh.abs(sp).split('/').pop();
        const dn = B.sh.lookup(B.sh.abs(dp || '.')).node;
        const copy = (node, to) => {
          if (node.type === 'd') { const e = B.sh.create(to, 'd', 0o777); if (e && e.err !== 'EEXIST') return e; for (const k in node.children) { const x = copy(node.children[k], to + '/' + k); if (x) return x; } return null; }
          const e = putFile(B.sh, node, to);
          if (!e) out += `${to.split('/').pop().padEnd(30)} 100% ${String(size(node)).padStart(5)}     1.0KB/s   00:00\n`;
          return e;
        };
        const e = copy(r.node, dn && dn.type === 'd' ? B.sh.abs((dp || '.') + '/' + base) : B.sh.abs(dp));
        if (e) { B.sh.issues = []; B.sh.report(e, dp, 'scp'); if (B.sh !== sh) sh.issues.push(...B.sh.issues.map(x => Object.assign({ remote: true }, x))); err += `scp: dest open "${dp}": ${MSG[e.err]}\n`; }
        sh.trace.push({ name: '_scp', args: [base], ok: !e, up: !!dst.host });
      }
      return { out, err, code: err ? 1 : 0 };
    }
  };

  function text(sh, cmd, a, stdin, spec, fn) {
    const o = opts(sh, cmd, a, spec); if (o.bad) return o.bad;
    let t = stdin;
    if (o._.length) {
      t = '';
      for (const p of o._) { const r = sh.open(p, 4, cmd); if (r.err) return fail(`${cmd}: ${p}: ${r.err}\n`); if (r.node.type === 'd') { sh.issue('isdir', { path: p, cmd }); return fail(`${cmd}: ${p}: Is a directory\n`); } t += r.node.content; }
    } else if (t === null || t === undefined) return noInput(sh, cmd);
    const l = t.split('\n'); if (l[l.length - 1] === '') l.pop();
    const r = fn(l, o);
    return ok(r.length ? r.join('\n') + '\n' : '');
  }
  function slice(sh, cmd, a, stdin) {
    a = a.map(x => /^-\d+$/.test(x) ? '-n' + x.slice(1) : x);
    return text(sh, cmd, a, stdin, 'n:', (l, o) => { const n = o.n === undefined ? 10 : +o.n; return cmd === 'head' ? l.slice(0, n) : n ? l.slice(-n) : []; });
  }
  function own(sh, cmd, a) {
    const o = opts(sh, cmd, a, 'Rv'); if (o.bad) return o.bad;
    const [spec, ...files] = o._;
    if (!spec) return missing(sh, cmd);
    if (!files.length) { sh.issue('chownargs', { cmd, spec }); return fail(`${cmd}: missing operand after '${spec}'\n`); }
    let [u, g] = cmd === 'chgrp' ? ['', spec] : spec.split(':');
    if (u && !sh.machine.users[u]) { sh.issue('nouser', { name: u, isFile: !!sh.lookup(sh.abs(spec)).node }); return fail(`${cmd}: invalid user: '${spec}'\n`); }
    if (g && !(g in sh.machine.gids)) { sh.issue('nouser', { name: g }); return fail(`${cmd}: invalid group: '${spec}'\n`); }
    let err = '';
    const one = (p, n) => {
      const mine = sh.user === n.owner && (!u || u === n.owner) && g && sh.machine.users[sh.user].groups.includes(g);
      if (sh.user !== 'root' && !mine) { sh.issue('needroot', { cmd, path: p }); err += `${cmd}: changing ownership of '${p}': Operation not permitted\n`; return; }
      if (u) n.owner = u; if (g) n.group = g;
      if (n.type === 'f' && (n.mode & 0o111)) n.mode &= ~0o6000;
      if (o.R && n.type === 'd') Object.keys(n.children).forEach(k => one(p + '/' + k, n.children[k]));
    };
    files.forEach(p => { const r = sh.lookup(sh.abs(p)); if (!r.node) { sh.report(r, p, cmd); err += `${cmd}: cannot access '${p}': ${MSG[r.err]}\n`; } else one(p, r.node); });
    return { out: '', err, code: err ? 1 : 0 };
  }
  function copyMove(sh, cmd, a) {
    const o = opts(sh, cmd, a, 'rRafpvin'); if (o.bad) return o.bad;
    if (!o._.length) return missing(sh, cmd, 'file operand');
    if (o._.length === 1) { sh.issue('nodest', { cmd, path: o._[0] }); return fail(`${cmd}: missing destination file operand after '${o._[0]}'\n`); }
    const dst = o._.pop(); const dabs = sh.abs(dst); const dn = sh.lookup(dabs).node;
    if (o._.length > 1 && !(dn && dn.type === 'd')) return fail(`${cmd}: target '${dst}': ${dn ? 'Not a directory' : 'No such file or directory'}\n`);
    let err = '';
    const copy = (node, to) => {
      if (node.type === 'd') { const e = sh.create(to, 'd', node.mode & 0o777); if (e && e.err !== 'EEXIST') return e; for (const k in node.children) { const x = copy(node.children[k], to + '/' + k); if (x) return x; } return null; }
      return putFile(sh, node, to);
    };
    o._.forEach(p => {
      const r = sh.lookup(sh.abs(p));
      if (!r.node) { sh.report(r, p, cmd); err += `${cmd}: cannot stat '${p}': ${MSG[r.err]}\n`; return; }
      const to = dn && dn.type === 'd' ? (dabs === '/' ? '' : dabs) + '/' + r.name : dabs;
      if (to === sh.abs(p)) { sh.issue('same', { path: p, cmd }); err += `${cmd}: '${p}' and '${dst}' are the same file\n`; return; }
      if (cmd === 'cp') {
        if (r.node.type === 'd' && !(o.r || o.R || o.a)) { sh.issue('isdir', { path: p, cmd: 'cp' }); err += `cp: -r not specified; omitting directory '${p}'\n`; return; }
        if (r.node.type === 'f' && !sh.can(r.node, 4)) { sh.eacces(p, r.node, 4, 'cp'); err += `cp: cannot open '${p}' for reading: Permission denied\n`; return; }
        const e = copy(r.node, to);
        if (e) { sh.report(e, dst, 'cp'); err += `cp: cannot create regular file '${dst}': ${MSG[e.err]}\n`; }
        return;
      }
      const e1 = sh.removable(r);
      if (e1) { sh.eacces(p, r.parent, 3, 'mv', sh.abs(p).replace(/\/[^/]+$/, '') || '/'); err += `mv: cannot move '${p}' to '${dst}': ${MSG[e1]}\n`; return; }
      const t = sh.lookup(to);
      const par = t.parent;
      if (!par) { sh.report(t, dst, 'mv'); err += `mv: cannot move '${p}' to '${dst}': ${MSG[t.err]}\n`; return; }
      if (!sh.can(par, 3)) { sh.eacces(dst, par, 3, 'mv', to.replace(/\/[^/]+$/, '') || '/'); err += `mv: cannot move '${p}' to '${dst}': Permission denied\n`; return; }
      delete r.parent.children[r.name]; par.children[to.split('/').pop()] = r.node;
    });
    return { out: '', err, code: err ? 1 : 0 };
  }

  const MAN = {
    pwd: 'pwd: hazırda olduğun qovluğu göstərir.',
    ls: 'ls [seçim] [yol]: qovluğun içini göstərir.\n  -l  ətraflı (icazə, sahib, ölçü)\n  -a  gizli fayllar da daxil\n  -d  qovluğun özü, içi yox',
    cd: 'cd [yol]: qovluğa keçir. cd .. bir pillə yuxarı, cd ~ ev qovluğu.',
    mkdir: 'mkdir [-p] ad...: qovluq yaradır.\n  -p  aradakı qovluqları da yaradır, varsa xəta vermir',
    touch: 'touch fayl...: boş fayl yaradır (varsa vaxtını yeniləyir).',
    cat: 'cat fayl...: faylın içini göstərir.', echo: 'echo mətn: mətni ekrana yazır. > fayla yazır, >> sonuna əlavə edir.',
    cp: 'cp [-r] mənbə hədəf: kopyalayır. -r qovluq üçün.', mv: 'mv mənbə hədəf: köçürür və ya adını dəyişir.',
    rm: 'rm [-r] fayl...: silir. -r qovluq üçün. Geri qaytarmaq olmur.',
    chmod: 'chmod mode fayl: icazəni dəyişir.\n  rəqəmlə: chmod 640 fayl\n  hərflə:  chmod u+x,o-w fayl',
    chown: 'chown sahib[:qrup] fayl: sahibi dəyişir (root lazımdır).',
    stat: "stat -c '%a %A %U:%G' fayl: icazə rəqəmlə, hərflə, sahib və qrup.",
    find: 'find harada [şərtlər] [əməl]\n  -type f|d   -name "*.log"   -user ad\n  -size +10M  -mtime -1       -perm -002\n  -exec əmr {} +',
    grep: 'grep [seçim] şablon [fayl]\n  -r qovluqda  -i hərf ölçüsünə baxma  -n sətir nömrəsi\n  -l yalnız fayl adı  -v uyğun gəlməyənlər  -o yalnız uyğun hissə\n  -c say  -E geniş regex  -I binar faylları keç',
    getfacl: 'getfacl fayl: ACL-i göstərir.', setfacl: 'setfacl -m u:ad:r fayl: icazə əlavə edir. -x u:ad silir, -b hamısını silir.',
    ssh: "ssh [-i açar] istifadəçi@IP ['əmr']: uzaq serverə qoşulur və ya orada əmr işlədir.",
    scp: 'scp [-i açar] [-r] mənbə istifadəçi@IP:yol: faylı şəbəkə ilə kopyalayır.',
    'ssh-keygen': 'ssh-keygen -t ed25519 [-C şərh]: açar cütü yaradır.',
    openvpn: 'sudo openvpn --config fayl.ovpn: VPN tunelini qurur.', wc: 'wc -l fayl: sətirləri (yeni sətir işarələrini) sayır.',
    sudo: 'sudo əmr: əmri root səlahiyyəti ilə işlədir.', id: 'id [ad]: istifadəçi və qrupları göstərir.', nano: 'nano fayl: mətn redaktoru.',
    ping: 'ping IP: serverə yol olub-olmadığını yoxlayır.', gpasswd: 'gpasswd -d istifadəçi qrup: istifadəçini qrupdan çıxarır.'
  };

  Shell.Machine = Machine;
  Shell.modeStr = modeStr;
  Shell.commands = COMMANDS;
  Shell.lev = lev;
  return Shell;
});
