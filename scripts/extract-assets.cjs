// Extract Rust embedded (path slice, data slice) records; never execute target.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const input = 'D:/Games/AOE4/Age 4 Game Box (Tauri Beta)/age4gamebox-tauri.exe';
const root = path.resolve(__dirname, '..'), output = path.join(root, 'extracted');
const b = fs.readFileSync(input), pe = b.readUInt32LE(60), o = pe + 24;
const base = Number(b.readBigUInt64LE(o + 24)), st = o + b.readUInt16LE(pe + 20);
const sections = Array.from({length:b.readUInt16LE(pe+6)}, (_,i)=>{
  const p=st+i*40; return {name:b.toString('ascii',p,p+8).replace(/\0/g,''),rva:b.readUInt32LE(p+12),size:b.readUInt32LE(p+16),raw:b.readUInt32LE(p+20)};
});
function offset(va) { const s=sections.find(s=>va-base>=s.rva&&va-base<s.rva+s.size); return s ? s.raw+va-base-s.rva : -1; }
function q(p) {const n=b.readBigUInt64LE(p); return n<=BigInt(Number.MAX_SAFE_INTEGER)?Number(n):-1;}
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
fs.mkdirSync(output,{recursive:true});
const records=[], seen=new Set();
for (const section of sections.filter(s=>s.name==='.rdata')) {
  for(let p=section.raw;p+32<section.raw+section.size;p+=8) {
    const kp=offset(q(p)),kl=q(p+8),dp=offset(q(p+16)),dl=q(p+24);
    if(kp<0||dp<0||kl<2||kl>250||dl<1||dp+dl>b.length)continue;
    const key=b.toString('utf8',kp,kp+kl);
    if(!/^\/[A-Za-z0-9_./@ -]+\.(?:js|css|html|json|png|webp|jpg|jpeg|svg|ico|woff2?|ttf|mp3|wav|ogg|txt|map)$/.test(key)||key.includes('..')||seen.has(key))continue;
    const raw=b.subarray(dp,dp+dl);let decoded,encoding;
    try {decoded=zlib.brotliDecompressSync(raw); encoding='brotli';}catch{decoded=raw;encoding='raw';}
    const target=path.resolve(output,'.'+key);if(!target.startsWith(output+path.sep))throw Error('path escape');
    if(fs.existsSync(target))throw Error('refusing overwrite: '+target);
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,decoded);seen.add(key);
    records.push({path:key,record_offset:p,key_offset:kp,data_offset:dp,stored_bytes:dl,decoded_bytes:decoded.length,encoding,sha256:sha(decoded)});
  }
}
fs.writeFileSync(path.join(root,'asset-manifest.json'),JSON.stringify({input,sha256:sha(b),bytes:b.length,sections,records},null,2));
console.log(JSON.stringify({files:records.length,bytes:records.reduce((s,r)=>s+r.decoded_bytes,0),types:records.reduce((s,r)=>(s[path.extname(r.path)]=(s[path.extname(r.path)]||0)+1,s),{})}));
