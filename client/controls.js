// One pointer owns one control until it is released, including touch cancellation.
export function joystickVector(dx,dy,radius,deadzone=.09){
  const distance=Math.hypot(dx,dy);
  if(!Number.isFinite(distance)||!Number.isFinite(radius)||radius<=0||distance<=radius*deadzone)return {x:0,y:0};
  const strength=Math.min(1,(distance/radius-deadzone)/(1-deadzone));
  return {x:dx/distance*strength,y:dy/distance*strength};
}
export function bindJoystick(el,onChange,onEngage=()=>{}){
  let pointer=null;
  const knob=el.querySelector('i');
  function paint(v){
    onChange(v);
    const radius=el.getBoundingClientRect().width*.32;
    knob.style.transform='translate('+Math.round(v.x*radius)+'px,'+Math.round(v.y*radius)+'px)';
  }
  function update(e){
    const r=el.getBoundingClientRect();
    paint(joystickVector(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width*.36));
  }
  function reset(){
    const previous=pointer;pointer=null;el.classList.remove('engaged');
    paint({x:0,y:0});
    if(previous!==null){try{if(el.hasPointerCapture(previous))el.releasePointerCapture(previous)}catch{}}
  }
  el.addEventListener('pointerdown',e=>{
    if(pointer!==null || (e.pointerType==='mouse'&&e.button!==0))return;
    e.preventDefault();e.stopPropagation();pointer=e.pointerId;
    onEngage(e);el.classList.add('engaged');
    try{el.setPointerCapture(pointer)}catch{}
    update(e);
  },{passive:false});
  // Window-level tracking is a fallback for mobile browsers that lose capture
  // when a thumb drags outside the visible ring.
  window.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();update(e)}},{passive:false});
  const finish=e=>{if(e.pointerId===pointer)reset()};
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
  el.addEventListener('lostpointercapture',finish);
  return reset;
}
export function bindHold(el,onChange,onEngage=()=>{}){
  let pointer=null;
  const reset=()=>{const old=pointer;pointer=null;onChange(false);el.classList.remove('engaged');if(old!==null){try{if(el.hasPointerCapture(old))el.releasePointerCapture(old)}catch{}}};
  el.addEventListener('pointerdown',e=>{if(pointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;
    e.preventDefault();e.stopPropagation();pointer=e.pointerId;onEngage(e);onChange(true);el.classList.add('engaged');try{el.setPointerCapture(pointer)}catch{}
  },{passive:false});
  const finish=e=>{if(e.pointerId===pointer)reset()};
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);el.addEventListener('lostpointercapture',finish);
  return reset;
}
