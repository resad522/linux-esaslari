const Shell=require('../js/shell.js');const fs=require('fs');
const cases=fs.readFileSync(__dirname+'/cases.txt','utf8').split('\n').filter(Boolean);
cases.forEach((c,i)=>{const sh=new Shell();sh.machine.dir('/home/student/t',{owner:'student',mode:0o755});sh.cwd='/home/student/t';
let r;try{r=sh.run(c)}catch(e){r={out:'CRASH '+e.stack}}console.log('=== '+(i+1));process.stdout.write(r.out)});
