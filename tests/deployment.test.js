import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {connect} from 'node:net';import {randomBytes} from 'node:crypto';
test('deployment serves health, PWA and engine, prevents shared traversal and rejects unknown browser origin',async t=>{
 const port=31825,proc=spawn(process.execPath,['server/index.ts'],{env:{...process.env,PORT:String(port),ALLOWED_ORIGINS:'https://allowed.example'},stdio:['ignore','pipe','pipe']});t.after(()=>proc.kill());
 await new Promise((res,rej)=>{let timer=setTimeout(()=>rej(Error('server timeout')),10000);proc.stdout.on('data',v=>{if(v.toString().includes('running')){clearTimeout(timer);res()}});proc.on('error',rej)});
 const base='http://127.0.0.1:'+port;
 for(const path of ['/health','/manifest.json','/sw.js','/shared/engine.js'])assert.equal((await fetch(base+path)).status,200,path);
 assert.equal((await fetch(base+'/shared/%2e%2e%2fserver/index.ts')).status,403);
 function upgrade(origin){return new Promise((res,rej)=>{const sock=connect(port,'127.0.0.1');const key=randomBytes(16).toString('base64');sock.setTimeout(3000,()=>{sock.destroy();rej(Error('timeout'))});sock.on('connect',()=>sock.write(['GET /ws HTTP/1.1','Host: 127.0.0.1:'+port,'Upgrade: websocket','Connection: Upgrade','Sec-WebSocket-Version: 13','Sec-WebSocket-Key: '+key,'Origin: '+origin,'',''].join('\r\n')));sock.once('data',d=>{res(d.toString().split('\r\n')[0]);sock.destroy()});sock.on('error',rej)})}
 assert.match(await upgrade(base),/101 Switching Protocols/);
 assert.match(await upgrade('https://allowed.example'),/101 Switching Protocols/);
 assert.match(await upgrade('https://unknown.example'),/403 Forbidden/);
});
