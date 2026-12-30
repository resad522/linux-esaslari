/* Dərslər. Hər mövzu: izah (md), məşq mühiti (setup) və tapşırıqlar (tasks).
   Tapşırıq: q = sual, a = nümunə cavab, h = ipucu, w = düz olanda izah,
   ok(c) = yoxlama, d(c) = səhv olanda dəqiq izah. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./shell.js'));
  else root.Lessons = factory(root.Shell);
})(typeof self !== 'undefined' ? self : this, function (Shell) {
  'use strict';

  const HOME = '/home/student', IP = '10.42.0.15';

  /* ---- köməkçilər ---- */
  function env(build, o) {
    return () => {
      const sh = new Shell(o && o.shell ? o.shell() : {});
      const me = { owner: 'student' };
      build(sh.machine, {
        file: (p, t, m, x) => sh.machine.file(p[0] === '/' ? p : HOME + '/' + p, t, Object.assign({ mode: m || 0o644 }, me, x)),
        dir: (p, m, x) => sh.machine.dir(p[0] === '/' ? p : HOME + '/' + p, Object.assign({ mode: m || 0o755 }, me, x)),
        sh
      });
      return sh;
    };
  }
  const at = (c, p) => c.sh.machine.walk(p[0] === '/' ? p : HOME + '/' + p);
  const mode = (c, p) => { const n = at(c, p); return n ? n.mode.toString(8) : null; };
  const did = (c, name) => c.res.trace.some(t => t.name === name && !t.code);
  const tried = (c, name) => c.res.trace.filter(t => t.name === name)[0];
  const args = (c, name) => { const t = tried(c, name); return t ? t.args.join(' ') : ''; };
  const lines = c => c.res.out.split('\n').map(s => s.trim().replace(/^\.\//, '')).filter(Boolean);
  const same = (a, b) => a.length === b.length && a.slice().sort().join('\n') === b.slice().sort().join('\n');
  const listed = (c, want) => same(lines(c), want);
  const diffMode = (p, want, extra) => c => {
    const m = mode(c, p);
    if (m === null) return `\`${p}\` faylı artıq yoxdur. "Yenidən başla" düyməsi ilə mühiti bərpa et.`;
    if (!tried(c, 'chmod')) return `Bu tapşırıq icazəni dəyişməyi istəyir, yəni \`chmod\` lazımdır.`;
    return `İndi \`${p}\` icazəsi **${m}** (\`${Shell.modeStr(at(c, p)).slice(1)}\`), lazım olan isə **${want}**.${extra ? ' ' + extra : ''}`;
  };
  /* find/grep nəticəsini gözlənilənlə tutuşdur */
  const diffList = (cmd, want, why) => c => {
    if (!tried(c, cmd)) return `Burada \`${cmd}\` əmri lazımdır.`;
    const got = lines(c);
    const extra = got.filter(x => !want.includes(x)), miss = want.filter(x => !got.includes(x));
    const s = [];
    if (miss.length) s.push(`Nəticədə olmalı, amma çıxmayan: ${miss.map(x => `\`${x}\``).join(', ')}.`);
    if (extra.length) s.push(`Artıq çıxan: ${extra.slice(0, 4).map(x => `\`${x}\``).join(', ')}${extra.length > 4 ? ` və daha ${extra.length - 4} sətir` : ''}.`);
    const r = why ? why(c, miss, extra) : '';
    return s.join(' ') + (r ? ' ' + r : '');
  };

  /* ================= 1. TERMİNAL ================= */
  const terminal = {
    id: 'terminal', title: 'Terminal', sub: 'İlk əmrlər',
    intro: `Terminalda kompüterə nə etməli olduğunu yazı ilə deyirsən. Hər sətir eyni qaydada qurulur: **əmr**, sonra **seçimlər**, sonra **nəyin üzərində**.

\`\`\`
ls -l /etc
\`\`\`

\`ls\` əmrdir (siyahı göstər), \`-l\` seçimdir (ətraflı), \`/etc\` isə hansı qovluğa baxmalı olduğudur. Aralarında həmişə boşluq var.`,
    words: [['Qovluq (directory)', 'İçində fayllar və başqa qovluqlar olan yer.'], ['Yol (path)', 'Faylın ünvanı. `/etc/passwd`: kökdən `etc` qovluğuna, oradan `passwd` faylına.'], ['Prompt', '`student@lab:~$` yazısı. Kim olduğunu, hansı kompüterdə və hansı qovluqda olduğunu göstərir. `~` ev qovluğun deməkdir.']],
    units: [
      {
        id: 'pwd-ls', title: 'Haradayam, burada nə var?', cmd: 'pwd, ls',
        md: `\`pwd\` hazırda hansı qovluqda olduğunu yazır. \`ls\` həmin qovluğun içini göstərir.

Adı nöqtə ilə başlayan fayllar **gizlidir** (məsələn \`.bashrc\`). Onları görmək üçün \`ls -a\` lazımdır. Təhlükəsizlikdə bu vacibdir: SSH açarları da, hücumçunun gizlətdiyi fayllar da çox vaxt nöqtə ilə başlayır.`,
        setup: env((m, e) => { e.file('notes.txt', 'salam\n'); e.file('app.conf', 'port=80\n'); e.dir('larry'); e.file('.gizli', 'məni tapdın\n'); }),
        tasks: [
          { q: 'Hansı qovluqda olduğunu öyrən.', a: 'pwd', h: 'Üç hərfli əmrdir: print working directory.', ok: c => did(c, 'pwd'), w: '`/home/student` sənin ev qovluğundur. Promptda onun yerinə `~` yazılır.' },
          { q: 'Bu qovluqda hansı fayllar olduğuna bax.', a: 'ls', h: '"list" sözünün qısaldılmışı.', ok: c => did(c, 'ls') && /notes\.txt/.test(c.res.out), w: '`larry` qovluqdur, qalanları fayldır.' },
          { q: 'İndi gizli faylları da göstər.', a: 'ls -a', h: '`ls` əmrinə `-a` (all) seçimini əlavə et. Arada boşluq olsun.', ok: c => did(c, 'ls') && /\.gizli/.test(c.res.out), d: c => did(c, 'ls') ? 'Siyahı çıxdı, amma `.gizli` faylı görünmür. `ls` nöqtə ilə başlayan adları özü göstərmir, `-a` seçimi lazımdır.' : null, w: '`.gizli` göründü. `.` bu qovluğun özü, `..` isə bir pillə yuxarıdakı qovluqdur.' }
        ]
      },
      {
        id: 'cd', title: 'Qovluqlar arasında gəzmək', cmd: 'cd',
        md: `\`cd\` başqa qovluğa keçir (change directory). Yol iki cür yazılır:

- **Tam yol** \`/\` ilə başlayır və həmişə kökdən hesablanır: \`cd /var/log\`
- **Nisbi yol** olduğun yerdən hesablanır: \`cd larry\`

Faydalı qısaltmalar: \`cd ..\` bir pillə yuxarı, \`cd ~\` (və ya sadəcə \`cd\`) ev qovluğuna.`,
        setup: env((m, e) => { e.file('larry/app.conf', 'x\n'); }),
        tasks: [
          { q: '`larry` qovluğuna keç.', a: 'cd larry', h: '`cd` və qovluğun adı.', ok: c => c.sh.cwd === HOME + '/larry', d: c => tried(c, 'cd') ? `Hazırda \`${c.sh.cwd}\` qovluğundasan, lazım olan isə \`${HOME}/larry\`.` : null, w: 'Prompta bax: `~/larry` oldu. Harada olduğunu həmişə oradan görürsən.' },
          { q: 'Bir pillə yuxarı qayıt.', a: 'cd ..', h: 'İki nöqtə yuxarıdakı qovluq deməkdir.', ok: c => c.sh.cwd === HOME, w: '`..` hər yerdə işləyir: `cd ../..` iki pillə yuxarı qaldırır.' },
          { q: 'Logların saxlandığı `/var/log` qovluğuna keç.', a: 'cd /var/log', h: 'Tam yoldur, ona görə əvvəlində `/` olmalıdır.', ok: c => c.sh.cwd === '/var/log', d: c => tried(c, 'cd') ? `Hazırda \`${c.sh.cwd}\` qovluğundasan. Tam yol: \`/var/log\`.` : null, w: 'Tam yol harada olmağından asılı olmayaraq işləyir.' }
        ]
      },
      {
        id: 'mkdir', title: 'Qovluq yaratmaq', cmd: 'mkdir',
        md: `\`mkdir\` yeni qovluq yaradır (make directory). Bir əmrlə bir neçə ad yaza bilərsən: \`mkdir a b c\`.

İç-içə qovluq üçün \`-p\` lazımdır. \`mkdir a/b\` əmri \`a\` hələ yoxdursa xəta verir, \`mkdir -p a/b\` isə ikisini də yaradır.

Uğurlu olanda \`mkdir\` **heç nə yazmır**. Linux-da bu normaldır: səssizlik "alındı" deməkdir.`,
        setup: env(() => {}),
        tasks: [
          { q: '`larry` adlı qovluq yarat.', a: 'mkdir larry', h: '`mkdir`, boşluq, qovluğun adı.', ok: c => at(c, 'larry') && at(c, 'larry').type === 'd', d: c => { if (tried(c, 'touch')) return '`touch` boş **fayl** yaradır, bizə isə **qovluq** lazımdır: `mkdir`.'; const k = Object.keys(at(c, HOME).children).filter(x => x[0] !== '.'); return did(c, 'mkdir') ? `Qovluq yarandı, amma adı \`${k[k.length - 1]}\` oldu, lazım olan isə \`larry\`. Linux böyük və kiçik hərfi fərqləndirir.` : null; }, w: 'Heç nə yazılmadı, deməli alındı. `ls` ilə yoxlaya bilərsən.' },
          { q: 'Bir əmrlə iki qovluq yarat: `loglar` və `skriptler`.', a: 'mkdir loglar skriptler', h: 'Adları boşluqla ayır.', ok: c => at(c, 'loglar') && at(c, 'skriptler'), d: c => at(c, 'loglar,') || at(c, 'loglar,skriptler') ? 'Vergül adın bir hissəsi sayıldı. Linux-da adlar vergüllə yox, **boşluqla** ayrılır.' : did(c, 'mkdir') ? `Hələ çatmayan: ${['loglar', 'skriptler'].filter(x => !at(c, x)).map(x => `\`${x}\``).join(', ')}.` : null, w: 'Boşluq iki ayrı ad deməkdir. Adın özündə boşluq olsaydı, dırnaq lazım olardı: `mkdir "a b"`.' },
          { q: 'Bir əmrlə iç-içə `layihe/2026/yanvar` qovluqlarını yarat.', a: 'mkdir -p layihe/2026/yanvar', h: 'Aradakı qovluqlar hələ yoxdur. Hansı seçim onları da yaradır?', ok: c => at(c, 'layihe/2026/yanvar'), w: '`-p` (parents) çatışmayan bütün aralıq qovluqları özü yaratdı.' }
        ]
      },
      {
        id: 'echo-cat', title: 'Fayla yazmaq və oxumaq', cmd: 'touch, echo, cat',
        md: `- \`touch ad\` boş fayl yaradır.
- \`echo "mətn"\` mətni ekrana yazır.
- \`cat ad\` faylın içini göstərir.

\`>\` işarəsi nəticəni ekran əvəzinə fayla yönəldir:

| Yazılış | Nə olur |
| --- | --- |
| \`echo "a" > f\` | Faylın içi **silinir**, yerinə "a" yazılır |
| \`echo "b" >> f\` | "b" faylın **sonuna** əlavə olunur |

**Tələ:** \`>\` köhnə məzmunu xəbərdarlıq etmədən silir. Konfiqurasiya faylında bir işarə səhvi hər şeyi itirə bilər.`,
        setup: env((m, e) => { e.file('siyahi.txt', 'app.conf\n'); }),
        tasks: [
          { q: '`salam.txt` faylı yarat və içinə `salam` yaz.', a: 'echo "salam" > salam.txt', h: '`echo` mətni yazır, `>` onu fayla yönəldir.', ok: c => at(c, 'salam.txt') && at(c, 'salam.txt').content.trim() === 'salam', d: c => tried(c, 'echo') && !at(c, 'salam.txt') ? 'Mətn ekrana yazıldı, fayla yox. Sonuna `> salam.txt` əlavə et.' : at(c, 'salam.txt') ? `Fayl var, amma içində \`${at(c, 'salam.txt').content.trim() || '(boş)'}\` yazılıb.` : null, w: 'Fayl yox idi, ona görə `>` onu özü yaratdı.' },
          { q: '`siyahi.txt` faylının **sonuna** `backup.sh` sətrini əlavə et. Köhnə sətir qalmalıdır.', a: 'echo "backup.sh" >> siyahi.txt', h: 'Bir `>` silir, iki `>>` əlavə edir.', ok: c => at(c, 'siyahi.txt').content === 'app.conf\nbackup.sh\n', d: c => { if (tried(c, 'echo') && !/>/.test(c.line)) return 'Mətn yalnız ekrana yazıldı, fayl dəyişmədi. Fayla yönəltmək üçün `>>` işarəsi lazımdır.'; const t = at(c, 'siyahi.txt') ? at(c, 'siyahi.txt').content : ''; return !/app\.conf/.test(t) ? 'Köhnə `app.conf` sətri silindi, çünki bir `>` işlətmisən. "Yenidən başla" düyməsini bas və `>>` ilə yoxla.' : /backup/.test(t) ? `Fayla əlavə olundu, amma məzmun tam uyğun deyil: \`${t.trim().split('\n').join(' / ')}\`. Lazım olsa, "Yenidən başla".` : null; }, w: '`>>` köhnə məzmuna toxunmadı. Loglar da belə yazılır.' },
          { q: 'Nəticəni yoxla: `siyahi.txt` faylının içini göstər.', a: 'cat siyahi.txt', h: 'Üç hərfli əmr və faylın adı.', ok: c => did(c, 'cat') && /backup\.sh/.test(c.res.out), w: 'Hər dəyişiklikdən sonra nəticəyə baxmaq yaxşı vərdişdir.' }
        ]
      },
      {
        id: 'cp-mv-rm', title: 'Kopyalamaq, köçürmək, silmək', cmd: 'cp, mv, rm',
        md: `Üçündə də sıra eynidir: əvvəl **nəyi**, sonra **hara**.

| Əmr | Nə edir |
| --- | --- |
| \`cp a b\` | \`a\` qalır, eyni məzmunlu \`b\` yaranır |
| \`mv a b\` | \`a\` faylının adı \`b\` olur (və ya başqa qovluğa köçür) |
| \`rm a\` | Faylı silir |
| \`rm -r q\` | Qovluğu içi ilə birlikdə silir |

**Tələ:** terminalda "zibil qutusu" yoxdur, \`rm\` geri qaytarılmır. Ona görə faylı dəyişməzdən əvvəl \`cp\` ilə ehtiyat nüsxə çıxar.`,
        setup: env((m, e) => { e.file('app.conf', 'port=80\n'); e.file('kohne.txt', 'lazim deyil\n'); e.file('tmp_qovluq/a.txt', 'x\n'); }),
        tasks: [
          { q: 'Dəyişməzdən əvvəl `app.conf` faylının `app.conf.bak` adlı nüsxəsini çıxar.', a: 'cp app.conf app.conf.bak', h: 'copy: əvvəl mənbə, sonra yeni ad.', ok: c => at(c, 'app.conf') && at(c, 'app.conf.bak'), d: c => at(c, 'app.conf.bak') && !at(c, 'app.conf') ? '`mv` faylı köçürdü, ona görə orijinal `app.conf` artıq yoxdur. Nüsxə üçün `cp` lazımdır. "Yenidən başla" ilə bərpa et.' : null, w: 'İndi nəsə pozulsa, geri qaytara bilərsən.' },
          { q: '`kohne.txt` faylını sil.', a: 'rm kohne.txt', h: 'remove sözünün qısaldılmışı.', ok: c => !at(c, 'kohne.txt') && did(c, 'rm'), d: c => !at(c, 'kohne.txt') ? 'Fayl bu adla yoxdur, amma silinməyib, sadəcə adı dəyişib. `rm` işlət.' : null, w: 'Fayl həmişəlik silindi.' },
          { q: '`tmp_qovluq` qovluğunu içi ilə birlikdə sil.', a: 'rm -r tmp_qovluq', h: 'Qovluq üçün `-r` (recursive) lazımdır.', ok: c => !at(c, 'tmp_qovluq'), w: '`-r` qovluğun içinə girib hər şeyi bir-bir silir. Əvvəl `ls` ilə nə sildiyinə bax.' }
        ]
      },
      {
        id: 'pipe', title: 'Əmrləri birləşdirmək', cmd: '|  &&  2>/dev/null',
        md: `Layihədə hər skript cəmi 2 sətirdir, ona görə bir sətrə çox iş yerləşdirmək lazım olacaq.

| İşarə | Mənası |
| --- | --- |
| \`A \\| B\` | **Pipe:** A-nın nəticəsi B-yə verilir |
| \`A && B\` | B yalnız A **uğurlu** olsa işləyir |
| \`A ; B\` | B hər halda işləyir |
| \`A 2>/dev/null\` | Xəta mesajları gizlədilir |

Linux-da nəticə və xəta iki ayrı kanaldır: **1** adi nəticə, **2** xətadır. \`/dev/null\` isə içinə atılan hər şeyin itdiyi "qara dəlik"dir.`,
        setup: env((m, e) => { ['a.log', 'b.log', 'c.log', 'app.conf'].forEach(f => e.file(f, f + '\n')); }),
        tasks: [
          { q: 'Bu qovluqda neçə element var? `ls` nəticəsini `wc -l` əmrinə ötür.', a: 'ls | wc -l', h: 'İki əmrin arasına `|` işarəsi qoy.', ok: c => tried(c, 'ls') && tried(c, 'wc') && c.res.out.trim() === '4', d: c => tried(c, 'wc') && !tried(c, 'ls') ? '`wc` işlədi, amma `ls` nəticəsi ona verilməyib. `ls | wc -l`.' : null, w: '`ls` siyahını yazdı, `wc -l` sətirləri saydı: 4.' },
          { q: 'Bir sətirdə `hesabat` qovluğunu yarat və **alındısa** içinə keç.', a: 'mkdir hesabat && cd hesabat', h: '"Alındısa" deməkdir: `&&`.', ok: c => at(c, 'hesabat') && c.sh.cwd === HOME + '/hesabat', d: c => at(c, 'hesabat') && c.sh.cwd === HOME ? 'Qovluq yarandı, amma içinə keçməmisən. İndi `cd hesabat` yaz.' : null, w: '`mkdir` xəta versəydi, `cd` işləməzdi. Bu, skriptdə səhv qovluqda iş görməyin qarşısını alır.' },
          { q: '`cat yoxdur.txt` xəta verəcək. Onu elə işlət ki, xəta mesajı **görünməsin**.', a: 'cat yoxdur.txt 2>/dev/null', h: 'Xəta kanalının nömrəsi 2-dir.', ok: c => tried(c, 'cat') && !c.res.err && !c.res.out && /2>\s*\/dev\/null/.test(c.line), d: c => /[^2&]>\s*\/dev\/null/.test(c.line) ? '`>` tək yazılanda 1-ci kanalı (adi nəticəni) yönəldir. Xəta 2-ci kanaldadır: `2>/dev/null`, arada boşluq olmadan.' : tried(c, 'cat') ? 'Xəta mesajı hələ də görünür. Sonuna `2>/dev/null` əlavə et.' : null, w: 'Fayl yenə tapılmadı, sadəcə mesaj ekrana çıxmadı. Layihə "təmiz nəticə" istədiyi üçün bunu tez-tez yazacaqsan.' }
        ]
      }
    ]
  };

  /* ================= 2. VPN və SSH ================= */
  const lab = vpn => {
    const srv = new Shell.Machine('srv-legacy');
    srv.file('/tmp/netice.txt', 'app.conf\nnotes.txt\n', { owner: 'student' });
    srv.file('/srv/app/app.conf', 'db_password=TEST\n', { mode: 0o666 });
    srv.file('/srv/app/index.html', '<h1>ACME</h1>\n', { mode: 0o644 });
    srv.file('/srv/app/upload.sh', '#!/bin/bash\necho ok\n', { mode: 0o777 });
    return { vpn: !!vpn, hosts: { [IP]: { machine: srv, keys: ['lab'] } } };
  };
  const OVPN = 'client\ndev tun\nproto udp\nremote vpn.example 1194\n# SIMULYASIYA\n';
  const KEY = '-----BEGIN OPENSSH PRIVATE KEY-----\nSIMULYASIYA-real-acar-deyil\n-----END OPENSSH PRIVATE KEY-----\n';
  const net = {
    id: 'vpn-ssh', title: 'VPN və SSH', sub: 'Serverə çatmaq',
    intro: `Laboratoriya maşınları qəsdən zəif qurulub, ona görə internetə açıq deyil. Onlara çatmaq üçün iki şey lazımdır:

1. **VPN** serverə gedən **yolu** açır.
2. **SSH** serverin **qapısını** açır.

Sıra vacibdir: əvvəl VPN, sonra SSH. Quiz-dən əvvəl ən çox bu mövzuya vaxt ayır.`,
    words: [['VPN', 'Kompüterinlə daxili şəbəkə arasında şifrələnmiş tunel.'], ['SSH', 'Uzaq kompüteri terminaldan təhlükəsiz idarə etmək üsulu. Standart portu 22-dir.'], ['IP ünvanı', 'Kompüterin şəbəkədəki ünvanı. Bu məşqdə `10.42.0.15`.'], ['cod', '`cod.hbtn.io`: laboratoriya maşınlarını və VPN faylını verən platforma.'], ['Sertifikat (.ovpn)', 'Sənin VPN-ə giriş faylın. Parol kimi qorunmalıdır.']],
    units: [
      {
        id: 'vpn', title: 'VPN-ə qoşulmaq', cmd: 'openvpn, ping',
        md: `Real laboratoriyada ardıcıllıq belədir:

1. \`cod.hbtn.io\` saytına gir və GitHub hesabını bağla (yalnız birinci dəfə).
2. OpenVPN-i qur: \`sudo apt update && sudo apt install openvpn\`
3. cod-da **VPN** bölməsində yaxın regionu seç, **Generate** bas, \`.ovpn\` faylını yüklə.
4. Qoşul: \`sudo openvpn --config fayl.ovpn\`
5. cod-da layihənin maşınını işə sal, IP ünvanını götür və \`ping\` ilə yoxla.

Uğurun əlaməti bu sətirdir: \`Initialization Sequence Completed\`. Həmin terminalı **bağlama**, bağlasan VPN kəsilir. Yeni pəncərə aç və orada işlə.

**Qayda:** \`.ovpn\` faylını heç kimə vermə və GitHub-a yükləmə. Onu alan şəxs şəbəkəyə sənin adınla girə bilər.`,
        setup: env((m, e) => { e.file('lab.ovpn', OVPN, 0o600); }, { shell: () => ({ net: lab(false) }) }),
        tasks: [
          { q: 'Əvvəl VPN **olmadan** yoxla: `10.42.0.15` serveri cavab verirmi?', a: 'ping ' + IP, h: '`ping` və IP ünvanı.', ok: c => tried(c, 'ping') && args(c, 'ping').includes(IP) && !c.sh.net.vpn, w: '`100% packet loss`: heç bir cavab gəlmədi. Server var, amma ora yol yoxdur.' },
          { q: '`lab.ovpn` faylı ilə VPN-ə qoşul.', a: 'sudo openvpn --config lab.ovpn', h: 'Şəbəkə interfeysi yaratmaq üçün root lazımdır, yəni əvvəldə `sudo`.', ok: c => c.sh.net.vpn, w: '`Initialization Sequence Completed`, tunel quruldu. Burada prompt dərhal qayıtdı, real terminalda isə bu pəncərə məşğul qalır.' },
          { q: 'İndi serveri yenidən `ping` et.', a: 'ping ' + IP, h: 'Eyni əmri təkrarla. Yuxarı ox düyməsi əvvəlki əmrləri gətirir.', ok: c => did(c, 'ping'), w: '`0% packet loss`. Artıq laboratoriya şəbəkəsinin içindəsən. Real həyatda VPN qoşulub, amma ping getmirsə, çox vaxt maşın işə salınmayıb və ya region səhv seçilib.' }
        ]
      },
      {
        id: 'keygen', title: 'SSH açar cütü yaratmaq', cmd: 'ssh-keygen',
        md: `Parolu təxmin etmək və ya oğurlamaq olur, ona görə SSH-də **açar cütü** işlənir.

| | Private key | Public key |
| --- | --- | --- |
| Fayl | \`id_ed25519\` | \`id_ed25519.pub\` |
| Bənzətmə | Açar | Qıfıl |
| Harada olur | Yalnız səndə | Girmək istədiyin hər serverdə |
| Paylaşmaq olar? | **Heç vaxt** | Bəli |

Girişdə server səndən sübut istəyir, kompüterin private key ilə cavabı **imzalayır**, server imzanı public key ilə yoxlayır. Açarın özü şəbəkə ilə getmir.

Public key-i iki yerə yapışdırmalısan: **intranet profilinə** və **cod-un SSH bölməsinə**. cod onu işə saldığın maşınlara özü qoyur.

**Passphrase** private key faylını diskdə şifrələyir. Laptop oğurlansa belə, açar işə yaramır.`,
        setup: env(() => {}),
        tasks: [
          { q: '`ed25519` növündə açar cütü yarat. Fayl yeri soruşulanda Enter bas, passphrase üçün uydurma bir söz yaz (**real parolunu yazma**).', a: ['ssh-keygen -t ed25519', '', 'test-soz', 'test-soz'], h: '`ssh-keygen -t ed25519`. `-t` açarın növüdür.', ok: c => !!at(c, '.ssh/id_ed25519'), d: c => at(c, '.ssh/id_rsa') ? 'Açar yarandı, amma növü başqadır. `-t ed25519` yaz.' : null, w: 'İki fayl yarandı. Passphrase yazılanda ekranda görünmür, bu normaldır.' },
          { q: 'Sayta yapışdıracağın **public** key-i ekrana çıxar.', a: 'cat ~/.ssh/id_ed25519.pub', h: 'Fayl `~/.ssh/` qovluğundadır və `.pub` ilə bitir.', ok: c => /^ssh-ed25519 /m.test(c.res.out) && !/PRIVATE/.test(c.res.out), d: c => /PRIVATE KEY/.test(c.res.out) ? '**Dayan!** Bu, private key-dir. Onu heç yerə yapışdırmaq olmaz. Lazım olan fayl `.pub` ilə bitir və mətni `ssh-ed25519` ilə başlayır.' : null, w: 'Düz sətir həmişə `ssh-ed25519` ilə başlayır. Yapışdırmazdan əvvəl bunu yoxla: ən çox edilən səhv private key-i yapışdırmaqdır.' }
        ]
      },
      {
        id: 'key-perm', title: 'Açarı qorumaq', cmd: 'chmod 600',
        md: `SSH çox ciddidir: private key-i başqa istifadəçilər də oxuya bilirsə, onu **ümumiyyətlə qəbul etmir** və \`UNPROTECTED PRIVATE KEY FILE\` xətası verir.

Həlli iki əmrdir (rəqəmlərin mənasını 4-cü mövzuda öyrənəcəksən):

- \`chmod 600 açar\`: faylı yalnız sən oxuyub yaza bilərsən
- \`chmod 700 ~/.ssh\`: qovluğa yalnız sən girə bilərsən

Açar sızıbsa, icazəni düzəltmək kömək etmir. Cütü sil, yenisini yarat və public key-i hər yerdə dəyiş.`,
        setup: env((m, e) => { e.dir('.ssh', 0o755); e.file('lab_key', KEY, 0o644, { keyId: 'lab' }); }, { shell: () => ({ net: lab(true), known: new Set([IP]) }) }),
        tasks: [
          { q: 'Açar indi hamıya açıqdır. Bu halda qoşulmağa çalış və xətanı oxu: `ssh -i lab_key student@10.42.0.15`', a: 'ssh -i lab_key student@' + IP, h: 'Əmri olduğu kimi yaz. `-i` hansı açarın işlədiləcəyini göstərir.', ok: c => c.res.issues.some(i => i.type === 'keyperm'), w: 'Xəta gözlənilən idi. `0644` o deməkdir ki, faylı hamı oxuya bilir, ona görə SSH açarı saymadı.' },
          { q: '`lab_key` faylını yalnız sahibinin oxuyub yaza bildiyi hala gətir.', a: 'chmod 600 lab_key', h: 'Yuxarıdakı iki əmrdən birincisi.', ok: c => mode(c, 'lab_key') === '600', d: diffMode('lab_key', '600'), w: '`rw-------`: yalnız sən.' },
          { q: 'Yenidən qoşul.', a: 'ssh -i lab_key student@' + IP, h: 'Birinci tapşırıqdakı əmri təkrarla.', ok: c => !!c.sh.remote, w: 'Prompt dəyişdi: `student@srv-legacy`. İndi əmrlər serverdə işləyir.' }
        ]
      },
      {
        id: 'ssh', title: 'Serverə qoşulmaq', cmd: 'ssh',
        md: `SSH iki cür işlənir:

| Yazılış | Nə olur |
| --- | --- |
| \`ssh student@IP\` | Serverə **girirsən**, çıxmaq üçün \`exit\` |
| \`ssh student@IP 'əmr'\` | Əmr serverdə işləyir, nəticə sənə qayıdır, **girmirsən** |

Layihə məhz ikincisini istəyir: 500 serverə bir-bir girmək olmur.

İlk qoşulanda SSH serverin "şəxsiyyət vəsiqəsini" (**fingerprint**) göstərib etibar edib-etmədiyini soruşur. Bu, xəta deyil. Tam \`yes\` yazırsan və o, \`~/.ssh/known_hosts\` faylında saxlanır. Sonra server birdən-birə dəyişsə, SSH səni ucadan xəbərdar edəcək.`,
        setup: env((m, e) => { e.dir('.ssh', 0o700); e.file('lab_key', KEY, 0o600, { keyId: 'lab' }); }, { shell: () => ({ net: lab(true) }) }),
        tasks: [
          { q: '`lab_key` açarı ilə `student` istifadəçisi kimi `10.42.0.15` serverinə qoşul.', a: ['ssh -i lab_key student@' + IP, 'yes'], h: 'Quruluş: `ssh -i açar istifadəçi@IP`. Sual çıxanda `yes` yaz.', ok: c => !!c.sh.remote, w: 'Promptdakı ad `srv-legacy` oldu. Harada olduğunu həmişə prompta baxıb bil: səhv kompüterdə əmr yazmaq real qəzaların tipik səbəbidir.' },
          { q: 'Serverdən çıx.', a: 'exit', h: 'Dörd hərfli əmr.', ok: c => !c.sh.remote && /closed/.test(c.res.out), w: 'Yenə öz kompüterindəsən (`lab`).' },
          { q: 'Serverə **girmədən** orada `id` əmrini işlət.', a: "ssh -i lab_key student@" + IP + " 'id'", h: 'Əmri ünvandan sonra dırnaqda yaz.', ok: c => c.res.trace.some(t => t.remote && t.name === 'id') && !c.sh.remote, d: c => c.sh.remote ? 'Serverə girmisən. `exit` ilə çıx, sonra əmri ünvandan sonra eyni sətirdə yaz.' : tried(c, 'id') ? '`id` öz kompüterində işlədi. Onu `ssh ... student@10.42.0.15` sətrinin sonuna, dırnaqda yaz.' : null, w: 'Nəticə serverdən gəldi, prompt isə dəyişmədi. Dırnaq bütün əmrin serverə getməsini təmin edir.' }
        ]
      },
      {
        id: 'scp', title: 'Fayl göndərmək və götürmək', cmd: 'scp',
        md: `\`scp\` SSH üzərindən işləyən \`cp\`-dir. Sıra yenə **nəyi**, sonra **hara**. Server tərəfi \`istifadəçi@IP:/yol\` kimi yazılır.

\`\`\`
scp -i lab_key audit.sh student@10.42.0.15:/tmp/     # səndən serverə
scp -i lab_key student@10.42.0.15:/tmp/a.txt .       # serverdən sənə
\`\`\`

Tək nöqtə "olduğum qovluq" deməkdir. Qovluq göndərmək üçün \`-r\` əlavə et.

**Tələ:** IP-dən sonrakı \`:\` unudulsa, xəta çıxmır. \`scp\` sadəcə öz kompüterində \`student@10.42.0.15\` adlı fayl yaradır.`,
        setup: env((m, e) => { e.dir('.ssh', 0o700); e.file('lab_key', KEY, 0o600, { keyId: 'lab' }); e.file('audit.sh', '#!/bin/bash\nfind "$1" -type f -perm -002 2>/dev/null\n', 0o755); }, { shell: () => ({ net: lab(true), known: new Set([IP]) }) }),
        tasks: [
          { q: '`audit.sh` faylını serverin `/tmp/` qovluğuna göndər (açar: `lab_key`).', a: 'scp -i lab_key audit.sh student@' + IP + ':/tmp/', h: '`scp -i açar fayl istifadəçi@IP:/tmp/`', ok: c => !!c.sh.net.hosts[IP].machine.walk('/tmp/audit.sh'), d: c => c.sh.net.hosts[IP].machine.walk('/home/student/audit.sh') ? 'Fayl serverə çatdı, amma ev qovluğuna düşdü. `:` işarəsindən sonra `/tmp/` yaz.' : null, w: '`100%` tam göndərildi deməkdir. Fayl icra icazəsini də özü ilə apardı.' },
          { q: 'Serverdəki `/tmp/netice.txt` faylını olduğun qovluğa götür.', a: 'scp -i lab_key student@' + IP + ':/tmp/netice.txt .', h: 'İndi server tərəfi birinci, `.` isə sonda yazılır.', ok: c => !!at(c, 'netice.txt'), w: 'Sıranı dəyişmək kifayət etdi: mənbə server, hədəf sənin qovluğun oldu.' }
        ]
      }
    ]
  };

  /* ================= 3. FAYL SİSTEMİ ================= */
  const fs = {
    id: 'fayl-sistemi', title: 'Fayl sistemi', sub: 'Nə harada yerləşir',
    intro: `Linux-da \`C:\` və \`D:\` diskləri yoxdur. Hər şey bir kökdən, \`/\` qovluğundan başlayır. Hansı qovluqda nə olduğunu bilsən, serverdə nəyi harada axtaracağını da bilirsən.`,
    words: [['root', 'Tam səlahiyyətli istifadəçi (UID 0). `/` qovluğuna da "root" deyilir, qarışdırma.'], ['Log', 'Sistemin gündəliyi: kim girib, nə vaxt, nə baş verib.'], ['Hash', 'Paroldan hesablanan, geri açılmayan iz. Sistem parolun özünü yox, onu saxlayır.']],
    units: [
      {
        id: 'fhs', title: 'Əsas qovluqlar', cmd: '/etc /var /home /usr',
        md: `| Qovluq | İçində nə var | Təhlükəsizlik baxımından |
| --- | --- | --- |
| \`/etc\` | Sistemin və proqramların ayarları | Parollar tez-tez burada unudulur |
| \`/var\` | Dəyişən məlumat, əsasən loglar | Hücumun izləri \`/var/log\`-dadır |
| \`/home\` | İstifadəçilərin şəxsi qovluqları | SSH açarları buradadır |
| \`/usr\` | Proqramlar (\`/usr/bin\`) | Yad SUID proqram gizlənə bilər |
| \`/tmp\` | Müvəqqəti fayllar | Hər kəs yaza bilir |
| \`/root\` | root-un ev qovluğu | Adi istifadəçi girməməlidir |

Yadda saxlamaq üçün: **etc** ayar, **var** dəyişən (variable), **usr** proqram.`,
        setup: env(() => {}),
        tasks: [
          { q: 'Kök qovluğun içinə bax.', a: 'ls /', h: 'Kök sadəcə `/` işarəsidir.', ok: c => did(c, 'ls') && /\betc\b/.test(c.res.out) && /\bvar\b/.test(c.res.out), w: 'Cədvəldəki qovluqların hamısı buradadır.' },
          { q: 'Bu serverdə kimlərin ev qovluğu var? Uyğun qovluğa bax.', a: 'ls /home', h: 'İstifadəçilərin şəxsi qovluqları harada idi?', ok: c => did(c, 'ls') && /\bali\b/.test(c.res.out), w: 'İki nəfər: `ali` və sən.' },
          { q: 'Giriş cəhdlərinin loguna bax: `/var/log/auth.log`', a: 'cat /var/log/auth.log', h: 'Faylın içini göstərən əmr: `cat`.', ok: c => /Failed password/.test(c.res.out), w: '`Failed password for root` sətirlərinə bax: kimsə root parolunu təxmin etməyə çalışıb. Real araşdırma məhz belə başlayır.' }
        ]
      },
      {
        id: 'passwd-shadow', title: 'İstifadəçilər və parollar', cmd: '/etc/passwd, /etc/shadow',
        md: `Adına baxmayaraq, \`/etc/passwd\` faylında parol **yoxdur**. Hər sətir bir istifadəçidir, hissələr \`:\` ilə ayrılır:

\`\`\`
student:x:1000:1000::/home/student:/bin/bash
\`\`\`

Soldan sağa: ad, parolun yeri (\`x\` = shadow faylındadır), **UID** (istifadəçinin nömrəsi), **GID** (qrupun nömrəsi), izah (burada boşdur), ev qovluğu, shell.

Parolların hash-ləri \`/etc/shadow\` faylındadır və onu yalnız root oxuya bilər. Adi istifadəçi oxuya bilirsə, bu, ciddi problemdir.`,
        setup: env(() => {}),
        tasks: [
          { q: 'İstifadəçilərin siyahısına bax: `/etc/passwd`', a: 'cat /etc/passwd', h: '`cat` və tam yol.', ok: c => /^root:x:0:0/m.test(c.res.out), w: 'root-un UID-si 0-dır. UID-si 0 olan **ikinci** istifadəçi görsən, bu, demək olar ki, həmişə təhlükə əlamətidir.' },
          { q: '`/etc/shadow` faylını **adi istifadəçi** kimi oxumağa çalış.', a: 'cat /etc/shadow', h: '`sudo` yazmadan cəhd et. Xəta gözlənilir.', ok: c => c.res.issues.some(i => i.type === 'eacces' && i.path === '/etc/shadow'), d: c => /SIMULYASIYA/.test(c.res.out) ? 'Bunu root kimi oxudun. Əvvəl `sudo` olmadan yoxla ki, fərqi görəsən.' : null, w: '`Permission denied`. Məhz belə olmalıdır. Hash-ləri ələ keçirən şəxs parolları öz kompüterində rahat-rahat sınaya bilərdi.' },
          { q: 'İndi eyni faylı root səlahiyyəti ilə oxu.', a: 'sudo cat /etc/shadow', h: '`sudo` əmrin əvvəlinə yazılır.', ok: c => /^root:\$y\$/m.test(c.res.out), w: '`sudo` yalnız həmin bir əmri root kimi işlətdi. Buradakı hash-lər uydurmadır.' }
        ]
      }
    ]
  };

  /* ================= 4. İCAZƏLƏR ================= */
  const perms = {
    id: 'icazeler', title: 'İcazələr', sub: 'Layihənin ürəyi',
    intro: `Hər faylın yanında üç sualın cavabı yazılıb: kim **oxuya**, kim **dəyişə**, kim **işə sala** bilər? Larry-nin səhvlərinin çoxu məhz burada idi. Bu mövzunu tələsmədən keç.`,
    words: [['User (u)', 'Faylın sahibi.'], ['Group (g)', 'Faylın aid olduğu qrupun üzvləri.'], ['Others (o)', 'Qalan hamı.'], ['Mode', 'İcazələrin rəqəmlə yazılışı, məsələn `640`.']],
    units: [
      {
        id: 'read-perm', title: 'İcazəni oxumaq', cmd: 'ls -l',
        md: `\`ls -l\` belə sətir göstərir:

\`\`\`
-rwxr-x--- 1 student devs 120 Dec 30 10:00 backup.sh
\`\`\`

Birinci işarə növdür (\`-\` fayl, \`d\` qovluq). Sonrakı 9 işarəni **üç-üç** böl:

| Sahibi (u) | Qrupu (g) | Qalanlar (o) |
| --- | --- | --- |
| \`rwx\` | \`r-x\` | \`---\` |
| hər şey | oxuyur, işə salır | heç nə |

\`r\` oxumaq, \`w\` yazmaq, \`x\` işə salmaq, \`-\` icazə yoxdur. Sonra sahibin (\`student\`) və qrupun (\`devs\`) adı gəlir.

Linux sənə yalnız **bir** üçlük tətbiq edir: sahibisənsə birincini, yox, qrupdasansa ikincini, heç biri deyilsə üçüncünü.`,
        setup: env((m, e) => { e.file('app.conf', 'db_password=TEST\n', 0o777, { group: 'devs' }); e.file('audit.sh', '#!/bin/bash\n', 0o644); e.file('qeyd.txt', 'salam\n', 0o640); e.dir('loglar', 0o750); }),
        tasks: [
          { q: 'Bu qovluqdakı faylların icazələrinə bax.', a: 'ls -l', h: '`-l` "long", yəni ətraflı siyahıdır.', ok: c => did(c, 'ls') && /rwxrwxrwx/.test(c.res.out), d: c => tried(c, 'ls') ? 'Yalnız adlar göründü. İcazələri görmək üçün `-l` seçimi lazımdır.' : null, w: '`app.conf` faylına bax: `rwxrwxrwx`. İçində parol var, amma onu hər kəs oxuya və dəyişə bilir. Bu, Larry-nin işidir.' },
          { q: '`app.conf` faylının icazəsini həm rəqəmlə, həm hərflə göstər. Bunun üçün `stat -c \'%a %A\'` işlənir.', a: "stat -c '%a %A' app.conf", h: 'Sonuna faylın adını əlavə et. `%a` rəqəm, `%A` hərfdir.', ok: c => /^777 -rwxrwxrwx/m.test(c.res.out), w: '`777` və `rwxrwxrwx` eyni şeydir. Rəqəmin haradan gəldiyi növbəti mövzudadır.' }
        ]
      },
      {
        id: 'octal', title: 'Rəqəmlə: chmod 640', cmd: 'chmod', calc: true,
        md: `Üç rəqəmi yadda saxla: **r = 4, w = 2, x = 1**. Hər üçlükdə olanları topla:

| Rəqəm | Hesab | Hərflə |
| --- | --- | --- |
| 7 | 4+2+1 | \`rwx\` |
| 6 | 4+2 | \`rw-\` |
| 5 | 4+1 | \`r-x\` |
| 4 | 4 | \`r--\` |
| 0 | | \`---\` |

Üç rəqəm yan-yana: sahibi, qrupu, qalanlar. \`640\` = \`rw-\` \`r--\` \`---\`.

Ən çox lazım olanlar: \`600\` parol və açar faylı, \`640\` konfiqurasiya, \`644\` adi fayl, \`755\` skript və qovluq. \`777\` isə demək olar ki, heç vaxt lazım deyil.

Aşağıdakı hesablayıcıda qutuları dəyiş və rəqəmin necə dəyişdiyinə bax.`,
        setup: env((m, e) => { e.file('app.conf', 'db_password=TEST\n', 0o777); e.file('index.html', '<h1>ACME</h1>\n', 0o666); e.file('audit.sh', '#!/bin/bash\necho "audit hazirdir"\n', 0o644); }),
        tasks: [
          { q: '`app.conf` faylında parol var. Onu yalnız **sahibi** oxuyub yaza bilsin, qalan heç kim.', a: 'chmod 600 app.conf', h: 'Sahibi: r+w = 4+2. Qrup: 0. Qalanlar: 0.', ok: c => mode(c, 'app.conf') === '600', d: diffMode('app.conf', '600', 'Sahibi oxuyur və yazır (4+2=6), digərləri heç nə (0).'), w: '`rw-------`. Digər istifadəçilər faylı aça bilmir.' },
          { q: '`index.html`: sahibi oxuyub yazsın, qrup və qalanlar **yalnız oxusun**.', a: 'chmod 644 index.html', h: 'Oxumaq 4-dür.', ok: c => mode(c, 'index.html') === '644', d: diffMode('index.html', '644', 'Sahibi 4+2=6, qrup 4, qalanlar 4.'), w: 'Sayt faylları üçün tipik icazə: hamı görür, yalnız sahibi dəyişir.' },
          { q: '`audit.sh`: sahibi hər şeyi etsin, qrup və qalanlar oxuyub **işə sala** bilsin.', a: 'chmod 755 audit.sh', h: 'Hər şey 4+2+1. Oxumaq və işə salmaq 4+1.', ok: c => mode(c, 'audit.sh') === '755', d: diffMode('audit.sh', '755', 'Sahibi 4+2+1=7, qrup 4+1=5, qalanlar 5.'), w: 'İndi skript işə düşür: `./audit.sh`' }
        ]
      },
      {
        id: 'symbolic', title: 'Hərflə: chmod o-w', cmd: 'chmod',
        md: `Hərflə yazılış üç hissədir, aralarında boşluq yoxdur:

| Kim | Nə etməli | İcazə |
| --- | --- | --- |
| \`u\` sahibi, \`g\` qrup, \`o\` qalanlar, \`a\` hamı | \`+\` əlavə et, \`-\` götür, \`=\` dəqiq bu olsun | \`r\` \`w\` \`x\` |

\`o-w\` = qalanlardan yazmanı götür. Vergüllə bir neçəsini yazmaq olar: \`u=rwx,go=rx\` (755 ilə eynidir).

**Fərq:** rəqəm bütün icazələri **yenidən yazır**, \`+\` və \`-\` isə yalnız dediyin biti dəyişir, qalanına toxunmur. Faylda nə olduğunu tam bilmirsənsə, hərflə yazmaq daha təhlükəsizdir.`,
        setup: env((m, e) => { e.file('audit.sh', '#!/bin/bash\necho ok\n', 0o644); e.file('hesabat.txt', 'gizli\n', 0o666); e.file('plan.txt', 'plan\n', 0o777); }),
        tasks: [
          { q: '`audit.sh` faylını **yalnız sahibi** işə sala bilsin. Digər icazələrə toxunma. Hərflə yaz.', a: 'chmod u+x audit.sh', h: 'Kim: `u`. Nə etməli: `+`. İcazə: `x`.', ok: c => mode(c, 'audit.sh') === '744' && /[ugoa+=-]/.test(args(c, 'chmod').split(' ')[0]), d: c => mode(c, 'audit.sh') === '755' ? '`+x` tək yazılanda **hamıya** icra icazəsi verir. Yalnız sahibi üçün `u+x` lazımdır. Artıq olanı götür: `chmod go-x audit.sh`' : mode(c, 'audit.sh') === '744' ? 'Nəticə düzdür, amma bu dəfə rəqəmsiz, hərflə yaz: `u+x`.' : diffMode('audit.sh', '744')(c), w: '`rwxr--r--`. Yalnız bir bit dəyişdi.' },
          { q: '`hesabat.txt` faylını qrup və qalanlar **dəyişə bilməsin**. Oxumaq qalsın.', a: 'chmod go-w hesabat.txt', h: 'Kim: `go`. Götür: `-`. Yazmaq: `w`.', ok: c => mode(c, 'hesabat.txt') === '644', d: diffMode('hesabat.txt', '644', 'Həm qrupdan, həm də qalanlardan `w` götürülməlidir.'), w: 'Bir əmrdə iki "kim": `go`. Oxuma icazəsinə toxunulmadı.' },
          { q: '`plan.txt`: `=` işlədərək sahibinə `rw`, qrupa `r`, qalanlara heç nə ver.', a: 'chmod u=rw,g=r,o= plan.txt', h: 'Üç hissəni vergüllə birləşdir, boşluqsuz. "Heç nə" üçün `o=` yaz.', ok: c => mode(c, 'plan.txt') === '640', d: diffMode('plan.txt', '640'), w: '`o=` boş qoyulanda bütün icazələr götürülür. Nəticə `640` ilə eynidir.' }
        ]
      },
      {
        id: 'dir-perm', title: 'Qovluqda icazələr başqadır', cmd: 'r w x qovluqda',
        md: `Eyni hərflər qovluqda başqa məna verir:

| | Faylda | Qovluqda |
| --- | --- | --- |
| \`r\` | içini oxumaq | içindəki **adları** görmək (\`ls\`) |
| \`w\` | içini dəyişmək | fayl **yaratmaq, silmək**, adını dəyişmək |
| \`x\` | işə salmaq | qovluğa **girmək** (\`cd\`) |

Buradan gözlənilməz nəticə çıxır: faylı silmək üçün faylın yox, onun olduğu **qovluğun** \`w\` və \`x\` icazəsi lazımdır.

Qovluğa \`x\` verməsən, \`r\` olsa belə, içindəki fayllar açılmır. Ona görə qovluqlar adətən \`755\` və ya \`750\` olur, \`644\` yox.`,
        setup: env((m, e) => { e.file('qutu/a.txt', 'silmeye calis\n', 0o666); e.dir('qutu', 0o555); }),
        tasks: [
          { q: '`qutu/a.txt` faylı `666`-dır, yəni hamı yaza bilir. Onu silməyə çalış.', a: 'rm qutu/a.txt', h: '`rm` və faylın yolu. Xəta gözlənilir.', ok: c => c.res.issues.some(i => i.type === 'eacces' && i.cmd === 'rm'), w: 'Fayl açıq olsa da silinmədi, çünki `qutu` qovluğu `r-xr-xr-x`-dir: `w` yoxdur.' },
          { q: 'Qovluğun **özünün** icazəsinə bax (içinə yox).', a: 'ls -ld qutu', h: '`ls -l` əmrinə `-d` (directory) əlavə et.', ok: c => /^dr-xr-xr-x.*qutu/m.test(c.res.out), d: c => did(c, 'ls') ? 'Qovluğun **içi** göründü. Qovluğun özünü görmək üçün `-d` də lazımdır: `ls -ld qutu`' : null, w: 'Əvvəldəki `d` qovluq olduğunu göstərir. Heç bir üçlükdə `w` yoxdur.' },
          { q: 'Sahibinə qovluqda yazma icazəsi ver.', a: 'chmod u+w qutu', h: 'Fayla yox, `qutu` qovluğuna.', ok: c => at(c, 'qutu') && (at(c, 'qutu').mode & 0o200) !== 0, d: c => tried(c, 'chmod') && /a\.txt/.test(args(c, 'chmod')) ? 'Faylın icazəsini dəyişdin. Silmək üçün isə **qovluğun** icazəsi vacibdir: `chmod u+w qutu`' : null, w: 'Qovluq indi `rwxr-xr-x`.' },
          { q: 'İndi faylı sil.', a: 'rm qutu/a.txt', h: 'Birinci tapşırıqdakı əmr.', ok: c => at(c, 'qutu') && !at(c, 'qutu/a.txt'), w: 'Silindi. Yadda saxla: silmək qovluğun işidir.' }
        ]
      },
      {
        id: 'chown', title: 'Sahibi dəyişmək', cmd: 'chown',
        md: `Bəzən problem icazədə yox, **sahibdədir**. "Proqram yaza bilmir, 777 verək" Larry-nin həllidir. Düzgün həll: faylı lazım olan sahibə və ya qrupa ver, icazə dar qalsın.

\`\`\`
sudo chown sahib fayl          # yalnız sahib
sudo chown sahib:qrup fayl     # sahib və qrup
sudo chown :qrup fayl          # yalnız qrup
\`\`\`

Sahibi yalnız root dəyişə bilər, ona görə \`sudo\` lazımdır.`,
        setup: env((m, e) => { e.file('app.conf', 'port=80\n', 0o777); e.file('hesabat.txt', 'x\n', 0o640); }),
        tasks: [
          { q: '`app.conf` faylının sahibi `root`, qrupu `devs` olsun.', a: 'sudo chown root:devs app.conf', h: '`sudo chown sahib:qrup fayl`', ok: c => at(c, 'app.conf').owner === 'root' && at(c, 'app.conf').group === 'devs', d: c => tried(c, 'chown') ? `İndi sahibi \`${at(c, 'app.conf').owner}\`, qrupu \`${at(c, 'app.conf').group}\`. Lazım olan \`root:devs\`.` : null, w: 'Sən `devs` qrupundasan, yəni indi sənə **ikinci** üçlük tətbiq olunur.' },
          { q: 'İndi icazəni elə qur: sahibi oxuyub yazsın, qrup yalnız oxusun, qalanlar heç nə.', a: 'sudo chmod 640 app.conf', h: 'Sahibi artıq sən deyilsən, ona görə `chmod` da `sudo` istəyir.', ok: c => mode(c, 'app.conf') === '640', d: diffMode('app.conf', '640'), w: 'Komanda oxuya bilir, yad adam yox. `777`-nin düzgün əvəzi budur: qrup + `640`.' }
        ]
      }
    ]
  };

  /* ================= 5. XÜSUSİ BİTLƏR ================= */
  const special = {
    id: 'xususi-bitler', title: 'Xüsusi bitlər', sub: 'SUID, SGID, Sticky',
    intro: `Adi \`rwx\`-dən əlavə üç xüsusi bit var. Onlar dördüncü, ən qabaqdakı rəqəmlə yazılır:

| Bit | Rəqəm | Harada görünür | Qısaca |
| --- | --- | --- | --- |
| SUID | 4 | \`rwsr-xr-x\` | proqram **sahibi kimi** işləyir |
| SGID | 2 | \`rwxr-sr-x\` | qovluqda yeni fayllar **qovluğun qrupunu** alır |
| Sticky | 1 | \`rwxrwxrwt\` | qovluqda yalnız **öz faylını** silə bilərsən |

Məsələn, \`4755\` = SUID + \`755\`. Böyük \`S\` və ya \`T\` görsən, bit var, amma altındakı \`x\` yoxdur, yəni çox güman ki, səhv qurulub.`,
    words: [['Binar fayl', 'Maşın kodundan ibarət hazır proqram (`/usr/bin/passwd` kimi). Mətn skripti deyil.'], ['Privilege escalation', 'Adi istifadəçinin root səlahiyyəti qazanması.']],
    units: [
      {
        id: 'suid', title: 'SUID və niyə təhlükəlidir', cmd: 'chmod u-s',
        md: `Adətən proqram **onu işə salanın** səlahiyyəti ilə işləyir. SUID biti olanda isə **faylın sahibinin** səlahiyyəti ilə işləyir.

Bu, bəzən lazımdır: \`passwd\` əmri parolu dəyişmək üçün \`/etc/shadow\` faylına yazmalıdır, ora isə yalnız root yaza bilir. Ona görə \`passwd\` root-a məxsusdur və SUID-lidir.

Amma SUID təsadüfi proqrama qoyulsa, hər kəs onun vasitəsilə root kimi iş görə bilər. Larry "backup işləmirdi" deyə məhz bunu edib. İndi öz gözünlə görəcəksən.

Shell **skriptlərində** (\`#!\` ilə başlayan) Linux SUID-i nəzərə almır, yalnız binar proqramlarda işləyir.`,
        setup: env((m, e) => { m.file('/opt/backup', '\x7fELF\0\0cat', { mode: 0o4755, prog: 'cat', size: 35000 }); }),
        tasks: [
          { q: 'Normal SUID nümunəsinə bax: `/usr/bin/passwd` faylının icazələrini göstər.', a: 'ls -l /usr/bin/passwd', h: '`ls -l` və tam yol.', ok: c => /rwsr-xr-x.*passwd/.test(c.res.out), w: '`x` əvəzinə `s` var: SUID. Sahibi `root`. Bu proqramda normaldır.' },
          { q: '`/opt/backup` Larry-nin proqramıdır (əslində `cat`-ın nüsxəsi). Onunla `/etc/shadow` faylını oxumağa çalış, **sudo-suz**.', a: '/opt/backup /etc/shadow', h: 'Proqramın tam yolu, sonra faylın yolu.', ok: c => /^root:\$y\$/m.test(c.res.out) && !tried(c, 'sudo'), d: c => tried(c, 'sudo') ? '`sudo` lazım deyil, problem də məhz budur. Onsuz yoxla.' : null, w: 'Parol hash-ləri açıldı! Sən adi istifadəçisən, amma proqram root kimi işlədi. Real serverdə bu, **privilege escalation** deməkdir.' },
          { q: '`/opt` qovluğunda SUID biti olan faylları tap.', a: 'find /opt -perm -4000', h: '`find harada -perm -4000`. 4000 SUID bitidir.', ok: c => tried(c, 'find') && listed(c, ['/opt/backup']), d: diffList('find', ['/opt/backup'], (c) => /-perm 4000/.test(args(c, 'find')) ? '`-perm 4000` icazəsi **dəqiq** 4000 olanı axtarır, bizdəki isə 4755-dir. Əvvəlinə `-` qoy: `-perm -4000`.' : ''), w: 'Real serverdə bunu `/` üzərində işlədib siyahını təmiz sistemlə müqayisə edirlər.' },
          { q: 'SUID bitini `/opt/backup` faylından götür.', a: 'sudo chmod u-s /opt/backup', h: 'Hərflə: sahibindən (`u`) `s` götür. Faylın sahibi root-dur.', ok: c => at(c, '/opt/backup') && !(at(c, '/opt/backup').mode & 0o4000), d: diffMode('/opt/backup', '755'), w: 'Yalnız SUID getdi, proqram qalır. İstəsən, 2-ci tapşırığın əmrini təkrarla: indi `Permission denied` çıxacaq.' }
        ]
      },
      {
        id: 'sgid', title: 'SGID: komanda qovluğu', cmd: 'chmod g+s',
        md: `Sən fayl yaradanda onun qrupu sənin əsas qrupun olur (\`student\`). Ortaq qovluqda bu problemdir: komanda yoldaşların faylı aça bilmir.

Qovluğa SGID qoyanda içində yaranan hər yeni fayl **qovluğun qrupunu** alır.

Faylda isə SGID SUID-ə bənzəyir: proqram faylın **qrupunun** səlahiyyəti ilə işləyir.

**Tələ:** qovluqda \`chmod 755\` SGID-i silmir. Silmək üçün açıq yazmalısan: \`chmod g-s qovluq\``,
        setup: env((m, e) => { m.dir('/srv/komanda', { mode: 0o775, group: 'devs' }); }),
        tasks: [
          { q: '`/srv/komanda` qovluğuna SGID biti qoy (sahibi root-dur).', a: 'sudo chmod g+s /srv/komanda', h: 'SUID `u+s` idi. SGID qrup üçündür.', ok: c => !!(at(c, '/srv/komanda').mode & 0o2000), d: diffMode('/srv/komanda', '2775', 'SGID-in rəqəmi 2-dir, qrup üçün `g+s`.'), w: 'İndi mode `2775`-dir.' },
          { q: 'Qovluqda `plan.txt` adlı boş fayl yarat.', a: 'touch /srv/komanda/plan.txt', h: 'Boş fayl yaradan əmr: `touch`.', ok: c => !!at(c, '/srv/komanda/plan.txt'), w: 'Fayl yarandı. İndi qrupuna baxaq.' },
          { q: 'Yaranan faylın qrupuna bax.', a: 'ls -l /srv/komanda', h: 'Ətraflı siyahı.', ok: c => /devs.*plan\.txt/.test(c.res.out), d: c => did(c, 'ls') ? 'Qrupu görmək üçün `-l` lazımdır.' : null, w: 'Qrup `student` yox, `devs` oldu. Bunu SGID etdi.' }
        ]
      },
      {
        id: 'sticky', title: 'Sticky bit: ortaq qovluq', cmd: 'chmod +t',
        md: `\`/tmp\` qovluğuna hamı yaza bilir. Əvvəlki bölmədən bilirsən ki, qovluqda \`w\` varsa, içindəki **hər** faylı silmək olar, başqasınınkını da.

Sticky bit bunun qarşısını alır: belə qovluqda faylı yalnız **öz sahibi**, qovluğun sahibi və ya root silə bilər. Ona görə \`/tmp\` \`777\` yox, \`1777\`-dir.`,
        setup: env((m, e) => { m.dir('/srv/ortaq', { mode: 0o777 }); m.file('/srv/ortaq/ali1.txt', 'Əlinin faylı\n', { owner: 'ali', mode: 0o666 }); m.file('/srv/ortaq/ali2.txt', 'Əlinin faylı\n', { owner: 'ali', mode: 0o666 }); }),
        tasks: [
          { q: '`/tmp` qovluğunun özünün icazəsinə bax.', a: 'ls -ld /tmp', h: 'Qovluğun özü üçün `-ld`.', ok: c => /drwxrwxrwt/.test(c.res.out), w: 'Sondakı `t` sticky bitdir.' },
          { q: '`/srv/ortaq` qovluğunda sticky bit yoxdur. Əlinin `ali1.txt` faylını sil.', a: 'rm /srv/ortaq/ali1.txt', h: 'Adi `rm`.', ok: c => !at(c, '/srv/ortaq/ali1.txt'), w: 'Başqasının faylını sildin və heç nə mane olmadı. Bunu düzəldək.' },
          { q: '`/srv/ortaq` qovluğuna sticky bit qoy.', a: 'sudo chmod +t /srv/ortaq', h: '`+t` və ya `1777`. Sahibi root-dur.', ok: c => !!(at(c, '/srv/ortaq').mode & 0o1000), d: diffMode('/srv/ortaq', '1777'), w: 'İndi `drwxrwxrwt`, `/tmp` kimi.' },
          { q: 'İndi `ali2.txt` faylını silməyə çalış.', a: 'rm /srv/ortaq/ali2.txt', h: 'Bu dəfə xəta gözlənilir.', ok: c => c.res.issues.some(i => i.type === 'sticky'), w: '`Operation not permitted`. Hamı yaza bilir, amma yalnız öz faylını silə bilir.' }
        ]
      }
    ]
  };

  /* ================= 6. FIND ================= */
  const srvFiles = e => {
    e.file('server/app.conf', 'db_password=TEST\n', 0o777); e.file('server/web.conf', 'port=80\n', 0o644, { days: 40 });
    e.file('server/index.html', '<h1>x</h1>\n', 0o666); e.file('server/backup.tar', 'x', 0o600, { size: 5 * 1048576, days: 90 });
    e.file('server/logs/access.log', 'GET /\n', 0o644, { size: 2 * 1048576 }); e.file('server/logs/old.log', 'x\n', 0o644, { days: 200 });
    e.file('server/run.sh', '#!/bin/bash\n', 0o755, { days: 10 });
  };
  const findU = {
    id: 'find', title: 'find', sub: 'Faylı xüsusiyyətinə görə tapmaq',
    intro: `Serverdə yüz minlərlə fayl olur. \`find\` onları ada, ölçüyə, vaxta və icazəyə görə seçir. Audit skriptlərinin çoxu bir \`find\` əmridir.

Quruluşu həmişə eynidir: **harada**, **hansı şərtlə**, **nə etməli**.`,
    words: [['Şərt', '`-type`, `-name` kimi hissələr. Yan-yana yazılanda hamısı ödənməlidir.'], ['Rekursiv', 'Qovluğun içindəki qovluqlara da girərək. `find` həmişə belə işləyir.']],
    units: [
      {
        id: 'find-name', title: 'Növə və ada görə', cmd: '-type, -name',
        md: `\`\`\`
find server -type f -name "*.conf"
\`\`\`

- \`server\`: harada axtarmalı (\`.\` olduğun qovluq, \`/\` bütün sistem)
- \`-type f\`: yalnız fayl (\`d\` olsa yalnız qovluq)
- \`-name "*.conf"\`: adı \`.conf\` ilə bitən. \`*\` istənilən simvollar deməkdir

\`!\` şərti tərsinə çevirir: \`! -name "*.log"\`. Şablonu həmişə **dırnaqda** yaz, yoxsa shell onu \`find\`-dan əvvəl özü açır.`,
        setup: env((m, e) => srvFiles(e)),
        tasks: [
          { q: '`server` qovluğundakı bütün **qovluqları** tap.', a: 'find server -type d', h: 'directory: `d`.', ok: c => tried(c, 'find') && listed(c, ['server', 'server/logs']), d: diffList('find', ['server', 'server/logs']), w: '`find` başlanğıc qovluğun özünü də sayır.' },
          { q: '`server` içində adı `.conf` ilə bitən **faylları** tap.', a: 'find server -type f -name "*.conf"', h: 'İki şərt: `-type f` və `-name "*.conf"`.', ok: c => tried(c, 'find') && listed(c, ['server/app.conf', 'server/web.conf']), d: diffList('find', ['server/app.conf', 'server/web.conf'], c => /-name \.conf/.test(args(c, 'find')) ? '`-name ".conf"` adı tam olaraq `.conf` olan faylı axtarır. Əvvəlinə `*` lazımdır.' : ''), w: 'İki şərt yan-yana durub, yəni hər ikisi ödənməlidir.' },
          { q: '`server/logs` içində bütün `.log` fayllarını tap.', a: 'find server/logs -type f -name "*.log"', h: 'Eyni quruluş, başqa yer və başqa şablon.', ok: c => tried(c, 'find') && listed(c, ['server/logs/access.log', 'server/logs/old.log']), d: diffList('find', ['server/logs/access.log', 'server/logs/old.log']), w: 'Axtarış yerini daraltmaq həm sürətlidir, həm də nəticə təmiz olur.' }
        ]
      },
      {
        id: 'find-size', title: 'Ölçüyə və vaxta görə', cmd: '-size, -mtime',
        md: `Rəqəmin əvvəlindəki işarə vacibdir: \`+\` **çox**, \`-\` **az**, işarəsiz isə **dəqiq**.

| Şərt | Nə tapır |
| --- | --- |
| \`-size +1M\` | 1 MB-dan böyük (\`k\` KB, \`M\` MB, \`G\` GB, \`c\` bayt) |
| \`-mtime -1\` | son 24 saatda dəyişmiş |
| \`-mtime +30\` | 30 gündən çox əvvəl dəyişmiş |
| \`-mmin -10\` | son 10 dəqiqədə dəyişmiş |

Araşdırmada \`-mtime -1\` çox faydalıdır: "hücumdan bəri nə dəyişib?"

**Tələ:** \`find\` ölçünü yuxarı yuvarlaqlaşdırır. \`-size -1M\` yalnız **boş** faylları tapır, 500 baytlıq fayl 1M sayılır. Baytla yaz: \`-size -1048576c\`.`,
        setup: env((m, e) => srvFiles(e)),
        tasks: [
          { q: '`server` içində 1 MB-dan **böyük** faylları tap.', a: 'find server -type f -size +1M', h: '`-size`, sonra `+`, rəqəm və böyük `M`.', ok: c => tried(c, 'find') && listed(c, ['server/backup.tar', 'server/logs/access.log']), d: diffList('find', ['server/backup.tar', 'server/logs/access.log'], c => /-size 1M/.test(args(c, 'find')) ? 'İşarəsiz `1M` "dəqiq 1M" deməkdir. "Böyük" üçün `+1M`.' : ''), w: 'Gözlənilməz böyük fayl diskin dolmasının və ya oğurlanmaq üçün yığılmış məlumatın izi ola bilər.' },
          { q: '`server` içində **30 gündən çox** əvvəl dəyişmiş faylları tap.', a: 'find server -type f -mtime +30', h: '`-mtime` və `+30`.', ok: c => tried(c, 'find') && listed(c, ['server/web.conf', 'server/backup.tar', 'server/logs/old.log']), d: diffList('find', ['server/web.conf', 'server/backup.tar', 'server/logs/old.log'], c => /-mtime -30/.test(args(c, 'find')) ? '`-30` son 30 gün deməkdir. Köhnələr üçün `+30`.' : ''), w: 'Köhnə, unudulmuş ehtiyat nüsxələri belə tapılır.' },
          { q: '`server` içində **son 24 saatda** dəyişmiş faylları tap.', a: 'find server -type f -mtime -1', h: '1 gündən az: `-1`.', ok: c => tried(c, 'find') && listed(c, ['server/app.conf', 'server/index.html', 'server/logs/access.log']), d: diffList('find', ['server/app.conf', 'server/index.html', 'server/logs/access.log'], c => /-mtime \+?1/.test(args(c, 'find')) ? '"Son 24 saat" bir gündən **az** deməkdir: `-1`.' : ''), w: 'Təhlükəsizlik hadisəsindən sonra verilən ilk sual məhz budur.' }
        ]
      },
      {
        id: 'find-perm', title: 'İcazəyə görə', cmd: '-perm',
        md: `Bu, layihənin ən vacib və ən çox qarışdırılan hissəsidir. Üç yazılış var:

| Yazılış | Mənası | Nəyi tapır |
| --- | --- | --- |
| \`-perm 777\` | **dəqiq** 777 | yalnız 777 olanı |
| \`-perm -002\` | bu bitlərin **hamısı** var | qalanların yaza bildiyi hər faylı |
| \`-perm /111\` | bu bitlərdən **ən azı biri** var | kiminsə işə sala bildiyi hər faylı |

\`002\` haradan gəlir? Üçüncü rəqəm qalanlardır, \`2\` isə yazmaq. Yəni "qalanlarda \`w\` var".

\`-perm 777\` axtarışı \`666\` olan faylı **görmür**, halbuki ora da hər kəs yaza bilir. Ona görə auditdə \`-perm -002\` daha etibarlıdır.`,
        setup: env((m, e) => { srvFiles(e); m.file(HOME + '/server/helper', '\x7fELF\0\0cat', { mode: 0o4755, prog: 'cat', size: 35000 }); }),
        tasks: [
          { q: '`server` içində icazəsi **dəqiq 777** olan faylları tap.', a: 'find server -type f -perm 777', h: '`-perm` və rəqəm, işarəsiz.', ok: c => tried(c, 'find') && listed(c, ['server/app.conf']), d: diffList('find', ['server/app.conf']), w: 'Bir fayl çıxdı. Amma başqa təhlükəli fayl da var, onu bu yazılış görmür.' },
          { q: 'İndi **hər kəsin yaza bildiyi** bütün faylları tap.', a: 'find server -type f -perm -002', h: 'Qalanların yazma biti `002`, əvvəlində `-`.', ok: c => tried(c, 'find') && listed(c, ['server/app.conf', 'server/index.html']), d: diffList('find', ['server/app.conf', 'server/index.html'], (c, miss, extra) => /-perm 777/.test(args(c, 'find')) ? '`index.html` faylı `666`-dır. `-perm 777` yalnız dəqiq 777 olanı tapır, ona görə bu faylı qaçırdın.' : /-perm 0?002/.test(args(c, 'find')) ? 'İşarəsiz `002` icazəsi dəqiq `002` olanı axtarır. Əvvəlinə `-` qoy.' : /-perm -222/.test(args(c, 'find')) ? '`-222` həm sahibin, həm qrupun, həm qalanların yazmasını tələb edir. Bizə yalnız qalanlar lazımdır: `-002`.' : ''), w: '`index.html` (666) da çıxdı. Qovluqları istisna etmək üçün `-type f` də vacibdir.' },
          { q: '`server` içində **SUID** biti olan faylları tap.', a: 'find server -type f -perm -4000', h: 'SUID-in rəqəmi 4-dür və ən qabaqda yazılır.', ok: c => tried(c, 'find') && listed(c, ['server/helper']), d: diffList('find', ['server/helper'], c => /-perm 4000/.test(args(c, 'find')) ? '`helper` faylı `4755`-dir, dəqiq `4000` deyil. `-4000` yaz.' : ''), w: 'Köhnə məqalələrdəki `-perm +4000` artıq işləmir, yerinə `-4000` və ya `/4000` yaz.' }
        ]
      },
      {
        id: 'find-exec', title: 'Tapdığını düzəltmək', cmd: '-exec',
        md: `\`-exec\` tapılan fayllar üzərində başqa əmr işlədir:

\`\`\`
find server -type f -perm -002 -exec chmod o-w {} +
\`\`\`

\`{}\` tapılan faylların yeridir, \`+\` isə əmrin sonu. (\`+\` əvəzinə \`\\;\` yazsan, əmr hər fayl üçün ayrıca işləyir.)

**Qayda:** əvvəl \`-exec\` olmadan işlət və siyahıya bax. Yalnız siyahı düzdürsə, düzəlişi əlavə et. \`-delete\` ilə xüsusilə ehtiyatlı ol, silinən geri qayıtmır.`,
        setup: env((m, e) => { srvFiles(e); e.file('server/a.tmp', 'x\n'); e.file('server/logs/b.tmp', 'x\n'); }),
        tasks: [
          { q: 'Hər kəsin yaza bildiyi faylları tap və qalanlardan yazma icazəsini götür (`o-w`).', a: 'find server -type f -perm -002 -exec chmod o-w {} +', h: 'Əvvəlki mövzudakı `find`, sonra `-exec chmod o-w {} +`.', ok: c => mode(c, 'server/app.conf') === '775' && mode(c, 'server/index.html') === '664', d: c => !tried(c, 'find') ? 'Bu dəfə faylları bir-bir yazma, `find ... -exec` işlət.' : !tried(c, 'chmod') ? `Siyahı ${lines(c).length ? 'çıxdı, baxmaq düzgün addımdır' : 'boş çıxdı'}. İndi sonuna \`-exec chmod o-w {} +\` əlavə et.` : `Alınan: \`app.conf\` ${mode(c, 'server/app.conf')}, \`index.html\` ${mode(c, 'server/index.html')}. Olmalı: 775 və 664, yəni yalnız son rəqəmdən 2 çıxılmalı idi.`, w: 'Bir əmr bütün faylları düzəltdi. Yalnız qalanların `w` biti getdi, digər icazələr yerindədir.' },
          { q: 'Yoxla: eyni axtarış indi **boş** qayıtmalıdır.', a: 'find server -type f -perm -002', h: '`-exec` hissəsi olmadan.', ok: c => tried(c, 'find') && /-002|o=w|o\+w/.test(args(c, 'find')) && !tried(c, 'chmod') && !c.res.out && !c.res.err, w: 'Boş nəticə = problem qalmayıb. Düzəlişdən sonra eyni auditi təkrarlamaq peşəkar vərdişdir.' },
          { q: '`server` içindəki bütün `.tmp` fayllarını sil.', a: 'find server -type f -name "*.tmp" -delete', h: 'Əvvəl siyahıya bax, sonra sonuna `-delete` əlavə et.', ok: c => at(c, 'server') && !at(c, 'server/a.tmp') && !at(c, 'server/logs/b.tmp') && !!at(c, 'server/app.conf'), d: c => !at(c, 'server') || !at(c, 'server/app.conf') ? 'Lazım olandan çoxu silindi! `-delete` həmişə **sonda** yazılır, əvvəldə yazılsa şərtlər yoxlanmadan silir. "Yenidən başla" ilə bərpa et.' : tried(c, 'find') && /-name \*\.tmp/.test(args(c, 'find')) ? 'Siyahı düzdür. İndi eyni əmrin sonuna `-delete` əlavə et.' : null, w: '`-delete` yalnız şərtə uyğun gələnləri sildi.' }
        ]
      }
    ]
  };

  /* ================= 7. GREP ================= */
  const grepU = {
    id: 'grep', title: 'grep və regex', sub: 'Faylın içində axtarmaq',
    intro: `\`find\` faylı tapır, \`grep\` isə faylın **içində** mətni. Larry-nin "haradasa" saxladığı parolu məhz \`grep\` tapacaq.`,
    words: [['Şablon (pattern)', 'Axtardığın mətn və ya qayda.'], ['Regex', 'Dəqiq sözü yox, **görünüşü** təsvir edən yazılış: "üç rəqəm", "sətrin əvvəlində".']],
    units: [
      {
        id: 'grep-basic', title: 'Sözü tapmaq', cmd: 'grep -rin',
        md: `\`\`\`
grep "password" app.conf      # bir faylda
grep -r "password" server     # qovluqdakı bütün fayllarda
\`\`\`

| Seçim | Nə edir |
| --- | --- |
| \`-r\` | qovluğun içində axtarır |
| \`-i\` | böyük-kiçik hərfə baxmır |
| \`-n\` | sətrin nömrəsini göstərir |
| \`-l\` | yalnız faylın adını göstərir |
| \`-v\` | uyğun **gəlməyən** sətirləri göstərir |
| \`-I\` | proqram (binar) fayllarını keçir |

Seçimləri birləşdirmək olar: \`-rin\` = \`-r -i -n\`.`,
        setup: env((m, e) => {
          e.file('server/app.conf', 'host=localhost\ndb_password=TEST123\nport=5432\n'); e.file('server/web.conf', 'port=80\n');
          e.file('server/qeydler/larry.txt', 'sabah gorus var\nPassword: larry-test\n'); e.file('server/index.html', '<h1>ACME</h1>\n');
        }),
        tasks: [
          { q: '`server/app.conf` faylında `password` sözünü sətir nömrəsi ilə tap.', a: 'grep -n "password" server/app.conf', h: 'Nömrə üçün `-n`.', ok: c => tried(c, 'grep') && /(^|:)2:db_password/m.test(c.res.out), d: c => /db_password/.test(c.res.out) ? 'Söz tapıldı, amma sətir nömrəsi yoxdur. `-n` əlavə et.' : null, w: '`2:` ikinci sətir deməkdir.' },
          { q: '`server` qovluğundakı **bütün** fayllarda `password` axtar, böyük-kiçik hərfə baxma.', a: 'grep -ri "password" server', h: 'İki seçim lazımdır: qovluq üçün `-r`, hərf üçün `-i`.', ok: c => tried(c, 'grep') && /app\.conf/.test(c.res.out) && /larry\.txt/.test(c.res.out), d: c => tried(c, 'grep') && /app\.conf/.test(c.res.out) ? '`larry.txt` çatmır. Orada söz böyük hərflə yazılıb: `Password`. `-i` əlavə et.' : null, w: '`-i` olmasaydı, Larry-nin qeydi gözdən qaçardı.' },
          { q: 'Eyni axtarış, amma yalnız **fayl adlarını** göstər.', a: 'grep -ril "password" server', h: '`-l` (list) əlavə et.', ok: c => tried(c, 'grep') && listed(c, ['server/app.conf', 'server/qeydler/larry.txt']), d: diffList('grep', ['server/app.conf', 'server/qeydler/larry.txt'], c => /password|Password/.test(c.res.out) ? 'Sətirlərin özü də çıxır. Yalnız ad üçün `-l` lazımdır.' : ''), w: 'Bu siyahını hesabata yazmaq olar: parolların özü ekrana çıxmır.' }
        ]
      },
      {
        id: 'regex', title: 'Regex: şablonla axtarmaq', cmd: 'grep -E',
        md: `Regex mətnin **görünüşünü** təsvir edir. \`-E\` geniş yazılışı açır.

| İşarə | Mənası | Nümunə |
| --- | --- | --- |
| \`^\` | sətrin əvvəli | \`^root\` |
| \`$\` | sətrin sonu | \`bash$\` |
| \`.\` | istənilən bir simvol | \`r..t\` |
| \`[0-9]\` | bir rəqəm | \`[0-9]\` |
| \`[^:]\` | \`:\` **olmayan** simvol | \`[^:]*\` |
| \`*\` | 0 və ya daha çox | \`ab*\` |
| \`+\` | 1 və ya daha çox | \`[0-9]+\` |
| \`{1,3}\` | 1-dən 3-ə qədər | \`[0-9]{1,3}\` |
| \`a\\|b\` | ya a, ya b | \`^(root\\|ali)\` |

Adi nöqtəni axtarmaq üçün qarşısına \`\\\` qoy: \`\\.\` Şablonu **tək dırnaqda** yaz ki, shell \`$\` və \`*\` işarələrinə toxunmasın.

IP üçün hazır şablon: \`([0-9]{1,3}\\.){3}[0-9]{1,3}\`. Oxunuşu: "1-3 rəqəm və nöqtə", bu üç dəfə, sonra yenə 1-3 rəqəm.`,
        setup: env((m, e) => {
          e.file('users.txt', 'root:x:0:0\nstudent:x:1000:1000\nali:x:1001:1001\nbackdoor:x:0:1002\nrootless:x:1003:1003\n');
          e.file('sshd.conf', '# SSH ayarlari\n\nPort 22\n# kohne\nPermitRootLogin yes\n\n');
          e.file('auth.log', 'Failed password from 203.0.113.7 port 50122\nAccepted key from 198.51.100.4 port 40210\nserver started v2.6\n');
        }),
        tasks: [
          { q: '`users.txt` faylında `root` sözü ilə **başlayan** sətirləri tap.', a: "grep '^root' users.txt", h: 'Sətrin əvvəli: `^`.', ok: c => tried(c, 'grep') && listed(c, ['root:x:0:0', 'rootless:x:1003:1003']) && /\^/.test(args(c, 'grep')), d: c => tried(c, 'grep') && !/\^/.test(args(c, 'grep')) ? 'Burada nəticə eyni çıxa bilər, amma `^` olmadan söz sətrin ortasında da tapılardı. `^root` yaz.' : null, w: '`rootless` da çıxdı, çünki o da `root` ilə başlayır. Dəqiqi üçün `^root:` yazardın.' },
          { q: 'UID-si **0** olan istifadəçiləri tap. Format: `ad:x:UID:GID`. Hissə-hissə qur: ad, `:`, `x`, `:`, `0`, `:`.', a: "grep -E '^[^:]*:x:0:' users.txt", h: 'Ad = `:` olmayan simvollar: `[^:]*`. Bütün şablon: `^[^:]*:x:0:`', ok: c => tried(c, 'grep') && listed(c, ['root:x:0:0', 'backdoor:x:0:1002']), d: diffList('grep', ['root:x:0:0', 'backdoor:x:0:1002'], (c, m, x) => x.length ? 'Şablon çox genişdir. Sıfırdan əvvəl və sonra `:` olmalıdır ki, `1000` kimi rəqəmlər düşməsin.' : ''), w: '`backdoor` adlı istifadəçi də root səlahiyyətlidir! Bu, arxa qapıdır, adına baxmasaq belə.' },
          { q: '`auth.log` faylından **yalnız IP ünvanlarını** çıxar.', a: "grep -oE '([0-9]{1,3}\\.){3}[0-9]{1,3}' auth.log", h: 'Yuxarıdakı hazır şablon və `-oE`. `-o` yalnız uyğun gələn hissəni göstərir.', ok: c => tried(c, 'grep') && listed(c, ['203.0.113.7', '198.51.100.4']), d: diffList('grep', ['203.0.113.7', '198.51.100.4'], c => !/-\w*o/.test(args(c, 'grep')) ? 'Bütün sətirlər çıxır. Yalnız uyğun hissə üçün `-o` lazımdır.' : !/-\w*E/.test(args(c, 'grep')) ? '`{1,3}` və `( )` işləsin deyə `-E` lazımdır.' : ''), w: '`v2.6` düşmədi, çünki dörd hissəli deyil. Belə siyahını firewall-a vermək olar.' },
          { q: '`sshd.conf` faylından şərh (`#` ilə başlayan) və **boş** sətirləri çıxarıb qalanını göstər.', a: "grep -vE '^(#|$)' sshd.conf", h: '`-v` tərsinə çevirir. Boş sətir: `^$`. İkisini `|` ilə birləşdir: `^(#|$)`', ok: c => tried(c, 'grep') && listed(c, ['Port 22', 'PermitRootLogin yes']) && c.res.out.trim().split('\n').length === 2, d: c => tried(c, 'grep') && /#/.test(c.res.out) && !/-\w*v/.test(args(c, 'grep')) ? 'Məhz atmaq istədiyin sətirlər çıxdı. `-v` onu tərsinə çevirir.' : tried(c, 'grep') && /\n\n/.test('\n' + c.res.out) ? 'Şərhlər getdi, amma boş sətirlər qalıb. Şablona `$` variantını da əlavə et: `^(#|$)`' : null, w: 'Yalnız işləyən ayarlar qaldı. `PermitRootLogin yes` isə problemdir: root birbaşa SSH ilə girə bilir.' }
        ]
      }
    ]
  };

  /* ================= 8. ACL ================= */
  const acl = {
    id: 'acl', title: 'ACL', sub: 'Bir nəfərə ayrıca icazə',
    intro: `Adi model yalnız üç hissə tanıyır: sahib, qrup, qalanlar. Bəs bir faylı **yalnız Əli** də oxumalıdırsa?

- Qrupa əlavə etsən, qrupun bütün fayllarını görəcək.
- Qalanlara \`r\` versən, hamı oxuyacaq.

**ACL** (Access Control List) üçüncü yoldur: bir faylda bir nəfərə ayrıca icazə. Larry "yeni developeri hər qrupa əlavə etmək" əvəzinə bunu etməli idi.`,
    words: [['Mask', 'ACL ilə verilən icazələrin yuxarı həddi. Əlinin `rw` icazəsi olsa, mask `r` olsa, o yalnız oxuyar.']],
    units: [
      {
        id: 'acl-basic', title: 'İcazə vermək və geri almaq', cmd: 'setfacl, getfacl',
        md: `| Əmr | Nə edir |
| --- | --- |
| \`setfacl -m u:ali:r fayl\` | Əliyə oxuma verir (\`-m\` modify) |
| \`setfacl -m g:audit:rx qovluq\` | \`audit\` qrupuna verir |
| \`getfacl fayl\` | Bütün icazələri göstərir |
| \`setfacl -x u:ali fayl\` | Yalnız Əlinin qeydini silir |
| \`setfacl -b fayl\` | Bütün ACL-ləri silir |

\`u:ali:r\` üç hissədir: növ (\`u\` istifadəçi, \`g\` qrup), ad, icazə.

ACL olan faylın yanında \`ls -l\` sonda \`+\` göstərir: \`-rw-r-----+\`. Auditdə \`+\` görsən, mütləq \`getfacl\` ilə bax, çünki \`ls\` tam mənzərəni göstərmir.

**Tələ:** ACL-dən sonra \`chmod 600\` yazsan, mask \`---\` olur və Əlinin girişi səssizcə bağlanır. Əvvəl \`chmod\`, sonra \`setfacl\`.

Real Ubuntu-da əmr tapılmasa: \`sudo apt install acl\``,
        setup: env((m, e) => { e.file('config.txt', 'port=80\n', 0o640); }),
        tasks: [
          { q: '`config.txt` faylını oxumaq icazəsini yalnız `ali` istifadəçisinə ver.', a: 'setfacl -m u:ali:r config.txt', h: '`setfacl -m növ:ad:icazə fayl`', ok: c => { const a = at(c, 'config.txt').acl; return a && a.users.ali === 4; }, d: c => { const n = at(c, 'config.txt'); if (tried(c, 'chmod')) return '`chmod` üç hissədən birinə toxunur, konkret adama icazə verə bilmir. Burada `setfacl` lazımdır.'; return n.acl && n.acl.users.ali !== undefined ? 'Əliyə lazım olandan çox və ya az icazə verildi. Yalnız oxumaq: `r`.' : null; }, w: 'Əli indi oxuya bilir, başqa heç kim əlavə olunmadı. Buna **least privilege** deyilir: yalnız lazım olan minimum.' },
          { q: '`ls -l` ilə bax: nə dəyişib?', a: 'ls -l config.txt', h: 'Ətraflı siyahı.', ok: c => /rw-r-----\+/.test(c.res.out), w: 'Sonda `+` var: "burada ACL var, ətraflı bax".' },
          { q: 'Bütün icazələri ətraflı göstər.', a: 'getfacl config.txt', h: '"set" əvəzinə "get".', ok: c => /user:ali:r--/.test(c.res.out), w: '`user:ali:r--` Əlinin qeydi, `mask::r--` isə yuxarı hədddir.' },
          { q: 'Əlinin icazəsini geri al.', a: 'setfacl -x u:ali config.txt', h: 'Silmək üçün `-x`, icazə hərfi yazılmır.', ok: c => { const a = at(c, 'config.txt').acl; return !a || a.users.ali === undefined; }, d: c => { const a = at(c, 'config.txt').acl; return a && a.users.ali === 0 ? 'Əlinin icazəsi boşaldı, amma qeydi hələ siyahıdadır. Tam silmək üçün `-x u:ali`.' : null; }, w: 'İşi bitən adamın icazəsini almaq da işin bir hissəsidir.' }
        ]
      }
    ]
  };

  /* ================= 9. SKRİPT ================= */
  const script = {
    id: 'skript', title: 'Skript və iş axını', sub: 'Yaz, göndər, uzaqdan işə sal',
    intro: `Layihənin əsas şərti: serverdə əl ilə düzəltmək olmaz. Hər tapşırıqda eyni yolu gedirsən:

1. Skripti **öz kompüterində** yaz və yoxla.
2. \`scp\` ilə göndər.
3. \`ssh\` ilə uzaqdan işə sal.

Skript qaydaları: birinci sətir dəqiq \`#!/bin/bash\`, cəmi **2 sətir**, sonda Enter, icra icazəsi, artıq yazı yoxdur. Layihədə \`README.md\` də olmalıdır.`,
    words: [['Skript', 'İçində əmrlər olan mətn faylı.'], ['Shebang (`#!`)', 'Birinci sətir: "məni `/bin/bash` ilə işlət".'], ['Arqument (`$1`)', 'Skripti işə salanda verdiyin birinci söz. `./audit.sh server` yazsan, `$1` = `server`.']],
    units: [
      {
        id: 'script-2', title: '2 sətirlik skript yazmaq', cmd: 'nano, chmod +x, wc -l',
        md: `\`\`\`
#!/bin/bash
find "$1" -type f -perm -002 2>/dev/null
\`\`\`

İkinci sətir sənə tanışdır: verilən qovluqda hər kəsin yaza bildiyi faylları tapır, xətaları gizlədir. \`"$1"\` dırnaqdadır ki, adında boşluq olan qovluq da işləsin.

Skripti olduğun qovluqdan işə salanda adın əvvəlinə \`./\` yazılır: \`./audit.sh server\`

**Niyə sonda Enter?** \`wc -l\` sətirləri yox, **yeni sətir işarələrini** sayır. Sonda Enter olmasa, 2 sətirlik fayl üçün 1 yazır. \`nano\` onu yadda saxlayanda özü əlavə edir, bəzi redaktorlar (məsələn VS Code) isə yox.

**Windows-da Notepad ilə yazma.** O, sətir sonuna gizli \`\\r\` qoyur və Linux \`bad interpreter\` xətası verir.`,
        setup: env((m, e) => { e.file('server/app.conf', 'x\n', 0o666); e.file('server/index.html', 'x\n', 0o644); e.file('server/run.sh', 'x\n', 0o777); }),
        tasks: [
          { q: '`nano audit.sh` ilə redaktoru aç, yuxarıdakı iki sətri yaz və yadda saxla.', a: 'nano audit.sh', edit: '#!/bin/bash\nfind "$1" -type f -perm -002 2>/dev/null\n', h: 'Redaktorda iki sətri yaz, sonra "Yadda saxla" düyməsini bas.', ok: c => { const n = at(c, 'audit.sh'); return n && /^#!\/bin\/bash\n[^\n]*find[^\n]*-perm\s+(-0*002|-o\+?=?w)[^\n]*\n$/.test(n.content) && /\$1|\$\{1\}/.test(n.content); }, d: c => {
            const n = at(c, 'audit.sh'); if (!n) return 'Fayl hələ yaranmayıb. `nano audit.sh` yaz.';
            const t = n.content, l = t.split('\n');
            if (!t) return 'Fayl boşdur. `nano audit.sh` ilə yenidən aç və iki sətri yaz.';
            if (l[0] !== '#!/bin/bash') return `Birinci sətir dəqiq \`#!/bin/bash\` olmalıdır, səndə isə \`${l[0].slice(0, 40) || '(boş sətir)'}\`. Əvvəlində boşluq da olmamalıdır.`;
            const cnt = l.length - 1; if (cnt !== 2) return `Faylda ${cnt} sətir var, dəqiq 2 olmalıdır.${cnt > 2 ? ' Artıq boş sətirləri sil.' : ''}`;
            if (!/\$1/.test(t)) return 'İkinci sətirdə `"$1"` yoxdur. Onsuz skript həmişə eyni qovluğa baxar.';
            return 'İkinci sətri yuxarıdakı nümunə ilə tutuşdur: `find "$1" -type f -perm -002 2>/dev/null`';
          }, w: 'İki sətir, düzgün shebang, sonda Enter.' },
          { q: 'Sətir sayını yoxla.', a: 'wc -l audit.sh', h: '`wc -l` və faylın adı.', ok: c => /^2 audit\.sh/m.test(c.res.out), w: 'Dəqiq 2. Yoxlayıcı sistem də məhz bunu sayır.' },
          { q: 'Skriptə icra icazəsi ver.', a: 'chmod +x audit.sh', h: '`+x`', ok: c => at(c, 'audit.sh') && (at(c, 'audit.sh').mode & 0o111) === 0o111, d: c => at(c, 'audit.sh') && at(c, 'audit.sh').mode & 0o100 ? 'Yalnız sahibi işə sala bilir. Layihədə `chmod +x` tələb olunur, yəni hamıya `x`.' : null, w: 'Onsuz `./audit.sh` əmri `Permission denied` verərdi.' },
          { q: 'Skripti `server` qovluğu üçün işə sal.', a: './audit.sh server', h: '`./` ilə başla, sonra qovluğun adını yaz.', ok: c => !!c.res.trace.some(t => /audit\.sh/.test(t.name + t.args.join(' '))) && listed(c, ['server/app.conf', 'server/run.sh']), d: c => /audit\.sh\s*$/.test(c.line) && !c.res.out ? 'Skript işlədi, amma heç nə tapmadı: qovluğun adını yazmamısan, ona görə `$1` boş qaldı.' : null, w: 'İki təhlükəli fayl tapıldı. Artıq öz audit alətin var.' }
        ]
      },
      {
        id: 'deploy', title: 'Serverdə işə salmaq', cmd: 'scp + ssh',
        md: `Skript hazırdır, VPN qoşuludur. Qalan iki əmrdir:

\`\`\`
scp -i lab_key audit.sh student@10.42.0.15:/tmp/
ssh -i lab_key student@10.42.0.15 '/tmp/audit.sh /srv/app'
\`\`\`

İkinci əmrdə dırnağın içi **serverdə** işləyir. Dırnaq növü vacibdir:

- \`'echo $HOME'\` tək dırnaq: \`$HOME\` serverdə açılır
- \`"echo $HOME"\` cüt dırnaq: \`$HOME\` hələ sənin kompüterində açılır

Uzaq əmrlər üçün adətən tək dırnaq lazımdır.`,
        setup: env((m, e) => { e.dir('.ssh', 0o700); e.file('lab_key', KEY, 0o600, { keyId: 'lab' }); e.file('audit.sh', '#!/bin/bash\nfind "$1" -type f -perm -002 2>/dev/null\n', 0o755); }, { shell: () => ({ net: lab(true), known: new Set([IP]) }) }),
        tasks: [
          { q: '`audit.sh` faylını serverin `/tmp/` qovluğuna göndər.', a: 'scp -i lab_key audit.sh student@' + IP + ':/tmp/', h: 'Yuxarıdakı birinci əmr. Kopyalamaq əvəzinə özün yaz.', ok: c => !!c.sh.net.hosts[IP].machine.walk('/tmp/audit.sh'), d: c => c.sh.net.hosts[IP].machine.walk('/home/student/audit.sh') ? 'Fayl serverin ev qovluğuna düşdü. `:` işarəsindən sonra `/tmp/` yaz.' : null, w: 'Skript artıq serverdədir.' },
          { q: 'Serverə **girmədən** skripti `/srv/app` qovluğu üçün işə sal.', a: "ssh -i lab_key student@" + IP + " '/tmp/audit.sh /srv/app'", h: '`ssh -i açar istifadəçi@IP \'skript qovluq\'`', ok: c => c.res.trace.some(t => t.remote && /audit\.sh/.test(t.name + t.args.join(' '))) && listed(c, ['/srv/app/app.conf', '/srv/app/upload.sh']), d: c => c.sh.remote ? 'Serverə girmisən. Bu işləyər, amma layihə uzaqdan icra istəyir: `exit` yaz və əmri `ssh` sətrinin sonunda, dırnaqda ver.' : c.res.trace.some(t => t.remote) ? 'Əmr serverdə işlədi, amma nəticə tam deyil. Skriptə hansı qovluğu verdiyini yoxla: `/srv/app`.' : null, w: 'Nəticə serverdən gəldi. 500 server olsaydı, eyni iki əmri təkrarlamaq kifayət edərdi.' }
        ]
      }
    ]
  };

  /* ================= 10. YEKUN ================= */
  const final = {
    id: 'larry', title: 'Larry-nin serveri', sub: 'Hamısı bir yerdə',
    intro: `İndi hər şeyi birləşdir. Peşəkar ardıcıllıq budur: **tap, başa düş, düzəlt, yenidən yoxla**. Kor-koranə düzəliş işləyən xidməti dayandıra və hücumun izlərini silə bilər.

Yadda saxlamalı iki prinsip:

- **Least privilege:** hər kəsə yalnız işi üçün lazım olan minimum. Hesab ələ keçsə, zərər də kiçik olur.
- **Defense in depth:** müdafiə qat-qatdır (VPN, SSH açarı, icazələr, loglar). Biri keçilsə, növbəti dayandırır.

Problemlərin rəsmi adları da var: **CWE-732** vacib resursa səhv icazə verilməsi (zəiflik), **MITRE ATT&CK T1222** hücumçunun icazələri dəyişməsi, **T1548.001** SUID və SGID-dən sui-istifadə.`,
    words: [['Audit', 'Düzəltməzdən əvvəl nəyin səhv olduğunu yoxlamaq.'], ['Remediation', 'Tapılan problemi düzəltmək.']],
    units: [
      {
        id: 'larry-lab', title: 'Beş problemi tap və düzəlt', cmd: 'yekun məşq',
        md: `Server \`/srv/acme\` qovluğundadır. İpucu verməzdən əvvəl özün düşün: hansı əmr mənə bunu göstərər?

Fayllar root-a məxsusdur, ona görə dəyişikliklər \`sudo\` istəyir. Bu məşqi bacarırsansa, layihənin əsas bacarıqlarına sahibsən.`,
        setup: env((m, e) => {
          const r = (p, t, md, x) => m.file('/srv/acme/' + p, t, Object.assign({ mode: md, group: 'devs' }, x));
          r('config/db.conf', 'host=localhost\nuser=acme\n', 0o777); r('config/site.conf', 'port=80\n', 0o644); r('web/index.html', '<h1>ACME</h1>\n', 0o644);
          r('docs/qeydler.txt', 'server otagi: 3-cu mertebe\nDB PASSWORD: larry-test-1\n', 0o644);
          r('bin/helper', '\x7fELF\0\0cat', 0o4755, { prog: 'cat', size: 35000, group: 'root' }); r('bin/start.sh', '#!/bin/bash\necho ok\n', 0o755);
          m.users.ali.groups.push('devs', 'shadow', 'audit');
        }),
        tasks: [
          { q: '**Audit:** `/srv/acme` içində hər kəsin yaza bildiyi faylı tap.', a: 'find /srv/acme -type f -perm -002', h: '6-cı mövzu: `-perm -002`.', ok: c => tried(c, 'find') && listed(c, ['/srv/acme/config/db.conf']), d: diffList('find', ['/srv/acme/config/db.conf']), w: 'Baza ayarları hamıya açıqdır.' },
          { q: '**Düzəliş:** həmin faylı sahibi oxuyub yazsın, `devs` qrupu yalnız oxusun, qalanlar heç nə.', a: 'sudo chmod 640 /srv/acme/config/db.conf', h: '6, 4, 0. Sahibi root-dur.', ok: c => mode(c, '/srv/acme/config/db.conf') === '640', d: diffMode('/srv/acme/config/db.conf', '640'), w: 'Tətbiq işləyir, yad adam görmür.' },
          { q: '**Audit:** açıq yazılmış parolu tap. Hansı faylda `password` sözü var (hərf ölçüsünə baxma)?', a: 'grep -ri "password" /srv/acme', h: '7-ci mövzu: `-r` və `-i`.', ok: c => tried(c, 'grep') && /qeydler\.txt/.test(c.res.out), w: 'Parol adi qeyd faylındadır. İcazəni bağlamaq kifayət etmir: onu artıq oxuyan ola bilər, ona görə **parolun özü də dəyişdirilməlidir**.' },
          { q: '**Audit və düzəliş:** `/srv/acme` içində SUID bitli faylı tap və biti götür.', a: ['find /srv/acme -perm -4000', 'sudo chmod u-s /srv/acme/bin/helper'], h: 'Əvvəl `find ... -perm -4000`, sonra tapılan fayl üçün `sudo chmod u-s`.', ok: c => at(c, '/srv/acme/bin/helper') && !(at(c, '/srv/acme/bin/helper').mode & 0o4000), d: c => /helper/.test(c.res.out) && tried(c, 'find') ? 'Tapdın: `/srv/acme/bin/helper`. İndi SUID bitini götür: `sudo chmod u-s ...`' : tried(c, 'chmod') ? diffMode('/srv/acme/bin/helper', '755')(c) : null, w: 'Root-a gedən gizli yol bağlandı.' },
          { q: '**Audit:** `ali` hansı qruplardadır?', a: 'id ali', h: '`id` və istifadəçinin adı.', ok: c => /1001\(ali\)/.test(c.res.out) && /shadow/.test(c.res.out) || (did(c, 'groups') && /ali.*shadow/.test(c.res.out)), w: '`shadow` qrupu parol hash-lərini oxuya bilir. Developerə bu lazım deyil.' },
          { q: '**Düzəliş:** `ali` istifadəçisini `shadow` qrupundan çıxar.', a: 'sudo gpasswd -d ali shadow', h: '`sudo gpasswd -d istifadəçi qrup`', ok: c => !c.sh.machine.users.ali.groups.includes('shadow'), w: 'Least privilege: işi üçün lazım olan qalır, artığı gedir.' },
          { q: '**Yekun yoxlama:** bir sətirdə təsdiqlə ki, nə hər kəsin yaza bildiyi, nə də SUID-li fayl qalıb.', a: 'find /srv/acme -type f -perm /4002', h: '`/` "ən azı biri" deməkdir. SUID 4000, qalanların yazması 002, birlikdə `4002`.', ok: c => tried(c, 'find') && !c.res.out && !c.res.err && (/\/4002/.test(args(c, 'find')) || (/4000/.test(c.line) && /002/.test(c.line))), d: c => tried(c, 'find') && !c.res.out && /-4002/.test(args(c, 'find')) ? '`-4002` **hər iki** biti olan faylı axtarır. Birindən biri kifayətdir, ona görə `/4002` yaz.' : null, w: 'Boş nəticə. Server təmizdir, sən isə Larry deyilsən.' }
        ]
      }
    ]
  };

  return { chapters: [terminal, net, fs, perms, special, findU, grepU, acl, script, final], IP };
});
