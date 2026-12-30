/* Səhvləri sadə dillə izah edir: terminalın topladığı "issue"-ları mətnə çevirir. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Explain = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WANT = { 1: ['x', 'girmək və ya işə salmaq'], 2: ['w', 'yazmaq'], 3: ['w və x', 'içində fayl yaratmaq, silmək'], 4: ['r', 'oxumaq'], 5: ['r və x', 'oxumaq və girmək'] };
  const USAGE = {
    mkdir: ['yaradılacaq qovluğun adını', 'mkdir larry'], touch: ['faylın adını', 'touch notes.txt'], rm: ['silinəcək faylın adını', 'rm notes.txt'],
    rmdir: ['qovluğun adını', 'rmdir larry'], cp: ['mənbəni və hədəfi', 'cp a.txt b.txt'], mv: ['mənbəni və hədəfi', 'mv a.txt b.txt'],
    chmod: ['icazəni və faylı', 'chmod 600 app.conf'], chown: ['sahibi və faylı', 'sudo chown root:devs app.conf'], chgrp: ['qrupu və faylı', 'sudo chgrp devs app.conf'],
    stat: ['faylın adını', "stat -c '%a' app.conf"], grep: ['axtarılan sözü və faylı', 'grep "password" app.conf'], sudo: ['icra ediləcək əmri', 'sudo cat /etc/shadow'],
    ssh: ['istifadəçi və ünvanı', 'ssh student@10.42.0.15'], ping: ['ünvanı', 'ping 10.42.0.15'], ip: ['nəyə baxmaq istədiyini', 'ip a'],
    openvpn: ['`.ovpn` faylını', 'sudo openvpn --config lab.ovpn'], getfacl: ['faylın adını', 'getfacl app.conf'], setfacl: ['faylın adını', 'setfacl -m u:ali:r app.conf'],
    nano: ['faylın adını', 'nano audit.sh'], gpasswd: ['istifadəçini və qrupu', 'sudo gpasswd -d ali devs']
  };
  const ISDIR = {
    rm: p => `\`${p}\` qovluqdur. Adi \`rm\` yalnız fayl silir. Qovluğu içi ilə silmək üçün \`rm -r ${p}\` yaz.`,
    cp: p => `\`${p}\` qovluqdur. Qovluğu kopyalamaq üçün \`cp -r\` lazımdır.`,
    cat: p => `\`${p}\` qovluqdur, \`cat\` isə yalnız faylın içini göstərir. Qovluğun içinə baxmaq üçün \`ls ${p}\` yaz.`,
    scp: p => `\`${p}\` qovluqdur. Qovluq göndərmək üçün \`scp -r\` lazımdır.`,
    run: p => `\`${p}\` qovluqdur, onu işə salmaq olmur. Ora keçmək üçün \`cd ${p}\` yaz.`
  };

  function eacces(i) {
    const what = i.isDir ? 'qovluğunun' : 'faylının';
    const [all, verb] = WANT[i.want] || WANT[4];
    const bit = all.split(' və ').filter(b => !(i.bits & { r: 4, w: 2, x: 1 }[b])).join('` və `') || all;
    const tri = ((i.bits & 4) ? 'r' : '-') + ((i.bits & 2) ? 'w' : '-') + ((i.bits & 1) ? 'x' : '-');
    const cls = {
      u: `Sən (\`${i.user}\`) onun sahibisən, ona görə **birinci** üçlük tətbiq olunur: \`${tri}\`.`,
      g: `Sən (\`${i.user}\`) \`${i.group}\` qrupundasan, ona görə **ikinci** üçlük tətbiq olunur: \`${tri}\`.`,
      o: `Sən (\`${i.user}\`) nə sahibisən, nə də \`${i.group}\` qrupundasan, ona görə **üçüncü** üçlük tətbiq olunur: \`${tri}\`.`,
      acl: `Sənin üçün ayrıca ACL qeydi var, o isə yalnız \`${tri}\` verir.`,
      root: ''
    }[i.cls];
    let s = `İcazən çatmır. \`${i.at}\` ${what} icazəsi \`${i.mode}\` (${i.octal}), sahibi \`${i.owner}\`, qrupu \`${i.group}\`. ${cls} Burada \`${bit}\` yoxdur, ona görə ${verb} olmur.`;
    if (i.cmd === '>' && i.owner === 'root') s += ' `sudo echo ... > fayl` da kömək etmir, çünki `>` işarəsini `sudo` yox, sənin öz shell-in icra edir.';
    return s;
  }

  const T = {
    notfound: i => {
      if (i.here) return `Linux proqramları olduğun qovluqda **axtarmır**. \`${i.name}\` buradadır, amma işə salmaq üçün yerini də göstərməlisən: \`./${i.name}\``;
      if (!i.near) return `\`${i.name}\` adlı əmr yoxdur. Yazılışını yoxla. Mövcud əmrləri görmək üçün \`help\` yaz.`;
      if (/\s/.test(i.near)) return `Əmrlə sonrakı söz arasında **boşluq** unudulub. Linux \`${i.name}\` yazılışını bir bütöv əmr adı sayır. Belə yaz: \`${i.near}\``;
      if (i.name.toLowerCase() === i.near) return `Linux böyük və kiçik hərfi fərqləndirir: \`${i.name}\` və \`${i.near}\` ayrı-ayrı şeylərdir. Əmrlər kiçik hərflə yazılır: \`${i.near}\``;
      return `\`${i.name}\` adlı əmr yoxdur. Çox güman ki, \`${i.near}\` yazmaq istəyirdin.`;
    },
    unavailable: i => /^(vi|vim|emacs)$/.test(i.name) ? `\`${i.name}\` real əmrdir, amma bu məşq terminalında yoxdur. Burada \`nano\` işlət.` : `\`${i.name}\` real Linux-da var, amma bu məşq terminalına əlavə olunmayıb. Tapşırığı bu bölmədə öyrəndiyin əmrlə et.`,
    unsupported: i => `\`${i.what}\` real bash-da işləyir, amma bu məşq terminalında yoxdur. Tapşırıq onsuz da həll olunur.`,
    enoent: i => {
      const g = i.cmd === 'run' && /^(cd|ls|cat|rm|find|mkdir|chmod|nano)([/~].*)$/.exec(i.path);
      if (g) return `Əmrlə yol arasında **boşluq** unudulub. Belə yaz: \`${g[1]} ${g[2]}\``;
      if (i.cmd === 'run') return `\`${i.path}\` faylı burada yoxdur.${i.near ? ` Bəlkə \`${i.near}\`?` : ' `ls` ilə hansı faylların olduğuna bax.'}`;
      let s = `\`${i.path}\` tapılmadı.`;
      if (i.near && i.near.toLowerCase() === i.path.split('/').pop().toLowerCase()) return s + ` Diqqət et: ad \`${i.near}\` kimi yazılır. Linux böyük və kiçik hərfi fərqləndirir.`;
      if (i.near) return s + ` Oxşar ad var: \`${i.near}\`. Yazılışını yoxla.`;
      if (i.cmd === 'mkdir') return s + ' Aradakı qovluq hələ yoxdur. Bütün yolu bir dəfəyə yaratmaq üçün `mkdir -p` işlət.';
      if (/^(etc|var|home|usr|tmp|opt|srv|root)(\/|$)/.test(i.path)) return s + ` Əvvəlində \`/\` yoxdur, ona görə Linux onu olduğun qovluqda axtarır. Kökdən başlamaq üçün \`/${i.path}\` yaz.`;
      return s + ' Olduğun yeri `pwd`, qovluğun içini `ls` ilə yoxla.';
    },
    eacces,
    notdir: i => `\`${i.path}\` qovluq deyil, fayldır.${i.cmd === 'cd' ? ' `cd` yalnız qovluğa keçir. Faylın içinə baxmaq üçün `cat` işlət.' : ''}`,
    isdir: i => (ISDIR[i.cmd] || (p => `\`${p}\` qovluqdur, burada isə fayl lazımdır.`))(i.path),
    exists: i => `\`${i.path}\` artıq var, ona görə yenidən yaradıla bilmir. Yeni bir şey itmədi, sadəcə bu ad tutulub.`,
    notempty: i => `\`${i.path}\` boş deyil. \`rmdir\` yalnız boş qovluğu silir, içi ilə silmək üçün \`rm -r\` lazımdır.`,
    missing: i => {
      const u = USAGE[i.cmd];
      return u ? `Əmr yarımçıqdır: \`${i.cmd}\` əmrindən sonra ${u[0]} yazmalısan. Məsələn: \`${u[1]}\`` : `Əmr yarımçıqdır: \`${i.cmd}\` əmrindən sonra nə üzərində işləyəcəyini yaz.`;
    },
    nodest: i => `Yalnız mənbəni yazmısan (\`${i.path}\`). \`${i.cmd}\` iki şey istəyir: **nəyi** və **hara**. Məsələn: \`${i.cmd} ${i.path} yeni_ad\``,
    toomany: () => '`cd` yalnız bir qovluq qəbul edir. Qovluq adında boşluq varsa, onu dırnaqda yaz: `cd "ad soyad"`',
    badopt: i => `\`${i.cmd}\` əmrində \`${i.opt}\` seçimi yoxdur. Seçimin yazılışını yoxla, böyük və kiçik hərf də fərqlidir (\`-r\` və \`-R\` kimi). Qısa kömək: \`man ${i.cmd}\``,
    optval: i => `\`${i.opt}\` seçimindən sonra dəyər gəlməlidir, sən isə onu yazmamısan.`,
    noinput: i => `\`${i.cmd}\` əmrinə fayl adı verməmisən. Real terminalda o, sənin klaviaturadan yazmağını gözləyib "donmuş" kimi görünərdi (çıxmaq üçün Ctrl+C). Sonuna faylın adını əlavə et.`,
    quote: i => `Dırnaq (\`${i.q}\`) açılıb, amma bağlanmayıb. Hər açılan dırnağın cütü olmalıdır.`,
    syntax: i => i.tok === 'newline' ? 'Əmr yarımçıq bitib: `>` işarəsindən sonra fayl adı olmalıdır.' : `\`${i.tok}\` işarəsi burada gözlənilmir: ondan əvvəl və ya sonra əmr çatışmır.`,
    dangling: i => `Sətir \`${i.tok}\` ilə bitir, amma ondan sonra ikinci əmr yoxdur. \`${i.tok}\` iki əmri birləşdirir.`,

    badmode: i => {
      if (i.isFile) return `Sıra səhvdir: \`chmod\` əvvəl **icazəni**, sonra **faylı** istəyir. Yəni \`chmod ${i.other || '600'} ${i.mode}\``;
      if (/[89]/.test(i.mode) && /^\d+$/.test(i.mode)) return `\`${i.mode}\` mümkün icazə deyil. Hər rəqəm 4+2+1 cəmindən yaranır, ona görə ən böyüyü **7**-dir. 8 və 9 olmur.`;
      if (/^\d{5,}$/.test(i.mode)) return `\`${i.mode}\` çox uzundur. Adətən 3 rəqəm yazılır (sahib, qrup, qalanlar), xüsusi bitlə birlikdə 4.`;
      if (/^[rwx-]{3,9}$/.test(i.mode)) return `\`${i.mode}\` ilə olmur: \`chmod\` icazəni \`ls\`-dəki kimi yox, rəqəmlə (\`640\`) və ya \`u=rw,g=r\` formasında qəbul edir.`;
      if (/^[a-z]/i.test(i.mode)) return `\`${i.mode}\` başa düşülmədi. Hərflə yazılış belədir: **kim** (\`u\`, \`g\`, \`o\`, \`a\`), sonra \`+\`, \`-\` və ya \`=\`, sonra \`r\`, \`w\`, \`x\`. Məsələn: \`u+x\`. Arada boşluq olmur.`;
      return `\`${i.mode}\` düzgün icazə deyil. Ya rəqəm (\`640\`), ya da \`u+x\` kimi yaz.`;
    },
    chmodnofile: i => `İcazəni (\`${i.mode}\`) yazmısan, amma hansı fayla veriləcəyini yazmamısan: \`chmod ${i.mode} fayl\``,
    chmodR: i => `\`-R ${i.mode}\` əvvəl qovluğun özündən \`x\` icazəsini götürdü, ona görə \`chmod\` içəri girə bilmədi. Qovluqlara \`x\` lazımdır: \`u=rwX,go=rX\` yazılışında böyük \`X\` onu yalnız qovluqlara verir.`,
    notowner: i => `Faylın sahibi sən yox, \`${i.owner}\` istifadəçisidir. İcazəni yalnız sahibi və ya root dəyişə bilər, ona görə əvvəlinə \`sudo\` əlavə et.`,
    needroot: i => i.cmd === 'openvpn' ? 'VPN yeni şəbəkə interfeysi yaradır, buna isə yalnız root icazəlidir. Əmrin əvvəlinə `sudo` əlavə et.' : `\`${i.cmd}\` üçün root səlahiyyəti lazımdır. Əks halda hər kəs öz faylını başqasının üstünə yaza və ya başqasının faylını götürə bilərdi. Əvvəlinə \`sudo\` əlavə et.`,
    nouser: i => i.isFile ? `Sıra səhvdir: əvvəl **sahib**, sonra **fayl** yazılır.` : `\`${i.name}\` adlı istifadəçi və ya qrup yoxdur. İstifadəçilər \`/etc/passwd\`, qruplar \`/etc/group\` faylındadır.`,
    chownargs: i => `Sahibi (\`${i.spec}\`) yazmısan, amma faylı yazmamısan: \`${i.cmd} ${i.spec} fayl\``,
    sudocd: () => '`cd` ayrıca proqram deyil, shell-in öz əmridir, ona görə `sudo cd` işləmir.',
    sticky: i => `Qovluqda sticky bit var, faylın sahibi isə \`${i.owner}\` istifadəçisidir. Belə qovluqda faylı yalnız öz sahibi, qovluğun sahibi və ya root silə bilər.`,
    noexec: i => `\`${i.path}\` faylında icra icazəsi yoxdur (\`${i.mode}\`, \`x\` görünmür). Əvvəl \`chmod +x ${i.path.replace(/^\.\//, '')}\` et.`,
    crlf: () => 'Fayl Windows formatındadır: sətirlərin sonunda gizli `\\r` işarəsi var. Linux `/bin/bash\\r` adlı proqram axtarır və tapmır. Faylı `nano` ilə Linux-da yenidən yaz.',
    shebang: i => `Birinci sətir səhvdir: \`${i.bang}\`. Dəqiq belə olmalıdır: \`#!/bin/bash\``,
    binary: i => `\`${i.path}\` mətn deyil, proqramdır (binar fayl), ona görə qarışıq simvollar görünür.`,
    same: () => 'Mənbə və hədəf eyni fayldır.',
    exit: () => 'Bu, sənin öz məşq terminalındır, ondan çıxmağa ehtiyac yoxdur. `exit` SSH ilə serverə girdikdən sonra lazım olur.',

    findtype: i => `\`-type ${i.val}\` yoxdur. Fayl üçün \`f\`, qovluq üçün \`d\` yazılır.`,
    findperm: i => `\`-perm ${i.val}\` düzgün deyil. Rəqəm 0-7 arasında olmalıdır, məsələn \`-perm -002\` və ya \`-perm -4000\`.${/^\+/.test(i.val) ? ' `+` yazılışı köhnədir, indi `/` işlənir.' : ''}`,
    findnum: i => i.opt === '-size' ? `\`${i.val}\` düzgün ölçü deyil. İşarə, rəqəm və vahid bitişik yazılır: \`+1M\`, \`-10k\`. Böyük \`M\` meqabayt, kiçik \`k\` kilobaytdır.` : `\`${i.opt}\` rəqəm istəyir, məsələn \`${i.opt} -1\`.`,
    findpred: i => {
      if (/^--/.test(i.val)) return `\`find\` şərtləri **bir** tire ilə yazılır: \`${i.val.slice(1)}\``;
      if (/^-/.test(i.val)) return `\`find\` əmrində \`${i.val}\` adlı şərt yoxdur. Tez-tez işlənənlər: \`-type\`, \`-name\`, \`-size\`, \`-mtime\`, \`-perm\`, \`-exec\`.`;
      return `\`${i.val}\` burada gözlənilmir. Çox vaxt səbəb \`*\` işarəsinin dırnaqsız yazılmasıdır: shell onu \`find\`-dan əvvəl fayl adları ilə əvəz edir. Şablonu dırnağa al: \`-name "*.conf"\`. Həm də yol (\`.\` və ya \`/etc\`) \`find\`-dan dərhal sonra yazılmalıdır.`;
    },
    execend: () => '`-exec` hissəsi bağlanmayıb. Sonu ya `{} +`, ya da `{} \\;` olmalıdır. `{}` ilə `+` arasında boşluq var.',
    grepdir: i => `\`${i.path}\` qovluqdur. Qovluğun içindəki bütün fayllarda axtarmaq üçün \`-r\` əlavə et.`,
    regex: i => `Şablon düzgün deyil: ${/\[/.test(i.msg) ? 'açılan `[` mötərizəsi `]` ilə bağlanmalıdır.' : /\(/.test(i.msg) ? 'açılan `(` mötərizəsi `)` ilə bağlanmalıdır.' : 'işarələrin yerini yoxla.'}`,
    nomatch: i => `Heç nə tapılmadı: \`${i.pat}\` şablonuna uyğun sətir yoxdur.${i.ci ? '' : ' Hərflərin böyük-kiçikliyi də nəzərə alınır (`-i` onu söndürür).'}`,

    novpn: i => `Cavab yoxdur, çünki VPN qoşulmayıb. \`${i.host}\` yalnız laboratoriyanın daxili şəbəkəsindədir. Əvvəl \`sudo openvpn --config lab.ovpn\` işə salınmalıdır.`,
    nohost: i => `\`${i.host}\` ünvanında cavab verən server yoxdur.${i.hosts[0] ? ` Bu məşqdə serverin ünvanı \`${i.hosts[0]}\`-dir.` : ''}`,
    resolve: i => /^(\d+\.)+/.test(i.host) ? `\`${i.host}\` düzgün IP ünvanı deyil. Dörd rəqəm olmalıdır: \`${i.hosts[0] || '10.42.0.15'}\`` : `\`${i.host}\` adlı server tapılmadı. \`istifadəçi@IP\` yazılışını yoxla, məsələn \`student@${i.hosts[0] || '10.42.0.15'}\``,
    port: i => `${i.port} portunda SSH işləmir. Standart port 22-dir, onu yazmağa ehtiyac yoxdur.`,
    nokey: i => i.key ? `\`${i.key}\` açar faylı tapılmadı.${i.near ? ` Bəlkə \`${i.near}\`?` : ''}` : 'Server açar istəyir, sən isə göstərməmisən. Açar standart yerdə deyilsə, `-i` ilə yolunu yaz: `ssh -i lab_key ...`',
    keyperm: i => `SSH açarı qəbul etmədi: icazəsi \`${i.mode}\`, yəni onu başqaları da oxuya bilər. Private key yalnız sənə açıq olmalıdır: \`chmod 600 ${i.key}\``,
    pubkey: i => `\`${i.key}\` **public** key-dir (\`.pub\`). Giriş üçün private key lazımdır, yəni sonunda \`.pub\` olmayan fayl.`,
    wrongkey: () => 'Bu açar serverdə qeydiyyatda deyil. Server yalnız `authorized_keys` siyahısındakı public key-lərin cütünü tanıyır.',
    wronguser: i => `Açar düzgündür, amma \`${i.said}\` istifadəçisi üçün qeydiyyatda deyil. İstifadəçi adı \`${i.want}\` olmalıdır.`,
    hostkeyno: i => i.said === 'no' ? 'Serverə etibar etmədiyini bildirdin, bağlantı kəsildi. Məşqi davam etdirmək üçün əmri təkrarla və `yes` yaz.' : 'Burada tam `yes` yazılmalıdır, `y` və ya boş cavab kifayət etmir. Əmri təkrarla.',
    sshcolon: () => '`ssh` əmrində IP-dən sonra `:` yazılmır. İki nöqtə yalnız `scp` üçündür.',
    scpargs: () => '`scp` iki şey istəyir: **nəyi** və **hara**. Məsələn: `scp -i lab_key audit.sh student@10.42.0.15:/tmp/`',
    scpcolon: i => `Sonda \`:\` işarəsi yoxdur, ona görə \`scp\` faylı serverə göndərmədi, öz kompüterində \`${i.raw}\` adlı fayl yaratdı. Server yolu belə yazılır: \`student@10.42.0.15:/tmp/\``,
    scplocal: () => 'Hər iki yol öz kompüterindədir, ona görə bu, adi kopyalama oldu. Server tərəfini `student@IP:/yol` kimi yaz.',
    keytype: i => `\`${i.t}\` adlı açar növü yoxdur. Tövsiyə olunan: \`ed25519\` (rəqəmlərin sırasına bax).`,
    passmatch: () => 'İki dəfə yazdığın passphrase eyni deyil. Əmri yenidən işə sal.',
    notovpn: i => `\`${i.path}\` VPN konfiqurasiyası deyil. \`.ovpn\` ilə bitən faylı göstər.`,
    badacl: i => i.x ? `\`${i.ent}\` düzgün deyil. Silmək üçün icazə yazılmır: \`setfacl -x u:ali fayl\`` : `\`${i.ent}\` düzgün deyil. Quruluş belədir: növ, ad və icazə iki nöqtə ilə ayrılır: \`u:ali:r\``,
    aclusage: () => '`setfacl` nə edəcəyini bilmir. Əlavə etmək üçün `-m u:ali:r`, silmək üçün `-x u:ali`, hamısını təmizləmək üçün `-b` yaz.'
  };
  /* Bunlar xəta deyil, sadəcə qeyddir */
  const NOTE = {
    findnoise: () => '`Permission denied` sətirləri normaldır: adi istifadəçi bəzi qovluqlara baxa bilmir. Onları gizlətmək üçün sona `2>/dev/null` əlavə et.',
    nopass: () => 'Passphrase boş qaldı. İşləyir, amma açar faylını oğurlayan şəxs onu dərhal istifadə edə bilər.'
  };

  function explain(issues) {
    const main = [], notes = [];
    (issues || []).forEach(i => {
      if (!i) return;
      if (NOTE[i.type]) { const s = NOTE[i.type](i); if (!notes.includes(s)) notes.push(s); return; }
      if (!T[i.type]) return;
      const s = (i.remote ? 'Serverdə: ' : '') + T[i.type](i);
      if (!main.includes(s)) main.push(s);
    });
    return { main, notes };
  }
  explain.types = Object.keys(T).concat(Object.keys(NOTE));
  return explain;
});
