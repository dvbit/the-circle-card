// Checks that the card draws what the component draws, on 2600 random layers.
//   git clone https://github.com/dvbit/the-circle
//   g++ -std=gnu++20 -Ithe-circle/tests/stubs -Ithe-circle/components/the_circle tests/render.cpp -o /tmp/render
//   node tests/compare.mjs /tmp/render
import {loadCard} from '../tools/make-animations.mjs';import {execFileSync} from 'child_process';
const {LedEngine}=loadCard();let r=7;const R=()=>(r=(r*48271)%2147483647)/2147483647;const pick=a=>a[Math.floor(R()*a.length)];
const cs=[];for(let k=0;k<2600;k++){const t=1+k%13;const P={1:()=>[pick([0,359,R()*360]),pick([0,3,20])],2:()=>[R()*360|0,R()*360|0],3:()=>[R()*360|0,R()*360|0,pick([0,1])],5:()=>[R()*360|0,R()*360|0],6:()=>[R()*90|0,R()*90|0,R()*90|0,R()*90|0],7:()=>[30,.1,1],8:()=>[2,12,pick([0,1])],9:()=>[5],10:()=>[2,.5],11:()=>[.25,10],12:()=>[10,20,pick([0,1])],13:()=>[pick([0,1,2]),2]}[t]?.()||[];while(P.length<4)P.push(0);
cs.push({t,p:P.map(x=>+x.toFixed(3)),int:pick([255,100,0]),b:pick([0,1]),v:pick([0,100,-1,+(R()*100).toFixed(2)]),mn:0,mx:pick([100,50]),on:t===13?1:pick([0,1]),now:R()*600000|0,n:pick([263,133])});}
const out=execFileSync(process.argv[2],{input:cs.map(c=>[c.t,...c.p,c.int,c.b,c.v,c.mn,c.mx,c.on,c.now,c.n].join(' ')).join('\n'),maxBuffer:1e9}).toString().trim().split('\n');
const bad={},tot={};cs.forEach((c,k)=>{const w=out[k].trim().split(' ').map(s=>s.split(',').map(Number));const g=LedEngine.render([{i:0,t:c.t,p:c.p,c:[[200,100,50],[10,220,90],[0,0,255],[90,9,99]],int:c.int,eid:c.b?'x':undefined,hv:c.v,vn:c.mn,vx:c.mx,th:{on:c.on}}],c.n,c.now);
let d=0;g.forEach((x,i)=>{if(x.some((y,j)=>Math.abs(y-w[i][j])>2))d++});tot[c.t]=(tot[c.t]||0)+1;if(d>1){(bad[c.t]??=[]).push([d,JSON.stringify(c)])}});
console.log('cases',cs.length);for(const t in bad)console.log(t,bad[t].length+'/'+tot[t],bad[t][0]);
if (Object.keys(bad).length) process.exit(1);
