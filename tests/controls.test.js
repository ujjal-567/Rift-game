import test from 'node:test';import assert from 'node:assert/strict';import {joystickVector} from '../client/controls.js';
test('joystick dead zone suppresses stray movement',()=>{assert.deepEqual(joystickVector(1,1,40),{x:0,y:0})});
test('joystick respects cardinal and diagonal movement',()=>{assert.deepEqual(joystickVector(50,0,40),{x:1,y:0});assert.equal(joystickVector(0,-50,40).y,-1);let v=joystickVector(-60,60,40);assert.ok(v.x<0&&v.y>0);assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-9)});
test('proportional joystick sensitivity is bounded',()=>{let v=joystickVector(20,0,40);assert.ok(v.x>.4&&v.x<.5);assert.equal(joystickVector(1000,0,40).x,1);assert.deepEqual(joystickVector(NaN,0,40),{x:0,y:0});});
import {bindJoystick,bindHold} from '../client/controls.js';
class FakeControl extends EventTarget{
 constructor(x,y){super();this.x=x;this.y=y;this.captured=new Set();this.knob={style:{}};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x)};}
 querySelector(){return this.knob}
 getBoundingClientRect(){return {left:this.x,top:this.y,width:110,height:110}}
 setPointerCapture(id){this.captured.add(id)}
 hasPointerCapture(id){return this.captured.has(id)}
 releasePointerCapture(id){this.captured.delete(id)}
}
function pointer(target,type,id,x=0,y=0){const event=new Event(type,{cancelable:true});Object.defineProperties(event,{pointerId:{value:id},clientX:{value:x},clientY:{value:y},pointerType:{value:'touch'},button:{value:0}});target.dispatchEvent(event)}
test('independent touch IDs move and aim simultaneously, release and cancel separately',()=>{
 globalThis.window=new EventTarget();
 const left=new FakeControl(10,100),right=new FakeControl(240,100);let move,aim;
 const releaseLeft=bindJoystick(left,v=>move=v),releaseRight=bindJoystick(right,v=>aim=v);
 pointer(left,'pointerdown',1,65,155);pointer(window,'pointermove',1,105,155);
 pointer(right,'pointerdown',2,295,155);pointer(window,'pointermove',2,295,115);
 assert.ok(move.x>.9&&aim.y<-.9);
 pointer(left,'pointerdown',3,10,155);pointer(window,'pointermove',3,10,155);assert.ok(move.x>.9,'a second thumb cannot steal the first joystick');
 pointer(window,'pointerup',2);assert.deepEqual(aim,{x:0,y:0});assert.ok(move.x>.9);
 pointer(window,'pointercancel',1);assert.deepEqual(move,{x:0,y:0});assert.equal(left.classes.has('engaged'),false);
 releaseLeft();releaseRight();
});
test('hold fire releases only when its own pointer ends',()=>{globalThis.window=new EventTarget();const button=new FakeControl(0,0);let fire=false;const reset=bindHold(button,v=>fire=v);pointer(button,'pointerdown',4,10,10);assert.equal(fire,true);pointer(window,'pointerup',5);assert.equal(fire,true);pointer(window,'pointercancel',4);assert.equal(fire,false);pointer(button,'pointerdown',6,10,10);reset();assert.equal(fire,false);});
