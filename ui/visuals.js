"use strict";

// Coordinates are design pixels on a 1000-unit short edge. All renderers also
// accept a small offscreen canvas for previews, independent of the desktop.
function installVisuals() {
  const designs = [
    ["Solstice", 14], ["Corona", 39], ["Helix", 170], ["Iris", 198],
    ["Tides", 189], ["Meridian", 214], ["Bloom", 319], ["Lanterns", 26],
    ["Dunes", 358], ["Cascade", 160], ["Prism", 258], ["Columns", 217],
    ["Resonance", 52], ["Starflight", 213], ["Knot", 286], ["Weave", 193],
  ];
  const first = scenes.length;
  for (const [name,h] of designs){scenes.push(name);hues.push(h)}
  state.visualBand ??= "Balanced";
  state.followSky ??= false;
  state.rotation ??= 0;
  state.playlist ??= [];
  state.character ??= "Calm";
  const oldRender=renderScene, oldCompanion=companion, oldApply=applyPrefs;
  const sample=new Float32Array(128), background=new WeakMap();
  const rawTone=(i)=> audio.paused&&!bands ? .32+.17*cos(i*.43+t*1.1)+.09*sin(t*2.7+i*.16) : level(i);
  function inputs(){
    let lo=0, mid=0, hi=0;
    for(let i=0;i<128;i++){
      const v=rawTone(i);
      sample[i]=v;
      if(i<14)lo+=v/14;else if(i<56)mid+=v/42;else hi+=v/72;
    }
    const weight={Bass:lo,Midrange:mid,Treble:hi}[state.visualBand];
    if(weight!==undefined){
      for(let i=0;i<128;i++)sample[i]=.25*sample[i]+.75*weight;
      lo=.25*lo+.75*weight;mid=.25*mid+.75*weight;hi=.25*hi+.75*weight;
    }
    return [lo,mid,hi];
  }
  function field(ctx,id,w,h,r){
    let cached=background.get(ctx);
    if(!cached||cached.w!==w||cached.h!==h||cached.id!==id){
      const base=document.createElement("canvas");
      base.width=Math.min(w,512);base.height=Math.max(1,Math.round(h*base.width/w));
      const b=base.getContext("2d"), x=base.width/2,y=base.height/2;
      const g=b.createRadialGradient(x,y,0,x,y,Math.max(x,y)*1.12);
      const hue=hues[id];
      g.addColorStop(0,"hsl("+hue+" 63% 14%)");
      g.addColorStop(.62,"hsl("+(hue+28)+" 56% 7%)");
      g.addColorStop(1,"#020510");
      b.fillStyle=g;b.fillRect(0,0,x*2,y*2);
      cached={base,w,h,id};background.set(ctx,cached);
    }
    ctx.drawImage(cached.base,0,0,w,h);
    ctx.translate(w/2,h/2);ctx.scale(r/1000,r/1000);
  }
  function render(target,id){
    const c=target.getContext("2d"),w=target.width,h=target.height,r=Math.max(1,Math.min(w,h));
    const a=500*w/r,b=500*h/r, [lo,mid,hi]=inputs();
    const beat=lo*.5+mid*.32+hi*.18, hue=hues[id];
    const compact=target!==sky||eco,phase=t*.5;
    const tint=(offset=0,alpha=1,light=70)=>"hsla("+(hue+offset)+",86%,"+light+"%,"+alpha+")";
    const gradient=(x,y,radius,fill)=>{
      const g=c.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,fill);g.addColorStop(1,"transparent");c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2);
    };
    const stroke=(color,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke()};
    const circle=(x,y,r,col)=>{c.moveTo(x+r,y);c.arc(x,y,r,0,TAU);if(col){c.fillStyle=col;c.fill()}};
    const band=(n)=>sample[n&127];
    c.save();
    try {
      field(c,id,w,h,r);
      c.lineJoin="round";c.lineCap="round";
      gradient(0,0,475+beat*150,tint(10,(.08+.22*beat)*state.bloom/100));
      switch(id-first){
        case 0: { // Solstice. Letterbox-width reflection under a striped sun.
          const y=-76-36*lo,radius=152+44*lo;
          gradient(0,y,radius*2.6,tint(10,.62));
          const sun=c.createLinearGradient(0,y-radius,0,0);
          sun.addColorStop(0,"#fff5b4");sun.addColorStop(1,"#ff6c54");
          c.save();c.beginPath();circle(0,y,radius);c.clip();c.fillStyle=sun;
          for(let j=0;j<20;j++)c.fillRect(-radius,y-radius+j*16,radius*2,16-Math.max(0,j-7)*.8);
          c.restore();
          const water=c.createLinearGradient(0,0,0,b);
          water.addColorStop(0,"#301c43");water.addColorStop(1,"#040617");
          c.fillStyle=water;c.fillRect(-a,0,2*a,b);
          for(let j=0;j<85;j++){
            const p=(j+t*3)%85/85,y=p*p*b,w=(1-p)*(55+80*band(j))+25;
            const x=sin(j*3.1+t)*w*.67+45*cos(j*128);
            c.fillStyle=tint(26-40*p,(1-p)*.8);c.fillRect(x-w,y,w*2,1.8+p*3);
            c.fillStyle=tint(250,.2);c.fillRect(cos(j*91.8)*a,y,50+90*p,1+2*p);
          }
          break;
        }
        case 1: { // Corona. A bipolar frequency ring around a dark center.
          c.rotate(phase*.25);const edge=220+lo*36;
          gradient(0,0,edge*1.66,"#ff9b35d1");
          for(let j=0;j<256;j++){
            const z=TAU*j/256,m=band(j<128?j:255-j);
            c.beginPath();c.moveTo(cos(z)*edge,sin(z)*edge);
            const reach=edge+12+m*145+5*sin(z*13+t);
            c.lineTo(cos(z)*reach,sin(z)*reach);stroke(tint(-20+28*m,.88,46+m*40),3.1);
          }
          disk(c,0,0,edge+3,"#ffe9b0");disk(c,4,-3,edge,"#080711");
          break;
        }
        case 2: { // Helix. Perspective beads joined by harmonic crossbars.
          c.rotate(-.27);
          for(let layer=-1;layer<=1;layer+=2){
            for(let j=0;j<108;j++){
              const x=(j-54)*12,z=j*.115-t*.75,d=layer*cos(z),y=layer*sin(z)*(130+48*band(j));
              const displacement=60*cos(j*.044+t*.35);
              if(layer===-1){
                c.beginPath();c.moveTo(x,displacement-y);c.lineTo(x,displacement+y);stroke(tint(27,.18+hi*.32),1.7)
              }
              disk(c,x,displacement+y,4.8+d*2.1+band(j)*3,tint(layer*38,.72+d*.24,64+d*20));
            }
          }
          break;
        }
        case 3: { // Iris. Curved filaments rotate around the pupil.
          const pupil=91+lo*64;
          c.rotate(phase*.16);
          for(let j=0;j<420;j++){
            const z=j*TAU/420,m=band(j),outer=288+50*mid+21*sin(j*91.3)+m*46,shift=.12*sin(z*11+t);
            c.beginPath();c.moveTo(pupil*cos(z),pupil*sin(z));
            c.quadraticCurveTo(194*cos(z+shift),194*sin(z+shift),outer*cos(z+.11),outer*sin(z+.11));
            stroke(tint(36*sin(j*.36),.16+.68*m,63+18*cos(j*16)),.7+(j%3));
          }
          disk(c,0,0,pupil,"#030616");break;
        }
        case 4: { // Tides. A rolling surface sampled from a crossing wave field.
          for(let j=0;j<54;j++){
            const z=j/53;c.beginPath();
            for(let i=0;i<=126;i++){
              const x=i/126, u=TAU*x;
              const y=(z-.48)*410+(62+lo*83)*sin(u*2.2+phase+z*2.6)+40*cos(z*7-u+t)+band(i)*22;
              c.lineTo((2*x-1)*a,y)
            }
            stroke(tint(z*60,.32+z*.44,50+30*z),1.8)
          }break;
        }
        case 5: { // Meridian. Rotating wire globe with visible front and back faces.
          c.rotate(-.31);
          const R=260+35*lo;
          for(let j=0;j<15;j++){
            const theta=j*Math.PI/15+phase*.35;
            c.beginPath();c.ellipse(0,0,Math.abs(cos(theta))*R,R,0,0,TAU);stroke(tint(27,.36),1.3);
          }
          for(let j=-10;j<=10;j++){
            const y=j*R/11,wide=Math.sqrt(R*R-y*y);
            c.beginPath();c.ellipse(0,y,wide,wide*.12,0,0,TAU);stroke(tint(-15,.47),1.1);
            const theta=j*4.68+phase,d=sin(theta);
            disk(c,wide*cos(theta),y+d*wide*.12,2+band(j*5)*8,tint(-40,.6+d*.4,84));
          }
          c.beginPath();c.ellipse(0,0,R*1.46,50+hi*60,.5,0,TAU);stroke(tint(-22,.95),2);
          break;
        }
        case 6: { // Bloom. Nested petal rosettes.
          for(let j=0;j<42;j++){
            c.rotate(.018+hi*.003);c.beginPath();
            for(let i=0;i<=180;i++){
              const z=TAU*i/180,r=94+j*3.3+(80+mid*65)*sin(4.5*z+phase*.4)**2;
              c.lineTo(r*cos(z),r*sin(z));
            }
            c.closePath();stroke(tint(j*1.1,.42,50+j*.9),1.5)
          }
          break;
        }
        case 7: { // Lanterns. Layers of light rising at different speeds.
          for(let i=0;i<60;i++){
            const depth=i%6/6,m=band(i*2),x=sin(i*231.5)*a+30*sin(phase+i),
              y=b-((i*.586+t*(.012+depth*.03))%1)*2*b, radius=5+16*depth+9*m;
            gradient(x,y,radius*3,tint(-12,.29+.3*m));
            disk(c,x,y,radius*.61,tint(i%27,.3+depth*.48,60+m*28))
          }
          break;
        }
        case 8: { // Dunes. Tonal layers drifting past a pale lunar disc.
          gradient(0,-b*.1,b*1.45,tint(43,.51));disk(c,0,-b*.18,b*(.25+.08*lo),"#ffebc1");
          for(let j=0;j<10;j++){
            c.beginPath();c.moveTo(-a,b);
            for(let i=0;i<=120;i++){
              const x=(i/60-1)*a;
              const y=j*57-b*.06+sin(x*.004+phase*.3+j)*(46+45*mid)+cos(x*.008+j*2+t*.13)*19;
              c.lineTo(x,y)
            }
            c.lineTo(a,b);c.fillStyle=tint(15-j*7,1,55-j*5);c.fill()
          }
          break;
        }
        case 9: { // Cascade. A stepped, dotted waterfall.
          const count=compact?62:98;
          for(let j=0;j<26;j++){
            const depth=j/26;
            c.fillStyle=tint(depth*90,.28+.66*depth,56+25*depth);
            for(let i=0;i<count;i++){
              const x=i/count-.5, m=band(Math.floor(i*125/count));
              const y=depth*430-115-(60+150*m)*(.62+.38*cos(x*14-phase*2+j*.25));
              c.fillRect(x*(740+depth*540),y,3+depth*3,2+depth*3)
            }
          }
          break;
        }
        case 10: { // Prism. A beam splitting through a floating triangular lens.
          c.rotate(.085*sin(phase*.45));const radius=220+40*lo;
          c.beginPath();for(let i=0;i<3;i++){const z=i*TAU/3;c.lineTo(sin(z)*radius,-cos(z)*radius)}
          c.closePath();c.fillStyle="#aaaaff18";c.fill();stroke("#e4dfffbe",2);
          c.beginPath();c.moveTo(-a,80);c.lineTo(-radius*.29,-10);c.lineTo(radius*.28,-18);stroke("#ffffffdc",3.5+mid*6);
          for(let i=0;i<=72;i++){
            const f=i/72;c.beginPath();c.moveTo(radius*.28,-18);c.lineTo(a,(f-.5)*(350+hi*388)+24*band(i));stroke(tint(f*281-258,.73),3)
          }break;
        }
        case 11: { // Columns. A mirrored hall with linear perspective.
          for(let j=0;j<48;j++){
            const p=((j+t*2)%48)/48,d=p*p, x=42+a*d,y=32+(b+74)*d, m=band(j*2);
            c.strokeStyle=tint(18+42*d,.12+.8*m);c.lineWidth=1+4*d;
            for(const sign of [-1,1]){
              c.beginPath();c.moveTo(sign*x,-y);c.lineTo(sign*x,y);c.lineTo(sign*x*1.66,y*1.77);c.stroke()
            }
            c.fillStyle=tint(30,.15+hi*.23);c.fillRect(-x,-y,x*2,2);
          }
          break;
        }
        case 12: { // Resonance. Chladni nodal points on a square plate.
          c.rotate(.09*sin(phase));const n=compact?65:95;
          const f=4+2*lo+.35*sin(phase),g=3+3*mid;
          const modeA=[],modeB=[];
          for(let i=0;i<n;i++){modeA[i]=cos(f*Math.PI*i/n);modeB[i]=cos(g*Math.PI*i/n)}
          c.fillStyle=tint(-15,.94,77);
          for(let x=0;x<n;x++)for(let y=0;y<n;y++){
            const value=modeA[x]*modeB[y]-modeB[x]*modeA[y];
            if(Math.abs(value)>.16+hi*.18)continue
            const s=3.3-4*Math.abs(value);
            c.fillRect((x/n-.5)*660,(y/n-.5)*660,s,s);
          }
          break;
        }
        case 13: { // Starflight. Perspective streaks accelerate into the foreground.
          c.rotate(phase*.12);
          for(let j=0;j<5;j++){
            c.beginPath()
            for(let i=j;i<740;i+=5){
              const d=(i*.38291+t*.11)%1,z=i*127.013,q=45+d*d*Math.hypot(a,b),
                tail=1+d*(.02+band(i)*.20);
              const x=q*cos(z),y=q*sin(z);c.moveTo(x,y);c.lineTo(x*tail,y*tail)
            }
            stroke(tint(j*13,.29+.12*j,82),.6+j*.4)
          }
          break;
        }
        case 14: { // Knot. A three-dimensional trefoil with a pulse-driven tube.
          c.rotate(phase*.16)
          for(let j=0;j<24;j++){
            const offset=j*TAU/24,r=15+lo*32;c.beginPath();
            for(let i=0;i<=160;i++){
              const z=i*TAU/160,d=1+.22*sin(z*3+t);
              c.lineTo(((sin(z)+2*sin(z*2))*107+r*cos(z*4+offset))*d,((cos(z)-2*cos(z*2))*107+r*sin(z*4+offset))*d)
            }
            stroke(tint(j*3,.43,65+20*cos(offset)),1.5)
          }
          break;
        }
        case 15: { // Weave. Two independent harmonic families.
          c.rotate(.31*sin(t*.17));
          for(let j=0;j<60;j++){
            const d=(j-30)/30,m=band(j*2)
            c.beginPath();c.moveTo(-a,d*295);
            c.bezierCurveTo(-a*.4,(m+.8)*b*sin(phase+d*3),a*.4,-b*(m+.86)*cos(phase+d*4),a,-d*295);
            stroke(tint(90*d,.62,62+24*m),1.5)
          }
          break;
        }
      }
    } finally {c.restore()}
    return true;
  }
  renderScene=function(target=sky,id=state.effect){
    if(id>=first&&id<scenes.length)return render(target,id);
    const ok=oldRender(target,id);
    if(ok&&[14,16,17,18].includes(id)){
      const c=target.getContext("2d"), w=target.width,h=target.height;
      const [bass,mids,treble]=inputs();
      c.save();c.globalCompositeOperation="screen";
      const tint=c.createLinearGradient(0,h,0,0);
      tint.addColorStop(0,"hsla("+hues[id]+",95%,67%,"+(.08+bass*.3)+")");tint.addColorStop(.5,"transparent");
      tint.addColorStop(1,"hsla("+(hues[id]+18)+",95%,67%,"+(.04+treble*.18)+")");
      c.fillStyle=tint;c.fillRect(0,0,w,h);
      c.fillStyle="rgba(255,255,255,"+(.32+mids*.5)+")";
      for(let i=0;i<64;i++){const v=sample[i*2];c.fillRect((i+.5)*w/64,h*.72-h*.035*v,1,1+h*.03*v)}
      c.restore()
    }
    return ok;
  };
  // Skip the invisible widget canvases in wallpaper helpers and in sparse layouts.
  const oldSignal=signal;
  signal=function(){
    if(mode==="wallpaper"||($("#signal").hidden&&(!state.night||$("#music").hidden))){
      if(analyser&&!audio.paused)analyser.getByteFrequencyData(data);
      energy=0;
      for(let i=0;i<37;i++)energy+=(audio.paused&&!bands? .08+.53*(sin(i*.26+t)*cos(i*.1-t*.7))**2:level(i*2))/37;
      return;
    }
    oldSignal();
  };
  const button=$("#signal [data-act=mood]"), face=$("#face"),ctx=face.getContext("2d");
  const extraFaces=["Fox","Mochi","Firefly","Sketch"];
  const styleSelector=$('[data-pref="faceStyle"]');
  for(const name of extraFaces)styleSelector.add(new Option(name,name));
  const size=13;
  const seedDrawing=Array.from({length:size*size},(_,i)=>{
    const x=(i%size)-6,y=Math.floor(i/size)-6;
    return (x*x+(y+2)**2<14&&Math.abs(x)>1)||(y>=0&&Math.abs(x)<=5-y&&y<6)?1:0;
  });
  const cleanDrawing=()=>Array.isArray(state.pixelMap)&&state.pixelMap.length===169?state.pixelMap:[...seedDrawing];
  state.pixelMap=cleanDrawing();
  let spring=0,speed=0,previous=t;
  button.addEventListener("pointerdown",()=>{if(!state.reduced&&!state.paused)speed=-325});
  function pet(){
    const variant=state.faceStyle;
    if(!extraFaces.includes(variant))return;
    const dt=Math.max(0,Math.min(.04,t-previous));previous=t;
    speed+=(-180*spring-13*speed)*dt;spring+=speed*dt;
    const sleeping=state.character!=="Lively"&&Date.now()-lastPointer>45000;
    const bob=state.reduced||state.paused?0:spring+(sleeping?sin(t*1.6)*1.5:sin(t*2.7)*3)-energy*(state.character==="Lively"?22:8);
    const blink=sleeping||(!state.paused&&(t+2.3)%5<.19);
    const accent=state.accent;
    ctx.clearRect(0,0,240,240);
    const bg=ctx.createRadialGradient(120,105,4,120,120,120);
    bg.addColorStop(0,"#202536");bg.addColorStop(1,"#040711");ctx.fillStyle=bg;ctx.fillRect(0,0,240,240);
    if(variant==="Sketch"){
      const map=cleanDrawing();
      for(let i=0;i<169;i++){
        const x=i%13,y=Math.floor(i/13);
        disk(ctx,30+15*x,30+15*y+bob,map[i]?5.5+energy:1.75,map[i]?accent:"#ffffff38")
      }
      return;
    }
    if(variant==="Firefly"){
      for(let i=40;i>=0;i--){
        const age=i/40;
        const x=120+gaze*20+52*sin(t*1.6-age*2.8);
        const y=120+bob+43*cos(t*2.2-age*3.1);
        ctx.globalAlpha=1-age*.99;
        disk(ctx,x,y,(1-age)*(8+13*energy),accent);
        if(!i){ctx.shadowBlur=26;ctx.shadowColor=accent;disk(ctx,x,y,6+energy*9,"white");ctx.shadowBlur=0}
      }
      return;
    }
    for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
      const ax=Math.abs(x),dx=Math.abs(x-gaze)-4,fox=variant==="Fox";
      if(x*x+y*y>112)continue;
      let color="#ffffff24",radius=1.5;
      const ears=fox&&y < -4&&ax>=3&&ax<=7&&Math.abs(ax-5)<=((y+9)*.69);
      const outline=fox?(ax+Math.abs(y+1)*.86<9.5&&y>=-5&&y<=6):(x*x/81+(y-1)**2/49<1);
      if(ears||outline){
        color=fox?(y>=2&&ax+y<9?"#fff0d6":"#fa974a"):accent;
        radius=4.2;
        const eye=blink||state.mood===2?y===-1&&Math.abs(dx)<2:state.mood===1?y===Math.abs(dx)-2&&Math.abs(dx)<2:Math.abs(dx)<1&&y>=-2&&y<=0;
        const mouth=fox?((y===2&&ax<2)||(y===3&&x===0)):(ax<=2&&y===Math.round(3-.28*x*x));
        if(eye||mouth)color="#070914";
        else if(y===1&&ax>=5&&ax<=6)color="#ff6383";
      }
      disk(ctx,120+x*10,120+y*10+bob,radius,color)
    }
    if(sleeping){ctx.fillStyle="#fff";ctx.font="bold 21px monospace";ctx.fillText("z",165,56)}
  }
  companion=function(){
    if(mode!=="editor")return;
    if(!$("#snow").hidden||(!$("#signal").hidden&&!extraFaces.includes(state.faceStyle)))oldCompanion();
    if(!$("#signal").hidden)pet()
  };
  if(mode!=="editor")return;
  function setting(label,key,values,after){
    const row=document.createElement("label");
    row.append(label);
    const control=document.createElement(values?"select":"input");
    if(values)for(const opt of values)control.add(new Option(...(Array.isArray(opt)?opt:[opt,opt])));
    else control.type="checkbox";
    control.dataset.pref=key;fields.push(control);row.append(control);after.after(row);
    return row;
  }
  const bandRow=setting("Frequency focus","visualBand",["Balanced","Bass","Midrange","Treble"],$("#scenes"));
  const mixRow=setting("Match accent to scene","followSky",null,bandRow);
  const rotateRow=setting("Rotate scenes","rotation",[["Off",0],["30 seconds",30],["2 minutes",120],["10 minutes",600],["Hourly",3600]],mixRow);
  const listControls=document.createElement("div");listControls.id="playlist";rotateRow.after(listControls);
  const label=document.createElement("span");listControls.append(label);
  const queue=make(listControls,"Add selected",()=>{
    if(state.effect<0)return;
    const found=state.playlist.indexOf(state.effect);
    if(found===-1)state.playlist.push(state.effect);else state.playlist.splice(found,1);
    playlistLabel();save();
  });
  make(listControls,"Clear list",()=>{state.playlist=[];playlistLabel();save()});
  const listItems=document.createElement("div");listControls.after(listItems);listItems.id="queueNames";
  const cleaned=()=>Array.isArray(state.playlist)?state.playlist.filter(i=>Number.isInteger(i)&&i>=0&&i<scenes.length):[];
  function playlistLabel(){
    state.playlist=cleaned();
    queue.disabled=state.effect<0;
    label.textContent=state.playlist.length?state.playlist.length+" in rotation":"All scenes";
    queue.textContent=state.playlist.includes(state.effect)?"Remove selected":"Add selected";
    listItems.textContent=state.playlist.map(i=>scenes[i]).join("  ·  ");
  }
  let since=Date.now(), rotationKey="";
  function advance(){
    if(resting||!state.rotation||state.paused||state.effect<0||blocked||Date.now()-since<state.rotation*1000)return;
    const pool=cleaned().length?cleaned():scenes.map((_,i)=>i);
    state.effect=pool[(pool.indexOf(state.effect)+1)%pool.length];
    since=Date.now();refresh();save()
  }
  setInterval(advance,1000);
  const personality=setting("Companion temperament","character",["Calm","Lively"],styleSelector.parentElement);
  const sketch=document.createElement("div");sketch.id="pixelPane";personality.after(sketch);
  const grid=document.createElement("canvas");grid.id="pixelGrid";grid.width=grid.height=260;sketch.append(grid);
  const side=document.createElement("div");sketch.append(side);
  const hint=document.createElement("span");hint.textContent="Drag to draw. Start on a lit dot to erase.";side.append(hint);
  make(side,"Clear",()=>{state.pixelMap=Array(169).fill(0);paintGrid();pet();save()});
  make(side,"Restore",()=>{state.pixelMap=[...seedDrawing];paintGrid();pet();save()});
  function paintGrid(){
    const c=grid.getContext("2d");
    c.clearRect(0,0,260,260);
    state.pixelMap=cleanDrawing();
    state.pixelMap.forEach((v,i)=>disk(c,(i%13)*20+10,Math.floor(i/13)*20+10,7,v?state.accent:"#ffffff29"))
  }
  let ink=0;
  function pixel(e){
    const rect=grid.getBoundingClientRect();
    const x=Math.floor((e.clientX-rect.left)*13/rect.width),y=Math.floor((e.clientY-rect.top)*13/rect.height);
    if(x<0||x>=13||y<0||y>=13)return;
    const i=y*13+x;
    if(e.type==="pointerdown"){grid.setPointerCapture(e.pointerId);ink=state.pixelMap[i]?0:1}
    if(!grid.hasPointerCapture(e.pointerId))return;
    state.pixelMap[i]=ink;paintGrid();pet()
  }
  grid.onpointerdown=grid.onpointermove=pixel;grid.onlostpointercapture=save;
  // Stagger thumbnails only while the scene gallery is open.
  const previews=[],gallery=$("#scenes");
  let next=0,pending=false;
  function galleryFrame(){
    pending=false;
    if(!gallery.getClientRects().length||next>=previews.length)return;
    const id=next++,canvas=previews[id];
    if(id===0){
      const c=canvas.getContext("2d");c.drawImage(base,0,0,canvas.width,canvas.height);c.drawImage(ridge,0,0,canvas.width,canvas.height)
    }else renderScene(canvas,id);
    requestGallery()
  }
  function requestGallery(){
    if(!pending&&next<previews.length){pending=true;requestAnimationFrame(galleryFrame)}
  }
  function galleryLoad(){
    for(const btn of gallery.children){
      const cv=document.createElement("canvas");cv.width=184;cv.height=102;cv.ariaHidden="true";
      btn.prepend(cv);previews.push(cv);
    }
    new MutationObserver(requestGallery).observe($("#visuals"),{attributes:true,attributeFilter:["hidden"]});
    new MutationObserver(requestGallery).observe($("dialog"),{attributes:true,attributeFilter:["open"]});
    requestGallery()
  }
  queueMicrotask(galleryLoad);
  applyPrefs=function(){
    if(!Number.isInteger(state.effect)||state.effect< -1||state.effect>=scenes.length)state.effect=0;
    oldApply();
    const id=state.effect;
    if(state.followSky&&id>=0){
      const tone=id===0?[164,10,201][state.wall]:hues[id];
      document.body.style.setProperty("--accent","hsl("+tone+" 84% 78%)")
    }
    const key=id+":"+state.rotation;
    if(key!==rotationKey){since=Date.now();rotationKey=key}
    sketch.hidden=state.faceStyle!=="Sketch";
    if(!sketch.hidden)paintGrid();
    playlistLabel();
    const current=id>0?scenes[id]:id===0?names[state.wall]:"Local";
    $("#land small").textContent=current.toUpperCase();
    for(const [i,el] of [...gallery.children].entries())el.setAttribute("aria-pressed",String(id===i));
  };
  // Only the hovered glass pane updates its highlight.
  let panel=null;
  document.addEventListener("pointermove",e=>{
    if(state.reduced||eco)return;
    const current=e.target.closest("main section");
    if(panel!==current){panel?.classList.remove("shine");panel=current}
    if(!panel)return;
    const b=panel.getBoundingClientRect();
    panel.style.setProperty("--spot",Math.round((e.clientX-b.left)/b.width*100)+"%");
    panel.classList.add("shine")
  });
  document.addEventListener("pointerleave",()=>panel?.classList.remove("shine"))
}
