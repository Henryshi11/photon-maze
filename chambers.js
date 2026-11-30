(() => {
  "use strict";
  const O=window.PhotonOptics, art=window.OpticalArt, $=id=>document.getElementById(id);
  const canvas=$("board"), ctx=canvas.getContext("2d"), plate=document.createElement("canvas");
  const chamber=$("room"), slider=$("angle"), cleared=$("win"), fire=$("fire");
  if(!ctx){$("message").textContent="This game needs a browser with Canvas support.";return;}
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const recordKey="photon-maze/chamber-records-v1";
  let records={};
  try{const parsed=JSON.parse(localStorage.getItem(recordKey));if(parsed && typeof parsed==="object")records=parsed;}catch{}
  let index=0,room,angle=0,guideRay, shots=0, history=[],flight=null, won=false, autoHint=null, frame=0;
  const endless=O.rooms.length;
  [...O.rooms.map(r=>r.name),"Endless Labyrinth"].forEach((name,i)=>chamber.add(new Option((i===endless?"∞":String(i+1).padStart(2,"0"))+" · "+name,i)));
  const round=v=>Math.round(v).toLocaleString("en-CA");
  function scoreFor(i){const v=records[i];return typeof v==="number" && Number.isFinite(v) && v>0 ? v : null;}
  function showStats(){
    $("shots").textContent=shots;
    const best=scoreFor(index);$("best").textContent=best && index!==endless ? round(best) : "—";
    const finished=O.rooms.filter((_,i)=>scoreFor(i)).length;
    $("progress").textContent=finished+" / "+endless+" chambers cleared";
  }
  function resize(){
    const rect=canvas.getBoundingClientRect();
    const width=Math.max(1,Math.min(1900,Math.round(rect.width*Math.min(2,window.devicePixelRatio || 1))));
    const height=Math.round(width*O.H/O.W);
    if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
    plate.width=width;plate.height=height;
    const p=plate.getContext("2d");p.setTransform(width/O.W,0,0,height/O.H,0,0);
    art.backdrop(p,O.W,O.H,room.tone);
    for(const crystal of room.gems || [])art.crystal(p,crystal,room.tone);
    for(const wall of room.walls)art.wall(p,wall.a,wall.b,wall.type);
    draw();
  }
  function aim(value){
    const degrees=Math.round(value*4)/4;
    angle=degrees>180 ? degrees-360 : degrees< -180 ? degrees+360 : degrees;
    slider.value=String(angle);$("degrees").textContent=angle.toFixed(2).replace(/\.?0+$/,"")+"°";
    if(angle===0)$("degrees").textContent="0°";
    guideRay=O.trace(room,angle);
    guideRay.points=guideRay.points.slice(0,4);
    if(!flight)draw();
  }
  function reset(number,same=false){
    if(frame)cancelAnimationFrame(frame);
    frame=0;flight=null;history=[];won=false;shots=0;autoHint=null;cleared.hidden=true;
    fire.disabled=false;slider.disabled=false;$("hint").disabled=false;$("message").textContent="";
    index=number;chamber.value=String(index);
    if(!same || !room)room=index===endless?O.labyrinth():O.build(O.rooms[index]);
    $("chapter").textContent=index===endless?"Procedural chamber":"Chamber "+String(index+1).padStart(2,"0")+" / "+String(endless).padStart(2,"0");
    $("room-name").textContent=room.name;$("guide").textContent=room.guide;
    $("advance").textContent=index===endless?"New labyrinth":index===endless-1?"Enter the labyrinth":"Next chamber";
    plate.width=0;guideRay=null;aim(room.angle);showStats();resize();
  }
  function draw(time=performance.now()){
    if(!room || !plate.width)return;
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(plate,0,0);
    ctx.setTransform(canvas.width/O.W,0,0,canvas.height/O.H,0,0);
    history.forEach((shot,i)=>art.beam(ctx,shot.points,{hue:shot.hue,progress:1,age:i===history.length-1?.34:.82,success:shot.success,glassExits:shot.glassExits}));
    if(!flight && !won && guideRay?.points.length){
      art.beam(ctx,guideRay.points,{hue:215,progress:1,age:.30,glassExits:guideRay.glassExits});
      art.beam(ctx,guideRay.points.slice(0,2),{preview:true,progress:1});
    }
    if(flight)art.beam(ctx,flight.points,{inFlight:true,hue:flight.hue,progress:Math.min(1,(time-flight.start)/flight.duration),success:flight.success,glassExits:flight.glassExits});
    art.lens(ctx,room.emitter.x,room.emitter.y,19,false,angle*Math.PI/180,time/1000);
    art.lens(ctx,room.receiver.x,room.receiver.y,room.radius,true,0,time/1000,won);
  }
  function finish(shot){
    history.push(shot);if(history.length>3)history.shift();
    flight=null;won=shot.success;fire.disabled=won;slider.disabled=won;$("hint").disabled=won;
    if(won){
      if(index<endless && (!scoreFor(index) || shot.length<scoreFor(index))){
        records[index]=shot.length;try{localStorage.setItem(recordKey,JSON.stringify(records));}catch{}
      }
      $("result").textContent=round(shot.length)+" path units · "+shots+" "+(shots===1?"shot":"shots");
      cleared.hidden=false;$("message").textContent="";$("win-heading").focus({preventScroll:true});
    }else{
      $("message").textContent=shots===1?"The receiver is still dark. Follow the trail and adjust your angle.":"Missed. Last path "+round(shot.length)+" units.";
    }
    showStats();draw();
  }
  function tick(time){
    frame=0;if(!flight)return;
    draw(time);
    if(time-flight.start>=flight.duration)finish(flight);
    else frame=requestAnimationFrame(tick);
  }
  function shoot(){
    if(flight || won)return;
    const shot=O.trace(room,angle);shots++;showStats();
    shot.hue=[203,267,174,37][(shots-1)%4];shot.start=performance.now();shot.duration=Math.min(1100,Math.max(420,shot.length*.39));
    fire.disabled=true;slider.disabled=true;$("hint").disabled=true;$("message").textContent="";
    if(motion.matches){finish(shot);return;}
    flight=shot;frame=requestAnimationFrame(tick);
  }
  function pointerAngle(event){
    const rect=canvas.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width*O.W-room.emitter.x,y=(event.clientY-rect.top)/rect.height*O.H-room.emitter.y;
    if(Math.hypot(x,y)>1)aim(Math.atan2(y,x)*180/Math.PI);
  }
  canvas.addEventListener("pointermove",event=>{if(!flight && !won && event.pointerType==="mouse")pointerAngle(event);});
  canvas.addEventListener("click",event=>{if(!won && !flight){pointerAngle(event);shoot();}});
  canvas.addEventListener("keydown",event=>{
    if(flight || won)return;
    if(event.key==="Enter" || event.key===" "){event.preventDefault();shoot();}
    else if(["ArrowRight","ArrowLeft"].includes(event.key)){event.preventDefault();aim(angle+(event.key==="ArrowRight"?1:-1)*(event.shiftKey?.25:2));}
  });
  slider.addEventListener("input",()=>aim(Number(slider.value)));fire.addEventListener("click",shoot);
  chamber.addEventListener("change",()=>reset(Number(chamber.value)));
  $("reset").addEventListener("click",()=>reset(index));$("replay").addEventListener("click",()=>{reset(index,true);fire.focus();});
  $("advance").addEventListener("click",()=>{reset(Math.min(index+1,endless));fire.focus();});
  $("trails").addEventListener("click",()=>{history=[];draw();});
  $("hint").addEventListener("click",()=>{
    if(flight||won)return;
    autoHint??=room.hintAngle ?? O.solution(room)?.angle;
    if(autoHint!=null){aim(autoHint);$("message").textContent="A path is aligned. Fire the beam to see it travel.";}
  });
  const material = new Image();
  material.addEventListener("load",()=>{art.setMaterial(material);resize();});
  material.src="prism-study.webp";
  reset(0); if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);else window.addEventListener("resize",resize);
})();