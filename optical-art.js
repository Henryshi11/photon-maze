/* Canvas artwork for the optical bench. Geometry is expressed in board units. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  let material = null;
  function setMaterial(image) {
    material = image && image.naturalWidth > 0 && image.naturalHeight > 0 ? image : null;
  }
  const limit = (n, min, max) => Math.max(min, Math.min(max, n));
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function random(seed) {
    let n = seed >>> 0;
    return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
  }
  function gradient(g, stops) {
    stops.forEach(([offset, color]) => g.addColorStop(offset, color));
    return g;
  }
  function gold(c, x, y, X, Y) {
    return gradient(c.createLinearGradient(x, y, X, Y), [
      [0, '#4c2c20'], [.13, '#a87837'], [.25, '#ffe7a5'], [.32, '#966426'],
      [.48, '#f4ce76'], [.58, '#fff2c2'], [.67, '#a36e2e'], [.83, '#613e26'], [1, '#dfae5f']
    ]);
  }
  function path(c, points, close = false) {
    c.beginPath(); c.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
    if (close) c.closePath();
  }
  function polygon(c, points, fill) { path(c, points, true); c.fillStyle = fill; c.fill(); }
  function stroke(c, pts, color, width) { path(c, pts); c.lineWidth = width; c.strokeStyle = color; c.stroke(); }
  function circle(c, x, y, r, color, width = 0) {
    if (r <= 0) return;
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (width) { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
    else { c.fillStyle = color; c.fill(); }
  }
  function glow(c, x, y, r, middle, edge = 'rgba(0,0,0,0)') {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, middle); g.addColorStop(1, edge);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function star(c, x, y, r, color) {
    c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y, x, y - r * 1.4);
    c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r * 1.4);
    c.quadraticCurveTo(x, y, x - r, y); c.fillStyle = color; c.fill();
  }

  // Crystal outcrops belong to the background. Only the brightly edged optics in
  // the playing field participate in ray collisions.
  function outcrop(c, x, y, size, rotation, hue) {
    c.save(); c.translate(x, y); c.rotate(rotation); c.scale(size, size);
    const tip = {x:.13,y:-1}, left = {x:-.27,y:-.34}, right = {x:.31,y:-.39};
    const bottom = {x:0,y:.08}, seam = {x:.04,y:-.29};
    const facets = [[tip,left,seam],[tip,seam,right],[left,bottom,seam],[seam,bottom,right]];
    const colors = [`hsl(${hue} 58% 22%)`,`hsl(${hue+11} 53% 14%)`,`hsl(${hue+13} 64% 13%)`,`hsl(${hue-19} 64% 24%)`];
    facets.forEach((face,i)=>polygon(c,face,colors[i]));
    if (material) {
      c.save(); path(c,[tip,left,bottom,right],true); c.clip(); c.globalAlpha=.28;
      c.drawImage(material,151,329,108,65,-.29,-1.02,.62,1.12); c.restore();
    }
    stroke(c,[left,tip,right],`hsla(${hue-28} 75% 70% / .42)`,.012);
    stroke(c,[tip,seam,bottom],`hsla(${hue+9} 80% 74% / .30)`,.009);
    c.restore();
  }

  function backdrop(c, w, h, theme = '#9dcaff') {
    c.save(); c.scale(w / 1000, h / 550);
    const g = gradient(c.createLinearGradient(80, 0, 905, 590), [[0,'#0e142f'], [.34,'#0a172f'], [.61,'#11233b'], [1,'#16152e']]);
    c.fillStyle = g; c.fillRect(0, 0, 1000, 550);
    glow(c, 113, 78, 218, '#2c447783'); glow(c, 858, 455, 244, '#33415f7a');
    glow(c, 738, 33, 220, '#52477757');
    c.save(); c.globalAlpha = .095; glow(c, 480, 290, 380, theme); c.restore();

    const rng = random(68217);
    // A distant dust lane, fine enough to keep the luminous trajectories clear.
    c.save(); c.translate(735, 63); c.rotate(-.32); c.scale(1, .38);
    glow(c, 0, 0, 86, '#61588968'); glow(c, 0, 0, 27, '#ba98a550');
    for (let i = 0; i < 580; i++) {
      const t = rng(), r = 5 + 90 * t, angle = 7.1 * t + (i % 2) * Math.PI + (rng() - .5) * .86;
      circle(c, Math.cos(angle) * r, Math.sin(angle) * r, .3 + rng() * 1.05, `rgba(190,169,218,${(1-t)*.20+.025})`);
    }
    c.restore();
    for (let i = 0; i < 295; i++) {
      const x = rng() * 1000, y = rng() * 550, strength = rng();
      if (strength > .984) star(c, x, y, 2.4 + strength, '#c3d4fb79');
      else circle(c, x, y, .28 + strength * .64, `rgba(174,197,235,${.05 + strength * .24})`);
    }

    // Each chamber has its own small star atlas etched into the top bezel.
    const starfield = random(parseInt(theme.slice(1),16) || 11);
    let prior = null;
    c.save();
    for (let i=0; i<9; i++) {
      const p={x:42+i*15+starfield()*8,y:32+starfield()*28};
      if(prior) stroke(c,[prior,p],theme+"50",.6);
      circle(c,p.x,p.y,1+starfield()*1.3,theme+"ac");
      if(i===2||i===7)star(c,p.x,p.y,3.35,"#ffedc8bc");
      prior=p;
    }
    c.restore();

    // Recessed celestial instrument scale under the board.
    c.save(); c.translate(488, 282); c.scale(1, .96);
    for (const r of [115, 120, 174, 226, 231]) circle(c, 0, 0, r, '#bcc6cb12', .8);
    for (let i = 0; i < 96; i++) {
      const a = i * TAU / 96, l = i % 8 === 0 ? 9 : 3;
      stroke(c,[{x:Math.cos(a)*226,y:Math.sin(a)*226},{x:Math.cos(a)*(226-l),y:Math.sin(a)*(226-l)}],'#c2bac425',.8);
    }
    c.restore();
    for (let i = 0; i < 20; i++) {
      const bottom = i % 2 === 0, right = i % 4 < 2;
      const margin = Math.pow(rng(), 2) * 225;
      const x = right ? 1015 - margin : margin - 15;
      const y = bottom ? 572 + rng()*12 : -15 - rng()*15;
      const size = 17 + (1 - margin / 260) * rng() * 78;
      outcrop(c,x,y,size,bottom?(rng()-.55)*.83:Math.PI+(rng()-.5)*.82,210+rng()*44);
    }
    // Four machined corner clamps define the physical edge of the optical table.
    c.save(); c.lineJoin = 'round';
    for (const [x,y,sx,sy] of [[0,0,1,1],[1000,0,-1,1],[0,550,1,-1],[1000,550,-1,-1]]) {
      c.save(); c.translate(x,y); c.scale(sx,sy);
      stroke(c,[{x:6,y:40},{x:6,y:15},{x:15,y:6},{x:78,y:6}],'#d3ab694b',1);
      stroke(c,[{x:11,y:30},{x:11,y:19},{x:19,y:11},{x:42,y:11}],'#d4bd834b',.7);
      polygon(c,[{x:10,y:12},{x:14,y:8},{x:18,y:8},{x:10,y:16}],'#cfb7778c');
      c.restore();
    }
    c.restore(); c.restore();
  }

  // Keep the original cut of the illustrated stone: each source vertex maps
  // exactly onto one collision vertex, even when a chamber rotates its prism.
  function veneer(c, points, left, top, right, bottom) {
    if (!material) return;
    c.save(); path(c,points,true); c.clip(); c.globalAlpha=.91;
    if (points.length===3) {
      let apex=0;
      for(let i=1;i<3;i++) if(points[i].y<points[apex].y)apex=i;
      const p=points[apex]; let q=points[(apex+1)%3],r=points[(apex+2)%3];
      const cross=(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
      if(cross<0)[q,r]=[r,q];
      // Source triangle, clockwise from its apex, in the 510 × 768 master.
      const sx=material.naturalWidth/510, sy=material.naturalHeight/768;
      const ax=209*sx, ay=160*sy, ux=119*sx, uy=259*sy, vx=-145*sx, vy=261*sy;
      const determinant=ux*vy-uy*vx;
      const a=((q.x-p.x)*vy-(r.x-p.x)*uy)/determinant;
      const b=((q.y-p.y)*vy-(r.y-p.y)*uy)/determinant;
      const d=((r.y-p.y)*ux-(q.y-p.y)*vx)/determinant;
      const k=((r.x-p.x)*ux-(q.x-p.x)*vx)/determinant;
      c.transform(a,b,k,d,p.x-a*ax-k*ay,p.y-b*ax-d*ay);
      c.drawImage(material,0,0);
    } else {
      c.globalAlpha=.72;
      c.drawImage(material,147,321,109,73,left,top,right-left,bottom-top);
    }
    c.restore();
  }

  function crystal(c, points, theme = '#83c5fe') {
    if (!points || points.length < 3) return;
    c.save();
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const left = Math.min(...xs), top = Math.min(...ys), right = Math.max(...xs), bottom = Math.max(...ys);
    const middle = points.reduce((acc,p)=>({x:acc.x+p.x/points.length,y:acc.y+p.y/points.length}),{x:0,y:0});
    const hearth = mix(middle,points[0],.18);
    const glass = gradient(c.createLinearGradient(left,top,right,bottom),[[0,'#9bdcffb8'],[.22,'#384cb1cb'],[.47,'#162790bf'],[.69,'#8879e3b5'],[.87,'#28759ac9'],[1,'#50bfd9c4']]);
    polygon(c,points,glass);
    const faceColors = ['#6d9ee8a8','#17277fbd','#c3e8ff80','#7647c2aa','#299fc397','#373ea7a8','#3d9a9ba1','#8e62cb97'];
    points.forEach((a,i)=>{
      const b = points[(i+1)%points.length], split = mix(a,b,i%2?.40:.61);
      const crown = mix(hearth,split,.58), ridge = mix(a,hearth,.39);
      const faces=[[a,split,ridge],[split,crown,ridge],[hearth,ridge,crown],[hearth,crown,b],[crown,split,b]];
      faces.forEach((f,k)=>polygon(c,f,faceColors[(i*3+k)%faceColors.length]));
      stroke(c,[a,ridge,hearth,b],'#d3eafca1',.85);
      stroke(c,[split,crown,hearth],'#6ef9ff75',.75);
      // Iridescent highlights run inside the bevel instead of expanding collision geometry.
      const p1=mix(a,b,.08), p2=mix(a,b,.39), p3=mix(p2,hearth,.13);
      const fire=gradient(c.createLinearGradient(p1.x,p1.y,p2.x,p2.y),[[0,'#74e8fd10'],[.26,'#84f2dfb3'],[.54,'#fff1bdba'],[.80,'#d480dfad'],[1,'#8ab6fe35']]);
      polygon(c,[p1,p2,p3],fire);
    });
    veneer(c,points,left,top,right,bottom);
    path(c, points, true); c.strokeStyle = '#ece8ff'; c.lineWidth = 1.2; c.stroke();
    const inlay=points.map(p=>mix(p,middle,.022));
    path(c,inlay,true); c.strokeStyle=gold(c,left,top,right,bottom); c.lineWidth=1.15; c.stroke();
    const scale = Math.min(right-left,bottom-top);
    if (scale>40) { glow(c,hearth.x,hearth.y,Math.min(scale*.22,24),'#c5dffd59'); star(c,hearth.x,hearth.y,2.8,'#fff3deea'); }
    c.save(); c.globalAlpha=.07; polygon(c,points,theme); c.restore(); c.restore();
  }

  function wall(c, a, b, type) {
    const length = distance(a,b);
    if (length < .01) return;
    c.save(); c.translate(a.x,a.y); c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    if(type === 'glass') {
      stroke(c,[{x:0,y:0},{x:length,y:0}],'#244e809e',4);
      stroke(c,[{x:0,y:0},{x:length,y:0}],'#b4f6ffe0',1.45);
      stroke(c,[{x:length*.13,y:1.45},{x:length*.58,y:1.45}],'#e5b5ffcf',.85);
    } else if(type === 'absorb' || type === 'obsidian' || type === 'absorber') {
      c.fillStyle='#0b1022'; c.fillRect(0,-4,length,8);
      stroke(c,[{x:0,y:-3.5},{x:length,y:-3.5}],'#9e668c',1.3);
      for(let u=4;u<length-4;u+=11) stroke(c,[{x:u,y:2.4},{x:u+3.2,y:-2.4}],'#553e5d',1);
    } else {
      const metal=gradient(c.createLinearGradient(0,-4,0,4),[[0,'#47301e'],[.22,'#fff1bd'],[.40,'#ad8447'],[.55,'#232e4d'],[.67,'#899baf'],[.84,'#d0ecfa'],[1,'#4d5368']]);
      c.fillStyle='#040916b5'; c.fillRect(0,-2,length,8); c.fillStyle=metal; c.fillRect(0,-3.8,length,7.6);
      stroke(c,[{x:0,y:0},{x:length,y:0}],'#c3f5ffb0',.9);
      if(length>35) stroke(c,[{x:length*.18,y:-2.65},{x:length*.4,y:-2.65}],'#fff7c9ca',1);
      // Narrow ferrules visually distinguish a mirror from the cold blue glass.
      for(const u of [0,length]) {
        circle(c,u,0,3.7,'#513b2d'); circle(c,u,0,2.9,gold(c,u-3,-3,u+3,3)); circle(c,u,0,1,'#605039');
      }
    }
    c.restore();
  }

  function lens(c, x, y, r, receiver, angle = 0, time = 0, lit = false) {
    if (!(r > 0)) return;
    c.save(); c.translate(x,y); c.scale(r/16,r/16);
    const accent = receiver ? '#e8baff' : '#9ae8ff';
    const glowColor = receiver ? (lit?'#ffcc8ab8':'#b474e055') : '#46baff68';
    glow(c,0,0,27+(lit?6:0),glowColor);
    c.save(); c.rotate(angle || 0);
    if(!receiver) {
      const barrel=gold(c,8,-6,22,7);
      polygon(c,[{x:6,y:-7},{x:15,y:-6},{x:22,y:-3.7},{x:22,y:3.7},{x:15,y:6},{x:6,y:7}],barrel);
      stroke(c,[{x:11,y:0},{x:22,y:0}],'#c6faff',2.4); stroke(c,[{x:20,y:-3.8},{x:20,y:3.8}],'#fcf3bd',1);
    }
    c.restore();
    circle(c,0,0,16.4,'#0a111d'); circle(c,0,0,15.6,gold(c,-16,-14,17,14));
    circle(c,0,0,13.65,'#312b37'); circle(c,0,0,12.8,gold(c,15,12,-14,-13),1.45);
    for(let i=0;i<20;i++) {
      const a=TAU*i/20; const inner = i%5 === 0 ? 13.45:14.16;
      stroke(c,[{x:Math.cos(a)*inner,y:Math.sin(a)*inner},{x:Math.cos(a)*15.05,y:Math.sin(a)*15.05}],i%5===0?'#fff6be':'#705130',.7);
    }
    const iris=gradient(c.createRadialGradient(-3,-4,0,0,0,12),[[0,receiver?'#ffe4ef':'#dcfafc'],[.15,receiver?'#cf98e4':'#61cff9'],[.52,receiver?'#703d86':'#17639c'],[.82,receiver?'#34234b':'#16395e'],[1,'#0e1929']]);
    circle(c,0,0,11.6,iris);
    const blades = receiver ? 6:8;
    for(let i=0;i<blades;i++) {
      const a=TAU*i/blades+(receiver?.26:-.16), b=a+TAU/blades;
      const s={x:10.8*Math.cos(a),y:10.8*Math.sin(a)}, t={x:10.8*Math.cos(b),y:10.8*Math.sin(b)}, p={x:3.7*Math.cos(a+.85),y:3.7*Math.sin(a+.85)};
      polygon(c,[s,t,p],i%2===0?'#f8d5fb45':'#0e234a63');stroke(c,[s,p],i%2===0?'#faf1e87e':'#adcdf365',.58);
    }
    if(receiver) {
      const tick = lit ? 1 : .62 + Math.sin(time*1.45)*.16;
      c.globalAlpha=tick; circle(c,0,0,6.3,'#ffe8c3',1.05); c.globalAlpha=1;
      star(c,0,0,lit?6.3:4.2,lit?'#fff6d4':'#f8dcff');
    } else {
      circle(c,0,0,3.3,'#8de6fa'); circle(c,-.5,-.5,1.8,'#f9ffff');
    }
    star(c,-9,-10.5,2.65,'#ffedbd'); c.restore();
  }

  function partialPath(points, progress) {
    if(progress>=1) return points;
    let total=0; const lengths=[];
    for(let i=1;i<points.length;i++){const n=distance(points[i-1],points[i]);lengths.push(n);total+=n;}
    let left=total*progress; const result=[points[0]];
    for(let i=0;i<lengths.length;i++) {
      if(left<lengths[i]) { result.push(mix(points[i],points[i+1],left/lengths[i])); break; }
      result.push(points[i+1]); left-=lengths[i];
    }
    return result;
  }
  const spectrum = ['#ff5659','#ff9b38','#f5e64d','#75e975','#39dded','#6087ff','#b569ff'];
  function spectrumFan(c,a,b,alpha) {
    const len=distance(a,b); if(len<2)return;
    c.save(); c.translate(a.x,a.y); c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    c.globalCompositeOperation='screen'; c.globalAlpha*=alpha;
    const spread=Math.min(30,len*.097);
    for(let i=0;i<spectrum.length;i++) {
      const low=(i/spectrum.length*2-1)*spread;
      const high=((i+1)/spectrum.length*2-1)*spread;
      polygon(c,[{x:0,y:0},{x:len,y:low},{x:len,y:high}],spectrum[i]);
      stroke(c,[{x:0,y:0},{x:len,y:(low+high)*.5}],spectrum[i],1.2);
    }
    star(c,0,0,4.9,'#fff6da'); c.restore();
  }

  function beam(c, points, options = {}) {
    if(!points || points.length<2 || options.progress<=0) return;
    const hue = Number.isFinite(options.hue)?options.hue:205, age=limit(options.age||0,0,1);
    const track = partialPath(points,limit(options.progress??1,0,1));
    if(track.length<2)return;
    c.save(); c.lineCap='round';c.lineJoin='round';
    // A glass exit is the vertex that starts a dispersed segment. The last
    // vertex may be the moving wavefront, so its fan grows with the shot.
    for(const index of options.glassExits || []) {
      if(index>=0 && index+1<track.length) spectrumFan(c,track[index],track[index+1],options.preview?.39:.71*(1-age*.74));
    }
    if(options.preview) {
      c.setLineDash([5,6]); stroke(c,track,'#d6f7ff99',1.55); c.restore(); return;
    }
    c.globalCompositeOperation='screen'; c.globalAlpha=(1-age)*.88+.12;
    if(age>.32) {
      stroke(c,track,`hsla(${hue} 80% 64% / .65)`,1.55);
    } else {
      stroke(c,track,`hsla(${hue} 95% 57% / .11)`,10.5);
      stroke(c,track,`hsla(${hue} 100% 66% / .44)`,4.2);
      for(let i=1;i<track.length;i++) {
        const a=track[i-1], b=track[i], len=distance(a,b); if(len<1)continue;
        const nx=(a.y-b.y)/len, ny=(b.x-a.x)/len;
        const refraction = i>1 ? 2.0 : 1.15;
        const segmentHue=(hue+i*34)%360;
        for(const [shift,color] of [[-refraction,`hsla(${segmentHue+56} 100% 72% / .65)`],[refraction,`hsla(${segmentHue-58} 100% 70% / .70)`]]) {
          stroke(c,[{x:a.x+nx*shift*.2,y:a.y+ny*shift*.2},{x:b.x+nx*shift,y:b.y+ny*shift}],color,1.4);
        }
        if(i<track.length-1 && i<16) star(c,b.x,b.y,3.4,'#e9edffc4');
      }
      stroke(c,track,options.success?'#fff3cf':'#e5faff',1.55);
      const tip=track[track.length-1]; star(c,tip.x,tip.y,options.success?6:4,'#fff6d8');
      if (options.inFlight && options.progress<1) {
        // A reflection lights its contact point just after the wave crosses it.
        let behind=0;
        for(let i=track.length-2;i>0;i--) {
          behind+=distance(track[i],track[i+1]);
          if(behind>94)break;
          const p=track[i], fade=1-behind/94, radius=3+behind*.14;
          c.save();c.globalAlpha*=fade*.81;
          circle(c,p.x,p.y,radius,"#e6e9ff",1.1);
          for(let j=0;j<5;j++){
            const a=i*1.73+j*TAU/5, r=radius+1.4;
            stroke(c,[{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r},{x:p.x+Math.cos(a)*(r+2.5*fade),y:p.y+Math.sin(a)*(r+2.5*fade)}],"#ffdf9c",.9);
          }
          c.restore();
        }
        glow(c,tip.x,tip.y,15,"#aecbff66");
        const a=track[track.length-2],angle=Math.atan2(tip.y-a.y,tip.x-a.x);
        c.save();c.translate(tip.x,tip.y);c.rotate(angle);
        polygon(c,[{x:4.5,y:0},{x:-4,y:-2},{x:-15,y:0},{x:-4,y:2}],"#f7ffff");c.restore();
      }

    }
    c.restore();
  }

  window.OpticalArt = {setMaterial, backdrop, crystal, wall, lens, beam};
})();
