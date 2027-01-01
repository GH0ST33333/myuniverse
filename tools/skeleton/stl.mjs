// Reads one bone: welds its triangles into a mesh.
import fs from 'fs';
export const PICK=fs.readFileSync('tools/skeleton/pick.tsv','utf8').trim().split('\n').map(l=>l.split('\t'));
export function loadStl(id){ const b=fs.readFileSync(`work/bones/stl/${id}.stl`); const n=b.readUInt32LE(80); const map=new Map(), V=[], I=new Uint32Array(n*3); let o=84; for(let i=0;i<n;i++){ o+=12; for(let k=0;k<3;k++){ const x=b.readFloatLE(o),y=b.readFloatLE(o+4),z=b.readFloatLE(o+8); o+=12; const key=Math.round(x*200)+','+Math.round(y*200)+','+Math.round(z*200); let v=map.get(key); if(v===undefined){ v=V.length/3; map.set(key,v); V.push(x,y,z); } I[i*3+k]=v; } o+=2; } return { v:new Float32Array(V), i:I }; }
export const bbox=v=>{ const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9]; for(let i=0;i<v.length;i+=3) for(let k=0;k<3;k++){ a[k]=Math.min(a[k],v[i+k]); b[k]=Math.max(b[k],v[i+k]); } return [a,b]; };
