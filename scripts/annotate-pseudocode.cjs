const fs=require('fs'),path=require('path');
const b=fs.readFileSync('native/age4gamebox-tauri.exe'),m=JSON.parse(fs.readFileSync('asset-manifest.json'));
const base=0x140000000,sections=m.sections;
function literal(address){const s=sections.find(s=>address-base>=s.rva&&address-base<s.rva+s.size);if(!s||s.name!=='.rdata')return null;
 const p=s.raw+address-base-s.rva;let end=b.indexOf(0,p);end=Math.min(end<0?p+180:end,p+180);const text=b.toString('utf8',p,end).split(/[\ufffd\x00-\x1f]/)[0];
 if(text.length<3||text.includes('*/'))return null;return text;}
fs.mkdirSync('native/annotated-pseudocode',{recursive:true});
for(const file of fs.readdirSync('native/decompiled').filter(x=>x.endsWith('.c'))){const s=fs.readFileSync('native/decompiled/'+file,'utf8');
 const out=s.replace(/\b(?:UNK|DAT|s)_[0-9a-f]{9,16}\b/g,token=>{const a=parseInt(token.slice(token.indexOf('_')+1),16),text=literal(a);return text?token+' /* literal prefix: '+JSON.stringify(text)+' */':token;});
 fs.writeFileSync('native/annotated-pseudocode/'+file,out);
}
