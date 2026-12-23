import http from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {Socket} from 'node:net';
import {makeGame,addPlayer,step,snapshot,cleanInput,HEROES,TICK} from '../shared/engine.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),port=Number(process.env.PORT||3000);
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
 try{let path=decodeURIComponent(new URL(req.url||'/','http://local').pathname);if(path==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,rooms:rooms.size,players:clients.size}));return;}
 if(path==='/')path='/index.html';const isShared=path.startsWith('/shared/');let base=resolve(root,isShared?'shared':'client'),f=resolve(base,'.'+(isShared?path.slice(7):path));if(!f.startsWith(base+'/')){res.writeHead(403);res.end();return;}let data=await readFile(f);res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}
});
type Client={id:string,socket:Socket,buffer:Buffer,room:Room|null,name:string,hero:string,rate:number,window:number,closed:boolean,lastSeen:number};
type Room={code:string,host:string,mode:string,quick:boolean,created:number,members:Client[],state:any,ended:number};
const rooms=new Map<string,Room>(),clients=new Set<Client>();
function frame(op:number,payload:Buffer){let n=payload.length;let head=n<126?Buffer.from([0x80|op,n]):n<=65535?Buffer.from([0x80|op,126,n>>8,n&255]):Buffer.from([0x80|op,127,0,0,0,0,n>>>24,(n>>>16)&255,(n>>>8)&255,n&255]);return Buffer.concat([head,payload]);}
function send(c:Client,o:any){if(c.closed||c.socket.destroyed)return;if(c.socket.writableLength>1024*1024){c.socket.destroy();return;}c.socket.write(frame(1,Buffer.from(JSON.stringify(o))));}
function error(c:Client,message:string){send(c,{type:'error',message});}
function code(){let c;do{c=Array.from(randomBytes(4),n=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[n%26]).join('')}while(rooms.has(c));return c}
function broadcastLobby(r:Room){for(const c of r.members)send(c,{type:'lobby',id:c.id,code:r.code,quick:r.quick,host:c.id===r.host,players:r.members.map(p=>({id:p.id,name:p.name,hero:p.hero}))});}
function leave(c:Client){const r=c.room;c.room=null;if(!r)return;r.members=r.members.filter(x=>x!==c);if(!r.members.length){rooms.delete(r.code);return;}if(r.host===c.id)r.host=r.members[0].id;if(r.state){let p=r.state.players.find((p:any)=>p.id===c.id);if(p){p.input={};p.bot=true;p.name+=' [AI]';}}else broadcastLobby(r);}
function start(r:Room){if(r.state)return;r.state=makeGame(r.mode);for(const p of r.members)addPlayer(r.state,p.id,p.name,p.hero);for(let i=r.members.length;i<6;i++)addPlayer(r.state,'bot-'+r.code+'-'+i,['Nova','Echo','Kestrel','Pulse','Zero','Wraith'][i],Object.keys(HEROES)[i%3],true);for(const c of r.members)send(c,{type:'start',id:c.id,state:snapshot(r.state,c.id)});}
function action(c:Client,m:any){if(!m||typeof m!=='object')return;if(m.type==='ping'){send(c,{type:'pong',t:m.t});return;}
 if(m.type==='input'){if(!c.room?.state)return;const p=c.room.state.players.find((p:any)=>p.id===c.id);if(!p?.alive)return;let a=cleanInput(m);if(a.seq<=p.ack||a.seq<(p.input.seq||0))return;let old=p.input.ability;p.input=a;if(old&&!a.ability)p.input.ability=old;c.lastSeen=Date.now();return;}
 if(m.type==='start'){if(c.room?.host===c.id)start(c.room);else error(c,'Only the host can start');return;}
 if(!['create','quick','join'].includes(m.type))return;if(c.room)leave(c);c.name=typeof m.name==='string'?m.name.trim().slice(0,18)||'Riftwalker':'Riftwalker';c.hero=Object.hasOwn(HEROES,m.hero)?m.hero:'Vanguard';let mode=m.mode==='squads'?'squads':'solo',r:Room|undefined;
 if(m.type==='join'){r=rooms.get(String(m.code||'').toUpperCase());if(!r||r.state||r.members.length>=6){error(c,'Room not found, full or already started');return;}}
 else if(m.type==='quick')r=[...rooms.values()].find(x=>x.quick&&!x.state&&x.mode===mode&&x.members.length<6);
 if(!r){if(rooms.size>=150){error(c,'Server busy');return;}r={code:code(),host:c.id,mode,quick:m.type==='quick',created:Date.now(),members:[],state:null,ended:0};rooms.set(r.code,r);}c.room=r;r.members.push(c);broadcastLobby(r);if(r.members.length===6)start(r);
}
server.on('upgrade',(req,socket:Socket,head)=>{let key=req.headers['sec-websocket-key'];if(req.url!=='/ws'||typeof key!=='string'||req.headers.upgrade?.toLowerCase()!=='websocket'||req.headers['sec-websocket-version']!=='13'||clients.size>=500){socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');return;}const origin=req.headers.origin||'';const allowed=(process.env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(origin){let same=false;try{const parsed=new URL(origin);same=['https:','http:'].includes(parsed.protocol)&&parsed.host===req.headers.host;}catch{}
 if(!same&&!allowed.includes(origin)){socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');return;}}
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');socket.setNoDelay(true);
 const c:Client={id:randomBytes(9).toString('hex'),socket,buffer:Buffer.alloc(0),room:null,name:'Riftwalker',hero:'Vanguard',rate:0,window:Date.now(),closed:false,lastSeen:Date.now()};clients.add(c);
 function parse(chunk:Buffer){c.buffer=Buffer.concat([c.buffer,chunk]);if(c.buffer.length>65536){socket.destroy();return;}while(c.buffer.length>=2){let b=c.buffer,op=b[0]&15,fin=b[0]&128,masked=b[1]&128,n=b[1]&127,off=2;if(!fin||!masked||(b[0]&112)||![1,8,9,10].includes(op)){socket.destroy();return;}if(n===126){if(b.length<4)return;n=b.readUInt16BE(2);off=4;}if(n===127||n>4096||(op>=8&&n>125)){socket.destroy();return;}if(b.length<off+4+n)return;let mask=b.subarray(off,off+4),payload=Buffer.from(b.subarray(off+4,off+4+n));for(let i=0;i<n;i++)payload[i]^=mask[i%4];c.buffer=b.subarray(off+4+n);c.lastSeen=Date.now();if(op===8){socket.end(frame(8,payload));return;}if(op===9){socket.write(frame(10,payload));continue;}if(op===10)continue;if(Date.now()-c.window>1000){c.window=Date.now();c.rate=0;}if(++c.rate>90){socket.destroy();return;}try{action(c,JSON.parse(payload.toString('utf8')))}catch{error(c,'Invalid message')}}}
 socket.on('data',parse);socket.on('error',()=>socket.destroy());socket.on('close',()=>{c.closed=true;clients.delete(c);leave(c)});if(head.length)parse(head);
});
let ticks=0;setInterval(()=>{ticks++;let now=Date.now();for(const r of rooms.values()){if(!r.state){if(r.quick&&((r.members.length>=2&&now-r.created>=5000)||now-r.created>=12000))start(r);continue;}if(!r.state.done){for(const c of r.members){if(now-c.lastSeen>1500){const p=r.state.players.find((p:any)=>p.id===c.id);if(p)p.input={};}}step(r.state,TICK);if(r.state.done){r.ended=now;record(r);}}if(ticks%2===0&&(!r.ended||now-r.ended<5000))for(const c of r.members)send(c,{type:'state',state:snapshot(r.state,c.id)});if(r.ended&&now-r.ended>60000){for(const c of r.members){c.room=null;send(c,{type:'error',message:'Match expired'});}rooms.delete(r.code);}}},1000/30).unref();
setInterval(()=>{for(const c of clients){if(Date.now()-c.lastSeen>90000)c.socket.destroy();else c.socket.write(frame(9,Buffer.from('rift')))}},30000).unref();
let writeChain=Promise.resolve();function record(r:Room){const dir=process.env.DATA_DIR||resolve(root,'data');writeChain=writeChain.then(async()=>{await mkdir(dir,{recursive:true});let all:any[]=[];try{all=JSON.parse(await readFile(resolve(dir,'matches.json'),'utf8'))}catch{}all.push({code:r.code,mode:r.mode,ended:new Date().toISOString(),winner:r.state.winner,players:r.state.players.filter((p:any)=>!p.bot).map((p:any)=>({name:p.name,hero:p.hero,bank:p.bank,kills:p.kills,team:p.team}))});await writeFile(resolve(dir,'matches.json'),JSON.stringify(all.slice(-1000),null,2));}).catch(err=>console.error('Match log:',err.message));}
server.listen(port,'0.0.0.0',()=>console.log('Aether Rift running at http://localhost:'+port));

let stopping=false;
function shutdown(){if(stopping)return;stopping=true;for(const c of clients){send(c,{type:'error',message:'Server restarting; please reconnect.'});c.socket.end(frame(8,Buffer.from([3,233])));}server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),4000).unref();}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
