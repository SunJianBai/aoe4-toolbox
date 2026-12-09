const fs=require('fs'),path=require('path');
const parser=require('D:/Program Files/nodejs/node_modules/rea-agents/node_modules/@babel/parser');
const files=fs.readdirSync('readable/assets').filter(x=>x.endsWith('.js'));
const functions=[],calls=[],routes=[],storage=[];
for(const file of files){
 const s=fs.readFileSync('readable/assets/'+file,'utf8'),ast=parser.parse(s,{sourceType:'module'});
 function visit(n){if(!n||typeof n!=='object')return;
  if(n.type==='FunctionDeclaration'&&n.id)functions.push({file,line:n.loc.start.line,end:n.loc.end.line,name:n.id.name});
  if(n.type==='ObjectProperty'&&n.key?.name==='path'&&n.value?.type==='StringLiteral'&&n.value.value.startsWith('/'))routes.push({file,line:n.loc.start.line,path:n.value.value});
  if(n.type==='CallExpression'&&n.arguments[0]?.type==='StringLiteral'){
    const a=n.arguments[0].value,callee=s.slice(n.callee.start,n.callee.end);
    if(file.startsWith('tauri-shim')&&n.callee.type==='Identifier'&&n.callee.name==='t')calls.push({file,line:n.loc.start.line,command:a,expression:s.slice(n.start,n.end)});
    if(callee.includes('localStorage')||callee.includes('sessionStorage'))storage.push({file,line:n.loc.start.line,callee,key:a});
  }
  for(const [k,v] of Object.entries(n)){if(k==='loc'||k==='tokens'||k==='comments')continue;if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object')visit(v);}
 }visit(ast);
}
const b=fs.readFileSync('native/age4gamebox-tauri.exe'),pe=b.readUInt32LE(60),o=pe+24,st=o+b.readUInt16LE(pe+20);
const sections=Array.from({length:b.readUInt16LE(pe+6)},(_,i)=>{let p=st+i*40;return {rva:b.readUInt32LE(p+12),size:b.readUInt32LE(p+16),raw:b.readUInt32LE(p+20)}});
function off(r){let s=sections.find(s=>r>=s.rva&&r<s.rva+s.size);return s?s.raw+r-s.rva:-1;}
function str(p){let e=b.indexOf(0,p);return b.toString('utf8',p,e);}
const imports=[];let ip=off(b.readUInt32LE(o+112+8));
for(let p=ip;p>0&&b.readUInt32LE(p+12);p+=20){const dll=str(off(b.readUInt32LE(p+12))),tp=off(b.readUInt32LE(p)||b.readUInt32LE(p+16));for(let t=tp;t>0;t+=8){let r=b.readBigUInt64LE(t);if(!r)break;if(r>>63n)imports.push({dll,ordinal:Number(r&65535n)});else imports.push({dll,name:str(off(Number(r))+2)});}}
fs.writeFileSync('code-index.json',JSON.stringify({functions,routes,calls,storage,imports},null,2));
console.log(JSON.stringify({functions:functions.length,ipc:calls.length,imports:imports.length,windowsApis:imports.filter(x=>/USER32|KERNEL32/.test(x.dll)).map(x=>x.name).filter(x=>/Input|Hook|HotKey|Process|File|Foreground|Window/.test(x))}));
