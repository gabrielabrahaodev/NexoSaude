// A câmera e os pontos de interesse usam a mesma projeção ortográfica.
function criarVisao(stage, focusRoom, highlight, positionLabels) {
  const canvas=stage.querySelector('canvas');
  const T=window.Nexo3D;
  const context=T && canvas.getContext('webgl2',{alpha:true,antialias:true});
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const home={yaw:0.602,pitch:0.626,x:0,z:0,y:0.99,w:19.6,h:12.9};
  const points={
    agenda:[-0.88,1.81,3.15], portal:[4.09,0.95,2.95], odonto:[-4.41,1.93,-2.32],
    psico:[4.46,1.24,-3.52], financeiro:[-5.01,1.74,2.39], gestao:[-0.21,1.79,-2.56]
  };
  let current='', width=1, height=1;
  let view={...home}, zoom=1, transition, raf, hovered='';
  let renderer, camera, scene, rooms, ray;
  const fallback=stage.querySelector('.fallback');

  function still() {
    stage.classList.remove('moving');
    stage.classList.add('flat');
    const image=current||'clinica';
    fallback.src=window.NexoImagens?.[image]||'imagens/'+image+'.webp';
    if(!current) {
      const values={};
      const ratio=Math.min(width/home.w, height/home.h);
      for(const [id,[x,y,z]] of Object.entries(points)) {
        const tx=x*Math.cos(home.yaw)-z*Math.sin(home.yaw);
        const ty=(x*Math.sin(home.yaw)+z*Math.cos(home.yaw))*Math.sin(home.pitch)-(y-home.y)*Math.cos(home.pitch);
        values[id]=[width/2+tx*ratio,height/2+ty*ratio];
      }
      positionLabels(values,ratio);
    }
  }

  function start() {
    renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.VSMShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    camera=new T.OrthographicCamera(-10,10,10,-10,0.1,88);
    ray=new T.Raycaster();
    scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xe4f5ff,0xdcecff,1.53));
    const sun=new T.DirectionalLight(0xffedcf,2.09);
    sun.position.set(-4,12,8);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:1,far:35});
    sun.shadow.normalBias=0.02;
    sun.shadow.bias=-0.00028;
    sun.shadow.blurSamples=6;
    sun.shadow.radius=5;
    const rim=new T.DirectionalLight(0x9deaff,1.25);
    rim.position.set(4,6,-5);
    scene.add(sun,rim);
    rooms=montarClinica(T);
    for(const [id,room] of Object.entries(rooms)) {
      room.name=id;
      scene.add(room);
    }
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      renderer=null;
      still();
    });
  }

  function resize() {
    width=stage.clientWidth;
    height=stage.clientHeight;
    if(!width||!height) return;
    if(!renderer) return still();
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,2,1900/Math.max(width,height)));
    renderer.setSize(width,height,false);
    schedule();
  }

  function schedule() {
    if(!raf) raf=requestAnimationFrame(render);
  }

  function render(now) {
    raf=0;
    if(!renderer) return;
    if(transition) {
      const {from,to,scales,duration,time}=transition;
      const f=duration?clamp((now-time)/duration,0,1):1;
      const t=f*f*(3-2*f);
      for(const k of Object.keys(to)) view[k]=from[k]+(to[k]-from[k])*t;
      for(const [id,room] of Object.entries(rooms)) {
        const size=scales[id]+((!current||current===id?1:0)-scales[id])*t;
        room.visible=size>0.004;
        room.scale.setScalar(Math.max(size,0.001));
        room.position.y=-1.55*(1-size);
      }
      if(!transition.onlyCamera) renderer.shadowMap.needsUpdate=true;
      if(f<1) schedule();
      else {
        transition=null;
        stage.classList.remove('moving');
      }
    }
    const scale=Math.min(width/view.w,height/view.h)*zoom;
    const w=width/(2*scale), h=height/(2*scale);
    Object.assign(camera,{left:-w,right:w,top:h,bottom:-h});
    camera.updateProjectionMatrix();
    const radius=27*Math.cos(view.pitch);
    camera.position.set(view.x+radius*Math.sin(view.yaw),view.y+27*Math.sin(view.pitch),view.z+radius*Math.cos(view.yaw));
    camera.lookAt(view.x,view.y,view.z);
    renderer.render(scene,camera);

    if(!current&&(!transition||transition.onlyCamera)) {
      const coords={};
      for(const [id,pos] of Object.entries(points)) {
        const p=new T.Vector3(...pos).project(camera);
        coords[id]=[(1+p.x)*width/2,(1-p.y)*height/2];
      }
      positionLabels(coords,Math.min(width/home.w,height/home.h));
    }
  }

  function show(id,instant=false) {
    const same=current===id;
    current=id;
    zoom=1;
    if(!renderer) return still();
    const center=rooms[id]?.position;
    const to=center?{yaw:id==='agenda'?-0.442:0.553,pitch:0.54,x:center.x,z:center.z,y:1.04,w:9.43,h:7.38}:home;
    const scales=Object.fromEntries(Object.entries(rooms).map(([key,g])=>[key,g.visible?g.scale.x:0]));
    const delta=((to.yaw-view.yaw)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;
    const from={...view,yaw:to.yaw-delta};
    if(instant||reduced.matches) transition={from,to,scales,time:0,duration:0};
    else {
      if(!same) stage.classList.add('moving');
      transition={from,to,scales,time:performance.now(),duration:710,onlyCamera:same&&!transition};
    }
    schedule();
  }

  function adjustZoom(by) {
    zoom=clamp(zoom*by,0.7,current?2:1.42);
    schedule();
  }
  function rotate(by) {
    if(transition) return;
    view.yaw+=by;
    schedule();
  }
  const contacts=new Map();
  let dragged=false,first;
  function distance() {
    const [a,b]=contacts.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  function pick(e) {
    if(current||transition||!renderer) return '';
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/width-1,y:1-2*(e.clientY-rect.top)/height},camera);
    return ray.intersectObjects(scene.children,true)[0]?.object.parent.name||'';
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!renderer) return;
    canvas.setPointerCapture(e.pointerId);
    if(!contacts.size) first={x:e.clientX,y:e.clientY};
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    dragged=contacts.size>1;
  });
  canvas.addEventListener('pointermove',e=>{
    const last=contacts.get(e.pointerId);
    if(!last) {
      if(e.pointerType==='mouse') {
        const hit=pick(e);
        if(hovered!==hit) highlight(hovered=hit);
        canvas.classList.toggle('selectable',!!hit);
      }
      return;
    }
    if(contacts.size===2) {
      const before=distance();
      contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(before>0) adjustZoom(distance()/before);
    } else if(!transition) {
      dragged ||= Math.hypot(first.x-e.clientX,first.y-e.clientY)>5;
      if(!dragged) return;
      canvas.classList.add('grabbing');
      highlight(hovered='');
      view.yaw-=(e.clientX-last.x)*4.8/width;
      view.pitch=clamp(view.pitch+(e.clientY-last.y)*2/height,0.25,1.35);
      contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
      schedule();
    }
  });
  canvas.addEventListener('pointerleave',()=>highlight(hovered=''));
  function release(e) {
    canvas.classList.remove('grabbing');
    if(contacts.delete(e.pointerId)&&!dragged&&e.type==='pointerup') {
      const id=pick(e);
      if(id) focusRoom(id);
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,release);
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||!renderer||(window.self!==window.top&&!document.fullscreenElement)) return;
    e.preventDefault();
    adjustZoom(Math.exp(-clamp(e.deltaY,-150,150)*0.0015));
  },{passive:false});
  if(context) start();
  new ResizeObserver(resize).observe(stage);
  resize();
  return {show,rotate,adjustZoom};
}
