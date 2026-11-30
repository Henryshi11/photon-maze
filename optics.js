/* Beam tracing uses a fixed optical bench so scores are independent of display size. */
(() => {
  "use strict";
  const W = 1000, H = 550;
  const point = (x,y) => ({x,y});
  const segment = (x1,y1,x2,y2,type="mirror") => ({a:point(x1,y1),b:point(x2,y2),type});
  const jewel = pairs => pairs.map(([x,y]) => point(x,y));
  const rooms = [
    {name:"The Gilded Mirror",tone:"#91baff",angle:-11,from:[118,324],to:[880,264],guide:"Aim from the gold lamp to the violet receiver. Click the bench to fire, or set an angle below. Mirrors reflect the beam and crystal bends it.",gems:[jewel([[492,103],[642,369],[344,369]])],rails:[segment(727,210,727,318),segment(267,78,733,78),segment(267,478,733,478)]},
    {name:"Violet Aperture",tone:"#cb9cfb",angle:-4,from:[109,330],to:[880,198],guide:"A ray bends as it enters and leaves the violet glass. Aim just above the receiver and try a small adjustment.",gems:[jewel([[395,117],[603,117],[603,415],[395,415]])],rails:[segment(772,325,772,448)]},
    {name:"The Crown Prism",tone:"#9bd8ff",angle:-17,from:[115,420],to:[871,123],guide:"The two faces of a triangular prism bend the beam in different directions. Watch the exit angle.",gems:[jewel([[500,120],[641,365],[359,365]])],rails:[segment(755,287,851,351)]},
    {name:"Obsidian Cut",tone:"#efa67d",angle:-2,from:[107,335],to:[888,319],guide:"Dark obsidian absorbs a ray. Use the brass rails to carry light around its edge.",gems:[jewel([[373,112],[436,166],[358,188]])],rails:[segment(510,208,510,396,"absorb"),segment(225,86,700,86),segment(240,464,715,464),segment(742,189,821,254)]},
    {name:"Twin Refractions",tone:"#86dfca",angle:-9,from:[111,415],to:[892,159],guide:"Two cut stones share this bench. An oblique entrance changes where the next refraction begins.",gems:[jewel([[350,125],[437,268],[269,268]]),jewel([[645,211],[724,314],[631,397],[557,295]])],rails:[segment(498,320,498,450),segment(741,82,904,82)]},
    {name:"The Astral Vault",tone:"#d6a2ec",angle:2,from:[110,285],to:[881,285],guide:"Find a route through the vault's prism and shutters. A shorter winning path replaces your chamber record.",gems:[jewel([[487,141],[592,274],[485,414],[381,278]])],rails:[segment(280,228,280,348,"absorb"),segment(717,216,717,341,"absorb"),segment(194,78,792,78),segment(196,475,800,475)]}
  ];
  const boundary=[segment(18,18,982,18),segment(982,18,982,532),segment(982,532,18,532),segment(18,532,18,18)];
  const cross=(a,b)=>a.x*b.y-a.y*b.x;
  const direction=angle=>point(Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180));
  function build(spec) {
    const walls=boundary.concat(spec.rails || []);
    for(const polygon of (spec.gems || [])) {
      const area=polygon.reduce((sum,a,i)=>{const b=polygon[(i+1)%polygon.length]; return sum+cross(a,b);},0);
      polygon.forEach((a,i)=>{const b=polygon[(i+1)%polygon.length];walls.push(area>0?{a:b,b:a,type:"glass"}:{a,b,type:"glass"});});
    }
    const optics=walls.map(w=>{const d=Vec2.sub(w.b,w.a);return {...w,d,n:Vec2.normalize(point(-d.y,d.x))};});
    return {...spec,walls:optics,emitter:point(...spec.from),receiver:point(...spec.to),radius:17};
  }
  function trace(room,degrees) {
    const points=[room.emitter],glassExits=[]; let pos=room.emitter,dir=direction(degrees),length=0;
    for(let bounce=0;bounce<(room.limit||15);bounce++){
      let near=Infinity,wall=null;
      for(const w of room.walls){
        const denom=cross(dir,w.d);if(Math.abs(denom)<1e-8)continue;
        const offset=Vec2.sub(w.a,pos),t=cross(offset,w.d)/denom,u=cross(offset,dir)/denom;
        if(t>.025 && t<near && u>=0 && u<=1){near=t;wall=w;}
      }
      if(!wall)break;
      const delta=Vec2.sub(room.receiver,pos),along=Vec2.dot(delta,dir);
      const perp=cross(delta,dir),disc=room.radius*room.radius-perp*perp;
      const hit=disc>=0 ? along-Math.sqrt(disc) : -1;
      if(hit>=0 && hit<=near){points.push(Vec2.add(pos,Vec2.mult(dir,hit)));return {points,glassExits,success:true,length:length+hit};}
      pos=Vec2.add(pos,Vec2.mult(dir,near));points.push(pos);length+=near;
      if(wall.type==="absorb")break;
      const dot=Vec2.dot(dir,wall.n),normal=dot>0?Vec2.mult(wall.n,-1):wall.n;
      const cos=-Vec2.dot(dir,normal);
      let outgoing=Vec2.add(dir,Vec2.mult(normal,2*cos));
      if(wall.type==="glass"){
        const ratio=dot>0?1.5:1/1.5, k=1-ratio*ratio*(1-cos*cos);
        if(k>=0){outgoing=Vec2.add(Vec2.mult(dir,ratio),Vec2.mult(normal,ratio*cos-Math.sqrt(k)));if(dot>0)glassExits.push(points.length-1);}
      }
      dir=Vec2.normalize(outgoing);
    }
    return {points,glassExits,success:false,length};
  }
  function solution(room) {
    let best=null;
    for(let angle=-180;angle<180;angle+=.5){
      const result=trace(room,angle);
      if(result.success && (!best || result.length<best.length))best={angle,length:result.length};
    }
    return best;
  }
  function labyrinth() {
    const rails=MazeGenerator.generate(7,4).map(w=>segment(25+w.x1*950,25+w.y1*500,25+w.x2*950,25+w.y2*500,w.type==="glass"?"absorb":"mirror"));
    const room=build({name:"Endless Labyrinth",tone:"#e2bb81",angle:8,from:[92,93],to:[-1000,-1000],rails,limit:32,guide:"Each new labyrinth has a reachable receiver. Use Reset chamber to draw another layout."});
    // Place a receiver on a traced path so each generated layout has a known shot.
    let fallback=null;
    for(let angle=-80;angle<=80;angle+=2){
      const path=trace(room,angle).points;
      for(let i=2;i<Math.min(8,path.length);i++){
        const a=path[i-1],b=path[i],mid=Vec2.mult(Vec2.add(a,b),.5);
        if(Vec2.dist(a,b)<65 || mid.y<45 || mid.y>505 || mid.x<52 || mid.x>948)continue;
        const distance=Vec2.dist(mid,room.emitter);
        if(!fallback || distance>fallback.distance)fallback={angle,mid,distance};
      }
    }
    if(fallback){room.receiver=fallback.mid;room.hintAngle=fallback.angle;}
    else{const end=trace(room,0).points[1];room.receiver=Vec2.mult(Vec2.add(room.emitter,end),.5);room.hintAngle=0;}
    return room;
  }
  window.PhotonOptics={W,H,rooms,build,trace,solution,labyrinth};
})();