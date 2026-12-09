const fs=require('fs'),crypto=require('crypto');
const b=fs.readFileSync('D:/Games/AOE4/Age 4 Game Box (Tauri Beta)/age4gamebox-tauri.exe');
const strings=[...b.toString('latin1').matchAll(/[\x20-\x7e]{8,}/g)].map(m=>({offset:m.index,text:m[0]}));
const selected=strings.filter(r=>/src\\|src-tauri|\.rs\b|https:\/\/|\.json\b|SendInput|RegisterHotKey|ReadProcessMemory|GetForegroundWindow/.test(r.text)&&r.text.length<12000);
fs.mkdirSync('native',{recursive:true});fs.writeFileSync('native/strings.json',JSON.stringify(selected,null,2));
console.log(selected.filter(r=>/src\\|src-tauri/.test(r.text)).map(r=>r.text).join('\n').slice(0,9000));
