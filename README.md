# Linux əsasları: yazaraq öyrən

**Sayt:** https://resad522.github.io/linux-esaslari/

Azərbaycan dilində interaktiv dərslər. Hər mövzu qısa izahla başlayır, altında kiçik terminal var. Əmr səhv olanda sayt nəyin və niyə səhv olduğunu izah edir.

Mövzular: terminal, VPN və SSH, fayl sistemi, icazələr, SUID/SGID/Sticky, `find`, `grep` və regex, ACL, skriptlər, yekun audit məşqi.

## Açmaq

Yuxarıdakı linkə keç. Öz kompüterində açmaq üçün `index.html` faylını brauzerdə aç, quraşdırma lazım deyil.

## Fayllar

| Fayl | Nə edir |
| --- | --- |
| `js/shell.js` | Simulyasiya olunmuş Linux terminalı |
| `js/explain.js` | Səhvlərin izahı |
| `js/lessons.js` | Dərslər və tapşırıqlar |
| `js/app.js` | Səhifə və terminal pəncərəsi |

## Yoxlamaq

```
node test/lessons.test.js   # hər tapşırığın nümunə cavabı
bash test/cmp.sh            # simulyatoru real Ubuntu (WSL) ilə tutuşdurur
```

## Qeyd

Terminal simulyasiyadır: əmrlər kompüterə toxunmur, buradakı açar, parol və hash-lər uydurmadır. Real `.ovpn` faylını və ya private key-i bu repoya əlavə etmə.
