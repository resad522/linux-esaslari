const fs=require('fs'),d=__dirname+'/';
const load=f=>{const p=fs.readFileSync(d+f,'utf8').replace(/\r\n/g,'\n').split(/^=== (\d+)\n/m),o={};for(let i=1;i<p.length;i+=2)o[p[i]]=p[i+1];return o};
const a=load('sim.out'),b=load('real.out'),cs=fs.readFileSync(d+'cases.txt','utf8').split('\n').filter(Boolean);
const n=s=>(s||'').replace(/  +|\n/g,'\n').replace(/\s*\n/g,'\n').trim();let bad=0;
cs.forEach((c,i)=>{i++;if(n(a[i])!==n(b[i])){bad++;console.log('## '+i+' '+c+'\n sim: '+JSON.stringify(a[i])+'\n real:'+JSON.stringify(b[i]))}});
console.log(cs.length-bad+'/'+cs.length+' same');
