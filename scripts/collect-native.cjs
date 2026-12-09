const fs=require('fs'),path=require('path'),crypto=require('crypto');
const roots=['native/bounded-pseudocode','native/targeted-pseudocode'];
const names=[...new Set(roots.flatMap(p=>fs.existsSync(p)?fs.readdirSync(p).filter(f=>f.endsWith('.c')):[]))].sort();
fs.mkdirSync('native/decompiled',{recursive:true});
const records=[];
for(const name of names){let selected=null,attempts=[];
 for(const root of roots){const p=path.join(root,name);if(!fs.existsSync(p))continue;const text=fs.readFileSync(p,'utf8'),success=!text.includes('/* Failed:');attempts.push({path:p,success,bytes:Buffer.byteLength(text)});if(success&&!selected)selected={path:p,text};}
 if(selected)fs.writeFileSync('native/decompiled/'+name,selected.text);
 records.push({file:name,selected:selected?.path??null,status:selected?'pseudocode-emitted':'failed',sha256:selected?crypto.createHash('sha256').update(selected.text).digest('hex'):null,attempts});
}
fs.writeFileSync('native/decompilation-index.json',JSON.stringify(records,null,2));
console.log(JSON.stringify({attempted:records.length,emitted:records.filter(r=>r.selected).length,failed:records.filter(r=>!r.selected).map(r=>r.file)}));
