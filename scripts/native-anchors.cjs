const fs=require('fs'),b=fs.readFileSync('native/age4gamebox-tauri.exe');
const pe=b.readUInt32LE(60),o=pe+24,base=Number(b.readBigUInt64LE(o+24)),st=o+b.readUInt16LE(pe+20);
const sections=Array.from({length:b.readUInt16LE(pe+6)},(_,i)=>{const p=st+i*40;return {name:b.toString('ascii',p,p+8).replace(/\0/g,''),rva:b.readUInt32LE(p+12),size:b.readUInt32LE(p+16),raw:b.readUInt32LE(p+20)}});
const va=p=>{const s=sections.find(s=>p>=s.raw&&p<s.raw+s.size);return s?base+s.rva+p-s.raw:null};
const pdata=sections.find(s=>s.name==='.pdata'),text=sections.find(s=>s.name==='.text');
const ranges=[];for(let p=pdata.raw;p<pdata.raw+pdata.size;p+=12){const a=b.readUInt32LE(p),z=b.readUInt32LE(p+4);if(a&&z>a)ranges.push({begin:base+a,end:base+z});}
const anchors=['SimulationController::Pause (\\d)','aoe:match-started','aoe:match-pause','GAME -- Human Player:','GAME -- Current Steam name is [','Match Started - [ranking =','GAME -- Starting mission:','PostGameResultsPage','last_seen_level_profile_id=','response too large','[hotkeys] could not register','src\\timer.rs','src\\matchup.rs','src\\overlay.rs','src\\hotkeys.rs','src\\remote.rs','src\\files.rs','aoe:overlay-action','set_overlay_size','remote_fetch','sync_write','aoe:matchup-hotspot','aoe:postgame-open','aoe:update-progress'];
const results=[];
for(const value of anchors){let p=b.indexOf(value);if(p<0)continue;const address=va(p),targets=new Set([address]);
 // Also follow Rust pointer/length string slices in read-only data.
 const needle=Buffer.alloc(8);needle.writeBigUInt64LE(BigInt(address));
 for(let x=b.indexOf(needle);x>=0;x=b.indexOf(needle,x+1)){if(va(x))targets.add(va(x));}
 const refs=[];
 for(let x=text.raw;x+7<text.raw+text.size;x++){
  if(![0x48,0x4c].includes(b[x])||![0x8d,0x8b].includes(b[x+1])||(b[x+2]&0xc7)!==5)continue;
  const to=va(x)+7+b.readInt32LE(x+3);if(!targets.has(to))continue;
  const r=ranges.find(r=>va(x)>=r.begin&&va(x)<r.end);
  refs.push({instruction:va(x).toString(16),target:to.toString(16),function:r?{begin:r.begin.toString(16),end:r.end.toString(16)}:null});
 }
 results.push({value,offset:p,address:address.toString(16),candidate_references:refs});
}
fs.writeFileSync('native/anchor-candidates.json',JSON.stringify(results,null,2));
console.log(results.map(r=>({value:r.value,functions:[...new Set(r.candidate_references.map(x=>x.function?.begin))]})));
