/* jana_models.js — sdílená knihovna drátových (wireframe) modelů pro „scope" panel.
   Používá ji JANA-1_ISB_archive.html i JANA-1_editor.html, aby se nikdy nerozešly.

   PŘIDÁNÍ MODELU:
   • doplňte položku do JANA_MODELS: { title, tilt, spin, prims:[ ... ] }
   • prims (primitiva) — typy „k":
       star   {at,r,c}                 hvězda (paprsková)
       point  {at,r,c}                 plný bod
       planet {rx,rz,speed,phase,r,c,label}  obíhající bod po elipse (rovina XZ)
       orbit  {rx,rz,c}                eliptická dráha
       sphere {R,c,spin}               drátová koule (poledníky + rovnoběžky)
       poly   {pts:[[x,y,z],…],c,close} lomená čára (drát)
       label  {at,text,c,dy}           popisek ukotvený ve 3D
   • barvy c: 'grn' | 'brt' | 'dim' | 'red' | 'amber'  (nebo přímo #hex)
*/
(function(){
  var COL={grn:'#54d68a',brt:'#c7ffe0',dim:'#2a7a52',red:'#ff5a33',amber:'#ffd24c'};
  function col(c){return COL[c]||c||COL.grn;}

  window.JANA_MODELS = {
    system_groombridge:{ title:'GROOMBRIDGE 34 · SYSTÉM', tilt:-0.5, spin:0.45, prims:[
      {k:'star', at:[0,0,0], r:12, c:'brt'},
      {k:'label',at:[0,0,0], dy:66, text:'GR-34 A', c:'dim'},
      {k:'star', at:[300,40,-90], r:6, c:'red'},
      {k:'label',at:[300,40,-90], dy:-14, text:'GR-34 B', c:'dim'},
      {k:'orbit', rx:140, rz:115, c:'dim'},
      {k:'orbit', rx:210, rz:170, c:'dim'},
      {k:'orbit', rx:285, rz:230, c:'dim'},
      {k:'planet', rx:140, rz:115, speed:1.0, phase:0.0, r:4, c:'brt', label:'A-II JITŘNÍ SLÁVA'},
      {k:'planet', rx:210, rz:170, speed:0.6, phase:2.1, r:3, c:'grn', label:'A-IV PÁS'},
      {k:'planet', rx:285, rz:230, speed:0.4, phase:4.0, r:3, c:'red', label:'A-V SESTRA'}
    ]},

    station_h301:{ title:'STANICE H-301 · SCHÉMA', tilt:-0.55, spin:0.3, prims:[
      {k:'sphere', R:52, c:'grn', spin:1.4},
      {k:'orbit', rx:94, rz:94, c:'dim'},
      {k:'poly', pts:[[0,52,0],[0,120,0]], c:'brt'},
      {k:'poly', pts:[[0,120,0],[18,140,0]], c:'brt'},
      {k:'poly', pts:[[0,120,0],[-18,140,0]], c:'brt'},
      {k:'poly', close:true, pts:[[-152,-26,0],[-88,-26,0],[-88,26,0],[-152,26,0]], c:'dim'},
      {k:'poly', close:true, pts:[[152,-26,0],[88,-26,0],[88,26,0],[152,26,0]], c:'dim'},
      {k:'poly', pts:[[-88,0,0],[-52,0,0]], c:'dim'},
      {k:'poly', pts:[[88,0,0],[52,0,0]], c:'dim'},
      {k:'point', at:[0,120,0], r:2.5, c:'red'},
      {k:'label', at:[0,0,0], dy:-72, text:'H-301', c:'dim'}
    ]},

    ship_cruiser:{ title:'RK-30 MAPINDUZI · TRUP', tilt:-0.4, spin:0.5, prims:(function(){
      var nose=[0,0,175], tail=[0,0,-150], top=[0,34,-30], bot=[0,-34,-30], lf=[-50,0,-30], rt=[50,0,-30];
      function edge(a,b,c){ return {k:'poly', pts:[a,b], c:c||'grn'}; }
      return [
        edge(nose,top), edge(nose,bot), edge(nose,lf), edge(nose,rt),
        edge(tail,top), edge(tail,bot), edge(tail,lf), edge(tail,rt),
        {k:'poly', close:true, pts:[top,rt,bot,lf], c:'grn'},
        edge([0,0,-150],[0,0,-205],'red'),
        {k:'point', at:[0,0,-205], r:5, c:'red'},
        {k:'point', at:[0,0,-150], r:2.5, c:'amber'},
        {k:'label', at:nose, dy:-12, text:'RK-30', c:'dim'}
      ];
    })() }
  };

  /* ---------------- renderer (canvas 2D, ruční 3D projekce) ---------------- */
  function rotY(p,a){ var s=Math.sin(a),c=Math.cos(a); return [p[0]*c+p[2]*s, p[1], -p[0]*s+p[2]*c]; }
  function rotX(p,a){ var s=Math.sin(a),c=Math.cos(a); return [p[0], p[1]*c-p[2]*s, p[1]*s+p[2]*c]; }
  function rot(p,ay,ax){ return rotX(rotY(p,ay),ax); }
  function proj(p,cx,cy,zoom,dist){ var d=900, z=p[2]+560+(dist||0), f=d/Math.max(z,1)*(zoom||1); return [cx+p[0]*f, cy+p[1]*f, f]; }

  window.JANA_drawModel = function(ctx,W,H,model,t,view){
    view=view||{}; var zoom=view.zoom||1, panx=view.panx||0, pany=view.pany||0, yaw=view.yaw||0, pitch=view.pitch||0, dist=view.dist||0;
    ctx.clearRect(0,0,W,H);
    var cx=W/2+panx, cy=H/2+pany;
    var ay=(model.spin!=null?model.spin:0.4)*t + yaw, ax=(model.tilt!=null?model.tilt:-0.5) + pitch;
    var fit=Math.min(W,H)/560;
    function P(p){ return proj(rot(p,ay,ax),cx,cy,zoom*fit,dist); }
    ctx.lineWidth=1; ctx.lineJoin='round';
    ctx.font=Math.round(H*0.034)+'px "VT323","Courier New",monospace';
    (model.prims||[]).forEach(function(pr){
      var c=col(pr.c);
      if(pr.k==='orbit'){
        ctx.beginPath();
        for(var i=0;i<=72;i++){ var a=i/72*Math.PI*2; var s=P([pr.rx*Math.cos(a),0,pr.rz*Math.sin(a)]); i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]); }
        ctx.strokeStyle=c; ctx.globalAlpha=.8; ctx.stroke(); ctx.globalAlpha=1;
      } else if(pr.k==='sphere'){
        var R=pr.R||50, sp=ay*(pr.spin||1.5);
        for(var li=-2;li<=2;li++){ var la=li*Math.PI/6; ctx.beginPath();
          for(var j=0;j<=40;j++){ var lo=j/40*Math.PI*2; var pt=[R*Math.cos(la)*Math.cos(lo),R*Math.sin(la),R*Math.cos(la)*Math.sin(lo)]; var s=P(rotY(pt,sp)); j?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]); }
          ctx.strokeStyle=c; ctx.globalAlpha=.85; ctx.stroke(); }
        for(var mi=0;mi<12;mi++){ var lo2=mi*Math.PI/6; ctx.beginPath();
          for(var k=0;k<=24;k++){ var la2=-Math.PI/2+k/24*Math.PI; var pt2=[R*Math.cos(la2)*Math.cos(lo2),R*Math.sin(la2),R*Math.cos(la2)*Math.sin(lo2)]; var s2=P(rotY(pt2,sp)); k?ctx.lineTo(s2[0],s2[1]):ctx.moveTo(s2[0],s2[1]); }
          ctx.strokeStyle=c; ctx.stroke(); }
        ctx.globalAlpha=1;
      } else if(pr.k==='star'){
        var s=P(pr.at||[0,0,0]); var r=(pr.r||8)*s[2]; ctx.strokeStyle=c; ctx.lineWidth=1.4;
        for(var q=0;q<8;q++){ var a=q*Math.PI/4; ctx.beginPath(); ctx.moveTo(s[0],s[1]); ctx.lineTo(s[0]+Math.cos(a)*r,s[1]+Math.sin(a)*r); ctx.stroke(); }
        ctx.lineWidth=1;
      } else if(pr.k==='planet'){
        var a=(model.spin!=null?model.spin:0.4)*t*(pr.speed||1)+(pr.phase||0);
        var pos=pr.fixed||[pr.rx*Math.cos(a),0,pr.rz*Math.sin(a)]; var s=P(pos);
        ctx.fillStyle=c; ctx.beginPath(); ctx.arc(s[0],s[1],(pr.r||3)*s[2],0,7); ctx.fill();
        if(pr.label){ ctx.fillStyle=col('dim'); ctx.textAlign='left'; ctx.fillText(pr.label,s[0]+7,s[1]-6); }
      } else if(pr.k==='point'){
        var s=P(pr.at||[0,0,0]); ctx.fillStyle=c; ctx.beginPath(); ctx.arc(s[0],s[1],(pr.r||3)*s[2],0,7); ctx.fill();
      } else if(pr.k==='poly'){
        ctx.beginPath();
        for(var i=0;i<pr.pts.length;i++){ var s=P(pr.pts[i]); i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]); }
        if(pr.close) ctx.closePath();
        ctx.strokeStyle=c; ctx.stroke();
      } else if(pr.k==='label'){
        var s=P(pr.at||[0,0,0]); ctx.fillStyle=c; ctx.textAlign='center';
        ctx.fillText(pr.text,s[0],s[1]+(pr.dy||0)); ctx.textAlign='left';
      }
    });
    if(view.crosshair){ var hcx=W/2, hcy=H/2; ctx.save(); ctx.strokeStyle='#ff5a33'; ctx.globalAlpha=.92; ctx.lineWidth=1.3;
      ctx.beginPath(); ctx.moveTo(hcx-15,hcy); ctx.lineTo(hcx-5,hcy); ctx.moveTo(hcx+5,hcy); ctx.lineTo(hcx+15,hcy); ctx.moveTo(hcx,hcy-15); ctx.lineTo(hcx,hcy-5); ctx.moveTo(hcx,hcy+5); ctx.lineTo(hcx,hcy+15); ctx.stroke();
      ctx.strokeRect(hcx-3,hcy-3,6,6); ctx.restore(); }
  };

  /* vrátí zaměřitelné prvky (jméno + pozice na obrazovce) pro aktuální pohled */
  window.JANA_pickTargets=function(model,view,t,W,H){
    view=view||{}; var zoom=view.zoom||1,panx=view.panx||0,pany=view.pany||0,yaw=view.yaw||0,pitch=view.pitch||0,dist=view.dist||0;
    var cx=W/2+panx, cy=H/2+pany, ay=(model.spin!=null?model.spin:0.4)*t+yaw, ax=(model.tilt!=null?model.tilt:-0.5)+pitch, fit=Math.min(W,H)/560;
    function P(p){ return proj(rot(p,ay,ax),cx,cy,zoom*fit,dist); }
    var out=[];
    (model.prims||[]).forEach(function(pr){
      if(pr.k==='label'&&pr.text){ var s=P(pr.at||[0,0,0]); out.push({name:pr.text,sx:s[0],sy:s[1]}); }
      else if(pr.k==='planet'&&pr.label){ var a=(model.spin!=null?model.spin:0.4)*t*(pr.speed||1)+(pr.phase||0); var pos=pr.fixed||[pr.rx*Math.cos(a),0,pr.rz*Math.sin(a)]; var s=P(pos); out.push({name:pr.label,sx:s[0],sy:s[1]}); }
    });
    return out;
  };

  /* ---------------- animátor: spustí smyčku, vrátí {stop} ---------------- */
  window.JANA_scope = function(canvas, modelId, opts){
    opts=opts||{};
    var ctx=canvas.getContext('2d'), W=canvas.width, H=canvas.height;
    var model=window.JANA_MODELS[modelId];
    var view={zoom:1,panx:0,pany:0};
    if(!model){ ctx.clearRect(0,0,W,H); ctx.fillStyle='#ff5a33'; ctx.font='16px monospace'; ctx.fillText('NO SIGNAL: '+modelId, 16, 28); return {stop:function(){},zoomBy:function(){},panBy:function(){},reset:function(){},togglePause:function(){return false;},isPaused:function(){return false;},resize:function(){},view:view,model:null}; }
    var fps=opts.fps||30, interval=1000/fps;
    var raf=null, stopped=false, last=-1e9, t0=now(), paused=false, tcur=0, pStart=0;
    function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
    function loop(ts){ if(stopped) return; if(ts==null)ts=now(); if(ts-last>=interval){ last=ts; if(!paused) tcur=(now()-t0)/1000; window.JANA_drawModel(ctx,W,H,model,tcur,view); if(opts.onFrame){ try{ opts.onFrame(window.JANA_pickTargets(model,view,tcur,W,H), tcur); }catch(_){} } } raf=requestAnimationFrame(loop); }
    raf=requestAnimationFrame(loop);
    return {
      stop:function(){ stopped=true; if(raf)cancelAnimationFrame(raf); },
      resize:function(w,h){ W=w; H=h; },
      zoomBy:function(fct){ view.zoom=Math.max(0.3,Math.min(5,view.zoom*fct)); },
      panBy:function(dx,dy){ view.panx+=dx; view.pany+=dy; },
      reset:function(){ view.zoom=1; view.panx=0; view.pany=0; view.yaw=0; view.pitch=0; view.dist=0; },
      togglePause:function(){ if(paused){ paused=false; t0+=now()-pStart; } else { paused=true; pStart=now(); } return paused; },
      isPaused:function(){ return paused; },
      view:view, model:model };
  };

  /* seznam pro UI (id + titul) */
  window.JANA_modelList = function(){ return Object.keys(window.JANA_MODELS).map(function(id){ return {id:id, title:window.JANA_MODELS[id].title}; }); };
})();
