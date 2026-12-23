export const W=1800,H=1200,TICK=1/30,ROUND=210;
export const HEROES={
 Vanguard:{hp:135,speed:230,color:'#50ddff',abilities:['Dash','Aegis'],cd:[6,12],desc:'Frontline · Dash and energy shield'},
 Phantom:{hp:92,speed:270,color:'#b799ff',abilities:['Blink','Decoy'],cd:[7,13],desc:'Infiltrator · Teleport and vanish'},
 Engineer:{hp:110,speed:240,color:'#ffbd64',abilities:['Turret','Shock trap'],cd:[14,10],desc:'Controller · Deploy and defend'}
};
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const rnd=(a,b)=>a+Math.random()*(b-a);
export function segmentRect(x,y,dx,dy,r){let t0=0,t1=1;for(const [p,d,lo,hi] of [[x,dx,r.x,r.x+r.w],[y,dy,r.y,r.y+r.h]]){if(Math.abs(d)<1e-9){if(p<lo||p>hi)return null;}else{let a=(lo-p)/d,b=(hi-p)/d;if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return null;}}return t0;}
export function sight(a,b,walls){return !walls.some(w=>w.hp>0&&segmentRect(a.x,a.y,b.x-a.x,b.y-a.y,w)!==null);}
export function raycast(p,angle,walls,max=510){const dx=Math.cos(angle)*max,dy=Math.sin(angle)*max;let t=1;for(const w of walls){if(w.hp<=0)continue;const hit=segmentRect(p.x,p.y,dx,dy,w);if(hit!==null)t=Math.min(t,hit);}return {x:p.x+dx*t,y:p.y+dy*t};}
export function canMove(x,y,walls,r=17){return x>r&&x<W-r&&y>r&&y<H-r&&!walls.some(w=>w.hp>0&&x+r>w.x&&x-r<w.x+w.w&&y+r>w.y&&y-r<w.y+w.h);}
export function move(p,dx,dy,walls){if(canMove(p.x+dx,p.y,walls))p.x+=dx;if(canMove(p.x,p.y+dy,walls))p.y+=dy;}
let serial=0;const uid=(s)=>s+(++serial);
export function makeGame(mode='solo'){
 const walls=[];for(let x=210;x<1600;x+=230)for(let y=190;y<1050;y+=190){if(Math.hypot(x-W/2,y-H/2)<220||Math.random()<.23)continue;walls.push({id:uid('w'),x:x+rnd(-45,45),y:y+rnd(-35,35),w:Math.random()<.5?rnd(42,65):rnd(100,150),h:Math.random()<.5?rnd(40,65):rnd(95,140),hp:100});}
 const s={mode,t:0,walls,players:[],drones:[],cores:[],bullets:[],gadgets:[],beacon:{x:W/2,y:H/2},radius:810,done:false,winner:null,events:[]};
 for(let i=0;i<11;i++){const p=free(s);s.drones.push({id:uid('d'),...p,hp:42,max:42,angle:rnd(0,6.28),cool:rnd(0,2),kind:'drone'});}
 for(let i=0;i<10;i++)s.cores.push({id:uid('c'),...free(s)});return s;
}
function free(s){for(let i=0;i<200;i++){let p={x:rnd(70,W-70),y:rnd(70,H-70)};if(canMove(p.x,p.y,s.walls,25)&&dist(p,s.beacon)>105&&s.players.every(q=>dist(p,q)>105))return p;}return {x:W/2,y:H/2};}
export function addPlayer(s,id,name,hero,bot=false){const h=HEROES[hero]||HEROES.Vanguard;let p={id,name,hero:HEROES[hero]?hero:'Vanguard',...free(s),hp:h.hp,max:h.hp,carry:0,bank:0,kills:0,angle:0,shield:0,cloak:0,cd:[0,0],cool:0,extract:0,alive:true,bot,team:s.mode==='squads'?Math.floor(s.players.length/2):s.players.length,input:{},ack:0};s.players.push(p);return p;}
export function cleanInput(v){const n=x=>Number.isFinite(x)?clamp(x,-1,1):0;return {dx:n(v?.dx),dy:n(v?.dy),angle:Number.isFinite(v?.angle)?v.angle%(Math.PI*2):0,fire:!!v?.fire,ability:v?.ability===1?1:v?.ability===2?2:0,seq:Number.isSafeInteger(v?.seq)?Math.max(0,v.seq):0};}
function event(s,text,x,y,kind='info'){s.events.push({id:uid('e'),text,x,y,kind,t:s.t});}
function hurt(s,q,d,attacker){if(q.hp<=0)return;if(q.shield>0)d*=.22;q.hp=Math.max(0,q.hp-d);event(s,String(Math.round(d)),q.x,q.y,'hit');if(q.hp>0)return;if(q.kind==='drone'){s.cores.push({id:uid('c'),x:q.x,y:q.y});if(Math.random()<.4)s.cores.push({id:uid('c'),x:q.x+14,y:q.y-12});return;}q.alive=false;for(let i=0;i<q.carry;i++)s.cores.push({id:uid('c'),x:q.x+rnd(-24,24),y:q.y+rnd(-24,24)});q.carry=0;if(attacker?.alive)attacker.kills++;event(s,q.name+' eliminated',q.x,q.y,'kill');}
function fire(s,p,angle,drone=false){s.bullets.push({id:uid('b'),owner:p.id,team:p.team,x:p.x+Math.cos(angle)*22,y:p.y+Math.sin(angle)*22,vx:Math.cos(angle)*(drone?440:850),vy:Math.sin(angle)*(drone?440:850),life:drone?1.5:.85,dmg:drone?9:16,color:drone?'#ff6262':HEROES[p.hero]?.color||'#ffbd64'});}
function dash(p,s,len){const dx=Math.cos(p.angle),dy=Math.sin(p.angle);for(let i=0;i<len;i+=8){if(!canMove(p.x+dx*8,p.y+dy*8,s.walls))break;p.x+=dx*8;p.y+=dy*8;}}
function ability(s,p,index){if(p.cd[index]>0)return;p.cd[index]=HEROES[p.hero].cd[index];if(p.hero==='Vanguard'){if(index===0)dash(p,s,165);else p.shield=3;}
 else if(p.hero==='Phantom'){if(index===0)dash(p,s,220);else {p.cloak=3.3;s.gadgets.push({id:uid('g'),kind:'decoy',owner:p.id,team:p.team,x:p.x,y:p.y,life:4,cool:0});}}
 else s.gadgets.push({id:uid('g'),kind:index===0?'turret':'trap',owner:p.id,team:p.team,x:p.x,y:p.y,life:index===0?13:20,cool:0});
 event(s,HEROES[p.hero].abilities[index],p.x,p.y,'ability');
}
function enemies(s,p){return [...s.players.filter(q=>q.alive&&q.id!==p.id&&q.team!==p.team&&q.cloak<=0),...s.drones.filter(q=>q.hp>0)];}
function botInput(s,p){let target=s.beacon;const near=enemies(s,p).filter(q=>dist(p,q)<440&&sight(p,q,s.walls)).sort((a,b)=>dist(p,a)-dist(p,b))[0];if(p.carry<2&&s.cores.length)target=s.cores.slice().sort((a,b)=>dist(p,a)-dist(p,b))[0];if(dist(p,s.beacon)>s.radius-55)target=s.beacon;let a=Math.atan2(target.y-p.y,target.x-p.x);if(!canMove(p.x+Math.cos(a)*36,p.y+Math.sin(a)*36,s.walls))for(const off of [1,-1,1.8,-1.8,2.8]){if(canMove(p.x+Math.cos(a+off)*45,p.y+Math.sin(a+off)*45,s.walls)){a+=off;break;}}let walk=dist(p,target)>35?1:0;return {dx:Math.cos(a)*walk,dy:Math.sin(a)*walk,angle:near?Math.atan2(near.y-p.y,near.x-p.x):a,fire:!!near,ability:near&&Math.random()<.025?Math.random()<.5?1:2:0};}
export function step(s,dt=TICK){if(s.done)return;s.t+=dt;s.radius=Math.max(110,810-Math.max(0,s.t-18)*3.7);s.events=s.events.filter(e=>s.t-e.t<2);
 for(const p of s.players){if(!p.alive)continue;const i=p.bot?botInput(s,p):cleanInput(p.input);p.angle=i.angle;p.cool=Math.max(0,p.cool-dt);p.cd=p.cd.map(c=>Math.max(0,c-dt));p.cloak=Math.max(0,p.cloak-dt);p.shield=Math.max(0,p.shield-dt);let mag=Math.max(1,Math.hypot(i.dx,i.dy));move(p,i.dx/mag*HEROES[p.hero].speed*dt,i.dy/mag*HEROES[p.hero].speed*dt,s.walls);if(i.ability){ability(s,p,i.ability-1);if(!p.bot)p.input.ability=0;}if(i.fire&&p.cool<=0){fire(s,p,p.angle);p.cool=.24;p.cloak=0;}p.ack=i.seq||p.ack;
 if(dist(p,s.beacon)>s.radius)hurt(s,p,dt*12,null);if(!p.alive)continue;
 for(let j=s.cores.length-1;j>=0;j--)if(dist(p,s.cores[j])<30){p.carry++;s.cores.splice(j,1);event(s,'CORE +1',p.x,p.y,'core');}
 if(p.carry&&dist(p,s.beacon)<82){p.extract+=dt;if(p.extract>=10){p.bank+=p.carry;event(s,'BANKED +'+p.carry,p.x,p.y,'core');p.carry=0;p.extract=0;}}else p.extract=0;
 }
 for(const d of s.drones){if(d.hp<=0)continue;d.cool-=dt;const q=s.players.filter(p=>p.alive&&p.cloak<=0&&dist(d,p)<360&&sight(d,p,s.walls)).sort((a,b)=>dist(a,d)-dist(b,d))[0];if(q){d.angle=Math.atan2(q.y-d.y,q.x-d.x);if(dist(d,q)>165)move(d,Math.cos(d.angle)*95*dt,Math.sin(d.angle)*95*dt,s.walls);if(d.cool<=0){fire(s,d,d.angle,true);d.cool=1.1;}}else{d.angle+=Math.sin(s.t+d.x)*dt*.35;move(d,Math.cos(d.angle)*40*dt,Math.sin(d.angle)*40*dt,s.walls);}}
 for(const g of s.gadgets){g.life-=dt;g.cool-=dt;const owner=s.players.find(p=>p.id===g.owner);if(!owner||g.life<=0)continue;const q=enemies(s,owner).filter(q=>dist(g,q)<(g.kind==='trap'?69:315)&&sight(g,q,s.walls)).sort((a,b)=>dist(a,g)-dist(b,g))[0];if(q&&g.kind==='trap'){hurt(s,q,48,owner);g.life=0;event(s,'SHOCK',g.x,g.y,'ability');}else if(q&&g.kind==='turret'&&g.cool<=0){hurt(s,q,12,owner);g.cool=.5;event(s,'',q.x,q.y,'hit');}}
 s.gadgets=s.gadgets.filter(g=>g.life>0);for(const b of s.bullets){b.life-=dt;const dx=b.vx*dt,dy=b.vy*dt;let hit=null,t=1;for(const w of s.walls){if(w.hp<=0)continue;const a=segmentRect(b.x,b.y,dx,dy,w);if(a!==null&&a<t){t=a;hit=w;}}const p=s.players.find(p=>p.id===b.owner);const targets=[...s.players.filter(q=>q.alive&&q.id!==b.owner&&(p?q.team!==p.team:true)),...(p?s.drones.filter(d=>d.hp>0):[])];for(const q of targets){const a=segmentRect(b.x,b.y,dx,dy,{x:q.x-15,y:q.y-15,w:30,h:30});if(a!==null&&a<t){hit=q;t=a;}}
 if(hit){b.life=0;if('w'in hit){hit.hp=Math.max(0,hit.hp-b.dmg);if(hit.hp===0)event(s,'COVER DESTROYED',hit.x,hit.y,'ability');}else hurt(s,hit,b.dmg,p);}else{b.x+=dx;b.y+=dy;}}
 s.bullets=s.bullets.filter(b=>b.life>0&&b.x>0&&b.x<W&&b.y>0&&b.y<H);s.drones=s.drones.filter(d=>d.hp>0);
 let aliveTeams=new Set(s.players.filter(p=>p.alive).map(p=>p.team));if(s.t>=ROUND||(s.players.length>1&&aliveTeams.size<=1)){s.done=true;let teams=new Map();for(const p of s.players){const v=teams.get(p.team)||{team:p.team,bank:0,kills:0,hp:0};v.bank+=p.bank;v.kills+=p.kills;v.hp+=p.hp;teams.set(p.team,v);}const winner=[...teams.values()].sort((a,b)=>b.bank-a.bank||b.kills-a.kills||b.hp-a.hp)[0];s.winner=winner?.team??null;}
}
export function snapshot(s,id){const p=s.players.find(p=>p.id===id);let visible=q=>!p?.alive||q.id===id||q.team===p.team&&q.hero||(!q.cloak&&dist(p,q)<540&&sight(p,q,s.walls));return {...s,players:s.players.map(q=>{let {input,...safe}=q;return visible(q)||s.done?safe:{id:q.id,name:q.name,hero:q.hero,team:q.team,alive:q.alive,bank:q.bank,kills:q.kills,hidden:true};}),drones:s.drones.filter(visible),cores:s.cores.filter(visible),bullets:s.bullets.filter(visible),gadgets:s.gadgets.filter(visible),events:s.events.filter(e=>!p?.alive||dist(e,p)<600)};}
