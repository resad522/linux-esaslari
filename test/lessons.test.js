// Hər tapşırığı nümunə cavabla yoxlayır: node test/lessons.test.js
const L=require('../js/lessons.js'),X=require('../js/explain.js');let n=0,bad=0;
const fail=(u,i,m)=>{bad++;console.log('✗',u.id,'#'+(i+1),m)};
const step=(sh,line,t)=>{const r=sh.run(line);if(r.edit&&t.edit!==undefined)r.edit.save(t.edit);return {line,res:r,sh}};
for(const ch of L.chapters)for(const u of ch.units){const sh=u.setup();
 u.tasks.forEach((t,i)=>{n++;
  let c=step(sh,'true',t);if(t.ok(c))fail(u,i,'heç nə etmədən keçir');
  if(t.d){const s=t.d(c);if(s&&/undefined|null|NaN/.test(s))fail(u,i,'d(): '+s)}
  const wrong=step(sh,'xyzzy',t);if(t.ok(wrong))fail(u,i,'səhv əmrlə keçir');
  const a=[].concat(t.a);a.forEach((l,k)=>{c=step(sh,l,t);if(k<a.length-1&&t.ok(c))fail(u,i,'yarımçıq keçir: '+l)});
  if(!t.ok(c))fail(u,i,'nümunə cavab keçmir: '+a.join(' ; ')+'\n   '+JSON.stringify({o:c.res.out,e:c.res.err,i:c.res.issues}));
  for(const k of['q','h','w','a'])if(!t[k])fail(u,i,k+' yoxdur');
  const e=X(c.res.issues);if([...e.main,...e.notes].some(s=>/undefined/.test(s)))fail(u,i,'izahda undefined');
 })}
console.log(n-bad>=0?`${n} tapşırıq, ${bad} problem`:'');process.exit(bad?1:0);
