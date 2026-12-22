// Maquete original do tour. Cada ambiente é um grupo independente para o modo de inspeção.
function montarClinica(T) {
  const rooms = {};
  const white = 0xf6fbfc, porcelain = 0xdce8ef, ice = 0xbed5e2, slate = 0x28435a;
  const oak = 0xe2ae7c, birch = 0xf6d19c, walnut = 0xbb805c, teal = 0x029c9f, mint = 0x63d7cb;
  const navy = 0x163857, chrome = 0x8ba5b9, blue = 0x3185cd, sand = 0xfadbb4;
  const colors = new Map();
  const glass = new T.MeshPhongMaterial({ color:0x8eeaff, transparent:true, opacity:0.23, depthWrite:false });
  const lit = new T.MeshBasicMaterial({ color:0xffebbc });
  const neon = new T.MeshBasicMaterial({ color:0x69ffff });
  const solid = new T.MeshStandardMaterial({ vertexColors:true, roughness:0.76 });
  const pi = Math.PI;

  function group(parent, x=0, y=0, z=0, yaw=0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    parent?.add(g);
    return g;
  }

  function part(parent, geometry, color, x, y, z) {
    if (typeof color === 'number') {
      if (!colors.has(color)) colors.set(color, new T.MeshStandardMaterial({color}));
      color = colors.get(color);
    }
    const mesh = new T.Mesh(geometry, color);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function box(g, c, x, y, z, w, h, d, r=0, segments=1) {
    const geometry = r ? new T.RoundedBoxGeometry(w,h,d,segments,r) : new T.BoxGeometry(w,h,d);
    return part(g,geometry,c,x,y,z);
  }

  function cyl(g, c, x, y, z, r, h, bottom=r, n=24) {
    return part(g,new T.CylinderGeometry(r,bottom,h,n),c,x,y,z);
  }

  function oval(g, c, x, y, z, w, h, d) {
    const o = part(g,new T.SphereGeometry(1,14,10),c,x,y,z);
    o.scale.set(w,h,d);
    return o;
  }

  function rod(g,c,from,to,r) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const m = cyl(g,c,...a.clone().lerp(b,0.5).toArray(),r,a.distanceTo(b),r,10);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
  }

  function wire(g,c,points,r) {
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return part(g,new T.TubeGeometry(curve,24,r,8,false),c,0,0,0);
  }

  // Os gradientes de contato mantêm os objetos apoiados no piso sob qualquer ângulo.
  function texture(w,h,paint) {
    const canvas = document.createElement('canvas');
    canvas.width=w;
    canvas.height=h;
    paint(canvas.getContext('2d'),w,h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return map;
  }

  const contact = new T.MeshBasicMaterial({
    transparent:true, depthWrite:false, map:texture(128,128,ctx=>{
      const gradient=ctx.createRadialGradient(64,64,8,64,64,64);
      gradient.addColorStop(0,'rgba(6,31,57,.50)');
      gradient.addColorStop(0.6,'rgba(20,38,63,.17)');
      gradient.addColorStop(1,'rgba(20,38,63,0)');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,128,128);
    })
  });
  function shade(g,x,z,w,d,y=0.012) {
    part(g,new T.PlaneGeometry(w,d),contact,x,y,z).rotation.x=-pi/2;
  }

  function room(id,x,z,w,d,wooden=false) {
    const g=group(null,x,0,z);
    rooms[id]=g;
    box(g,navy,0,-0.23,0,w,0.38,d,0.083,2);
    box(g,neon,0,-0.19,0,w+0.01,0.034,d+0.01,0.014);
    box(g,ice,0,-0.09,0,w,0.14,d,0.038);
    box(g,wooden?oak:porcelain,0,-0.035,0,w-0.04,0.07,d-0.04,0.02);
    const rows=wooden?13:5;
    for(let i=1;i<rows;i++) box(g,wooden?0xcc9969:0xc4d5e0,0,0,-d/2+i*d/rows,w-0.05,0.002,0.012);
    if(!wooden) {
      const cols=Math.round(w);
      for(let i=1;i<cols;i++) box(g,0xc4d5e0,-w/2+i*w/cols,0,0,0.012,0.002,d-0.05);
    }
    return g;
  }

  function wall(g,x,z,w,h,c=white,yaw=0) {
    const panel=group(g,x,0,z,yaw);
    box(panel,c,0,h/2,0,w,h,0.16,0.025);
    box(panel,ice,0,0.08,0.084,w,0.16,0.04,0.012);
    box(panel,white,0,h,0,w+0.02,0.06,0.19,0.024);
    return panel;
  }

  function windowWall(g,x,z,w,yaw=0,h=2.75) {
    const p=group(g,x,0,z,yaw);
    wall(p,0,0,w,0.53);
    box(p,glass,0,h/2+0.19,0,w,h-0.4,0.04);
    for(let i=0;i<=3;i++) box(p,porcelain,w*(i/3-0.5),h/2,0,0.063,h,0.094,0.014);
    box(p,white,0,h,0,w+0.06,0.085,0.12,0.016);
    box(p,ice,0,h-0.35,0,w,0.044,0.08);
    box(p,white,0,0.53,0,w,0.065,0.23,0.012);
  }

  function plant(g,x,y,z,s=1,pot=white) {
    const p=group(g,x,y,z);
    p.scale.setScalar(s);
    shade(p,0,0,1.05,1.05);
    cyl(p,pot,0,0.275,0,0.30,0.55,0.224);
    cyl(p,pot,0,0.53,0,0.312,0.075);
    cyl(p,0x584c46,0,0.575,0,0.27,0.02);
    for(let i=0;i<13;i++) {
      const branch=group(p,0,0,0,2.4*i);
      const h=0.79+0.34*Math.cos(i*0.99);
      const r=0.12+0.24*(1-h+0.28);
      rod(branch,0x328362,[0,0.5,0],[r,0.5+h*0.73,0],0.014);
      const leaf=oval(branch,[0x398865,0x79c674,0x3dba8e,0x238576][i%4],r,0.55+h*0.73,0,0.072,h*0.36,0.142);
      leaf.rotation.z=-(0.4+1.08*(1-h));
      leaf.rotation.x=i%3*0.22;
    }
  }

  function books(g,x,y,z,n) {
    for(let i=0;i<n;i++) {
      const h=0.28+0.053*(i%3);
      box(g,[teal,sand,white,blue,navy,walnut][i%6],x+i*0.093,y+h/2,z,0.087,h,0.225,0.012);
      box(g,white,x+i*0.093,y+h*0.7,z+0.114,0.064,0.016,0.005);
    }
  }

  function cabinet(g,x,z,w,n,c=white,top=birch) {
    box(g,chrome,x,0.1,z,w-0.14,0.2,0.56);
    box(g,c,x,0.57,z,w,0.93,0.69,0.035);
    box(g,top,x,1.065,z,w+0.06,0.082,0.77,0.022);
    for(let i=0;i<n;i++) {
      const xx=x+w*((i+0.5)/n-0.5);
      for(const y of [0.35,0.82]) {
        box(g,c,xx,y,z+0.354,w/n-0.018,0.45,0.032,0.012);
        box(g,chrome,xx,y+0.11,z+0.393,0.29,0.028,0.055,0.013);
      }
    }
  }

  function screen(g,x,y,z,s=1,type='agenda',yaw=0) {
    const p=group(g,x,y,z,yaw);
    p.scale.setScalar(s);
    box(p,chrome,0,0.025,0.03,0.42,0.05,0.27,0.025);
    box(p,chrome,0,0.24,-0.04,0.08,0.43,0.055,0.01);
    box(p,navy,0,0.535,0,1.07,0.682,0.075,0.046,2);
    box(p,white,0,0.54,0.04,0.995,0.587,0.007);
    box(p,0x15657d,-0.415,0.54,0.048,0.17,0.587,0.006);
    box(p,teal,0.08,0.757,0.048,0.72,0.05,0.006);
    if(type==='agenda') {
      for(let i=0;i<4;i++) for(let j=0;j<3;j++) {
        box(p,[0x8bcfff,mint,0xf8ce82,0xb6a7fc,porcelain][(i+3*j)%5],-0.18+0.176*i,0.36+j*0.139,0.05,0.147,0.103,0.008);
      }
    } else {
      for(let i=0;i<9;i++) {
        const h=[0.1,0.25,0.19,0.31,0.22,0.16,0.27,0.36,0.33][i];
        box(p,i%3===1?blue:teal,-0.235+i*0.08,0.31+h/2,0.05,0.055,h,0.008);
      }
    }
    box(p,slate,0,0.028,0.31,0.69,0.04,0.212,0.018);
    for(let i=0;i<3;i++) box(p,chrome,0,0.049,0.247+i*0.056,0.63,0.003,0.013);
    oval(p,slate,0.47,0.03,0.31,0.06,0.045,0.088);
  }

  function officeChair(g,x,z,yaw=0,c=slate) {
    const p=group(g,x,0,z,yaw);
    shade(p,0,0,1.42,1.32);
    for(let i=0;i<5;i++) {
      const leg=group(p,0,0,0,i*pi*0.4);
      rod(leg,chrome,[0,0.19,0],[0.36,0.086,0],0.028);
      oval(leg,slate,0.36,0.065,0,0.06,0.06,0.044);
    }
    cyl(p,chrome,0,0.31,0,0.063,0.43);
    box(p,c,0,0.57,0,0.75,0.16,0.72,0.075,2);
    box(p,c,0,0.93,-0.33,0.76,0.86,0.16,0.078,2).rotation.x=-0.13;
    for(const i of [-1,1]) {
      cyl(p,chrome,i*0.37,0.698,0,0.023,0.25);
      box(p,c,i*0.37,0.83,0,0.09,0.066,0.44,0.03);
    }
  }

  function coffeeTable(g,x,z,s=1) {
    const p=group(g,x,0,z);
    p.scale.setScalar(s);
    shade(p,0,0,1.73,1.73,0.045);
    for(let i=0;i<3;i++) {
      const leg=group(p,0,0,0,i*pi*2/3);
      rod(leg,walnut,[0.25,0.54,0],[0.43,0.035,0],0.043);
    }
    cyl(p,birch,0,0.55,0,0.65,0.09,0.62,48);
    box(p,teal,-0.18,0.62,0.08,0.41,0.047,0.32,0.013).rotation.y=0.3;
    box(p,white,-0.15,0.66,0.08,0.365,0.04,0.288,0.01).rotation.y=0.16;
    plant(p,0.23,0.6,-0.11,0.46);
  }

  function sofa(g,x,z,yaw,n,c,accent) {
    const p=group(g,x,0,z,yaw);
    const w=n*0.87+0.34;
    shade(p,0,0,w*1.52,2.1,0.04);
    for(const dir of [-1,1]) {
      for(const side of [-1,1]) cyl(p,walnut,dir*(w/2-0.185),0.125,side*0.33,0.075,0.25,0.053);
      box(p,c,dir*(w/2-0.103),0.53,0,0.206,0.7,0.98,0.102,3);
    }
    box(p,c,0,0.3,0,w-0.23,0.28,1,0.1,2);
    for(let i=0;i<n;i++) {
      const xx=(i-(n-1)/2)*0.85;
      box(p,c,xx,0.514,0.1,0.85,0.23,0.835,0.114,3);
      box(p,c,xx,0.823,-0.346,0.85,0.856,0.285,0.142,3).rotation.x=-0.15;
    }
    const cushion=box(p,accent,0.42-w/2,0.856,-0.036,0.5,0.49,0.185,0.09,3);
    cushion.rotation.set(-0.32,0.44,-0.19);
  }

  function artwork(g,x,y,z,yaw=0,side=1) {
    const p=group(g,x,y,z,yaw);
    box(p,walnut,0,0,0,1.1,1.28,0.09,0.018);
    box(p,white,0,0,0.048,1.036,1.209,0.014);
    box(p,0xffefde,0,0,0.061,0.86,1.019,0.01);
    oval(p,side===1?0xff995d:0x33b4a7,side*0.12,0.197,0.074,0.216,0.218,0.012);
    oval(p,side===1?0x33b4a7:0xff995d,side*-0.098,-0.188,0.088,0.287,0.152,0.011).rotation.z=side*0.45;
    oval(p,navy,side*0.06,-0.289,0.102,0.297,0.106,0.014).rotation.z=side*-0.32;
  }

  function clinicSign(g,x,y,z,yaw=0,s=1) {
    const p=group(g,x,y,z,yaw);
    p.scale.setScalar(s);
    const label=texture(1024,216,ctx=>{
      ctx.font='bold 142px Arial, sans-serif';
      ctx.fillStyle='#12354b';
      ctx.fillText('Nexo',227,154);
      ctx.fillStyle='#018d8b';
      ctx.fillText('Saúde',578,154);
      ctx.fillStyle='#009790';
      ctx.beginPath();
      ctx.roundRect(0,72,186,57,14);
      ctx.roundRect(64,8,57,186,14);
      ctx.fill();
    });
    part(p,new T.PlaneGeometry(2.65,0.56),new T.MeshBasicMaterial({map:label,transparent:true}),0,0,0);
  }

  // Consultório odontológico com cadeira articulada, refletor, cuba e equipo.
  {
    const g=room('odonto',-4.25,-2.25,4.7,4.9);
    wall(g,0,-2.36,4.7,2.87,0xbde2e7);
    windowWall(g,-2.26,-0.4,3.8,pi/2);
    cabinet(g,-0.18,-1.903,3.89,5,0xd1e7f3,white);
    for(let i=-2;i<=2;i++) {
      box(g,white,-0.18+0.78*i,2.34,-2.044,0.764,0.763,0.446,0.032);
      box(g,lit,-0.18+0.78*i,1.958,-2.036,0.73,0.025,0.41);
    }
    box(g,chrome,-1.2,1.115,-1.86,0.727,0.018,0.46,0.009);
    wire(g,chrome,[[-1.21,1.11,-2.086],[-1.21,1.45,-2.064],[-1.21,1.446,-1.85],[-1.21,1.34,-1.85]],0.026);
    plant(g,1.33,1.11,-1.94,0.49);
    for(let i=0;i<3;i++) {
      cyl(g,[mint,white,teal][i],0.3+i*0.2,1.25,-1.897,0.082,0.29);
      cyl(g,slate,0.3+i*0.2,1.42,-1.897,0.047,0.057);
    }
    const chair=group(g,-0.242,0,0.539,-0.425);
    shade(chair,0,0,2.53,3.18);
    box(chair,ice,0,0.112,0.16,1.24,0.22,2.14,0.108,3);
    box(chair,white,0,0.37,0.1,0.58,0.64,1.136,0.118,2).rotation.x=-0.35;
    box(chair,white,0,0.739,0,1.032,0.274,1.19,0.117,2);
    const pad=0x0289ac;
    box(chair,pad,0,0.921,0,1.044,0.21,1.147,0.105,4);
    box(chair,white,0,1.138,-0.871,0.839,0.31,1.36,0.141,3).rotation.x=0.653;
    box(chair,pad,0,1.254,-0.793,0.973,0.238,1.316,0.117,4).rotation.x=0.653;
    box(chair,chrome,0,1.718,-1.43,0.2,0.122,0.52,0.05).rotation.x=0.71;
    box(chair,pad,0,1.846,-1.519,0.63,0.25,0.478,0.116,3).rotation.x=0.56;
    box(chair,white,0,0.648,0.96,0.826,0.26,1.107,0.107,2).rotation.x=0.38;
    box(chair,pad,0,0.747,0.957,0.895,0.206,1.126,0.101,3).rotation.x=0.38;
    box(chair,navy,0,0.514,1.494,0.83,0.18,0.32,0.081,2).rotation.x=0.38;
    for(const side of [-1,1]) {
      cyl(chair,chrome,side*0.54,0.937,-0.365,0.045,0.49);
      box(chair,white,side*0.54,1.19,-0.078,0.14,0.117,0.72,0.056,2);
    }
    cyl(chair,white,0.918,0.825,-0.71,0.084,1.577);
    cyl(chair,white,0.955,1.061,-0.548,0.261,0.2,0.153);
    cyl(chair,ice,0.955,1.163,-0.548,0.207,0.023);
    const joints=[[0.918,1.49,-0.71],[0.918,2.24,-0.71],[0.449,2.817,-0.395],[-0.047,2.837,-0.395],[-0.047,2.608,-0.395]];
    joints.forEach((a,i)=>{
      if(i) rod(chair,white,joints[i-1],a,0.058);
      oval(chair,chrome,...a,0.094,0.094,0.094);
    });
    const lamp=group(chair,-0.047,2.491,-0.398);
    lamp.rotation.x=0.654;
    box(lamp,white,0,0,0,0.723,0.43,0.223,0.107,3);
    box(lamp,slate,0,0,0.103,0.607,0.324,0.066,0.032);
    for(const i of [-1,1]) oval(lamp,lit,i*0.149,0,0.14,0.108,0.108,0.028);
    rod(chair,white,[0.93,1.48,-0.67],[1.211,1.36,0.508],0.044);
    box(chair,white,1.124,1.362,0.591,0.776,0.16,0.474,0.064,2);
    for(let i=0;i<3;i++) {
      const a=0.91+i*0.18;
      wire(chair,chrome,[[a,1.37,0.75],[a,0.61,0.88],[a+0.15,0.57,0.53],[a+0.08,1.249,0.47]],0.018);
      rod(chair,white,[a,1.38,0.68],[a,1.588,0.806],0.037);
    }
    const stool=group(g,-1.68,0,-0.26);
    shade(stool,0,0,1.12,1.12);
    cyl(stool,chrome,0,0.398,0,0.05,0.669);
    cyl(stool,chrome,0,0.08,0,0.196,0.105,0.387);
    cyl(stool,pad,0,0.756,0,0.347,0.144,0.346);
    plant(g,-1.889,0,1.846,0.99);
  }

  // Escritório da gestão, com a visão consolidada em dois monitores.
  {
    const g=room('gestao',-0.15,-2.25,3.5,4.9);
    windowWall(g,0,-2.355,3.34);
    wall(g,-1.666,-0.659,3.58,2.63,0x538da1,pi/2);
    artwork(g,-1.571,1.68,-0.114,pi/2);
    cabinet(g,-0.104,-1.887,2.595,3,white,oak);
    books(g,-1.251,1.12,-1.879,7);
    plant(g,0.828,1.115,-1.81,0.58);
    const desk=group(g,0.041,0,-0.091,-0.14);
    shade(desk,0,0,3.05,1.981);
    for(const side of [-1,1]) box(desk,white,side*1.137,0.492,0,0.203,0.974,0.965,0.032);
    box(desk,oak,0,1.0,0,2.755,0.133,1.162,0.061,2);
    screen(desk,-0.53,1.07,-0.257,0.968,'report',0.202);
    screen(desk,0.563,1.07,-0.257,0.977,'agenda',-0.213);
    officeChair(desk,0.11,1.074,-2.75);
    plant(g,-1.218,0,1.756,1.15,teal);
  }

  // Consultório de psicologia.
  {
    const g=room('psico',4.1,-2.25,5,4.9,true);
    wall(g,0,-2.368,5,2.86,0xffead6);
    wall(g,-2.415,-0.695,3.51,2.691,0xe0c09e,pi/2);
    windowWall(g,2.428,-1.467,1.67,-pi/2,2.77);
    for(let i=0;i<9;i++) box(g,oak,-2.232+i*0.157,1.421,-2.265,0.094,2.84,0.11,0.011);
    artwork(g,-0.029,1.91,-2.242);
    artwork(g,1.227,1.91,-2.242,0,-1);
    for(let i=0;i<4;i++) box(g,birch,-2.147,0.353+i*0.684,-0.972,0.393,0.079,2.099,0.023);
    for(let i=0;i<3;i++) books(group(g,-2.128,0.395+i*0.684,-0.648,pi/2),0,0,0,i===1?5:9);
    plant(g,-2.085,1.768,-0.196,0.51);
    cyl(g,0xffecd7,0.212,0.026,0.21,1.797,0.036,1.794,64);
    cyl(g,0xf2cfac,0.212,0.046,0.21,1.642,0.014,1.641,64);
    sofa(g,0.438,-1.58,0,3,0x45aca6,sand);
    sofa(g,-1.117,1.06,2.35,1,0xedab6a,white);
    sofa(g,1.527,1.137,-2.455,1,0xf5b981,white);
    coffeeTable(g,0.155,-0.196,1.016);
    plant(g,2.072,-0.008,0.06,1.082);
    cyl(g,slate,-1.367,0.054,-1.391,0.324,0.106);
    cyl(g,walnut,-1.367,0.985,-1.391,0.038,1.95);
    cyl(g,lit,-1.367,2.118,-1.391,0.278,0.52,0.466);
  }

  // Financeiro, recepção e sala de espera compartilham a entrada.
  {
    const g=room('financeiro',-4.8,2.45,3.6,4.5);
    wall(g,0,-2.173,3.6,1.963);
    wall(g,-1.715,-0.373,3.724,2.448,0xd8edf2,pi/2);
    windowWall(g,1.71,-0.888,2.621,-pi/2,1.94);
    const board=group(g,-1.627,1.624,-0.438,pi/2);
    box(board,navy,0,0,0,2.315,1.283,0.073,0.035);
    box(board,white,0,0,0.04,2.226,1.192,0.017);
    for(let i=0;i<10;i++) {
      const h=[0.34,0.29,0.49,0.32,0.62,0.74,0.52,0.58,0.79,0.96][i];
      box(board,i%2===0?teal:mint,-0.921+0.2*i,h/2-0.47,0.061,0.135,h,0.016);
    }
    const desk=group(g,-0.383,0,0.029,1.244);
    shade(desk,0,0,3.1,1.612);
    box(desk,teal,0,0.523,-0.293,2.456,0.957,0.14,0.015);
    for(const side of [-1,1]) box(desk,porcelain,side*1.162,0.5,0,0.155,0.997,0.877,0.024);
    box(desk,birch,0,1.013,0,2.665,0.123,1.103,0.04);
    screen(desk,0,1.081,-0.105,1.17,'report');
    plant(desk,-0.954,1.081,-0.093,0.48,teal);
    books(desk,0.757,1.081,-0.247,5);
    officeChair(desk,0.09,1.025,-2.813);
    plant(g,-1.198,0,1.64,1.266);
    cabinet(g,0.088,-1.724,2.92,4,0x95bdcf,white);
    books(g,0.491,1.119,-1.788,8);
  }
  {
    const g=room('agenda',-0.5,2.45,5,4.5);
    wall(g,-0.45,-2.16,4.1,2.182,0xd9eff0);
    for(let i=0;i<6;i++) box(g,oak,-2.363+i*0.144,1.063,-2.057,0.09,2.11,0.086,0.01);
    clinicSign(g,-0.061,1.425,-2.063);
    officeChair(g,-0.282,-0.566,0.23);
    shade(g,0,0.581,5.15,2.248);
    const desk=group(g,-0.089,0,0.753);
    box(desk,chrome,0,0.116,0,3.525,0.226,0.885,0.112,2);
    box(desk,teal,0,0.602,0,3.841,1.064,1.075,0.216,3);
    box(desk,neon,0,0.184,0,3.852,0.039,1.084,0.019);
    for(let i=0;i<18;i++) box(desk,oak,-0.315+i*0.113,0.69,0.526,0.073,0.891,0.081,0.018);
    for(let i=0;i<2;i++) box(desk,white,-1.125,0.655,0.55,i?0.144:0.612,i?0.612:0.144,0.065,0.031,2);
    box(desk,white,0,1.159,0,3.993,0.157,1.205,0.075,3);
    screen(desk,-0.327,1.246,-0.036,1.009,'agenda',-2.779);
    plant(desk,1.451,1.246,0,0.536,teal);
    box(desk,chrome,0.732,1.265,0.19,0.598,0.067,0.427,0.017).rotation.y=-0.24;
    box(desk,white,0.732,1.303,0.19,0.521,0.027,0.366).rotation.y=-0.24;
    plant(g,-2.076,0,-1.415,0.96);
  }
  {
    const g=room('portal',4.3,2.45,4.6,4.5);
    wall(g,-0.25,-2.16,4.095,1.811,0xcbe6ec);
    for(let i=0;i<8;i++) box(g,oak,0.522+i*0.157,0.898,-2.047,0.094,1.787,0.08,0.011);
    sofa(g,-0.287,-1.476,0,3,0x2b7893,mint);
    cyl(g,0xc2dde5,0.102,0.025,0.502,1.373,0.029,1.371,50);
    coffeeTable(g,-0.187,0.282,1.065);
    sofa(g,1.508,0.298,-pi/2,1,0x49b9c4,white);
    plant(g,1.818,0,-1.474,1.31);
    const phone=group(g,-0.506,0.686,0.594,-0.436);
    box(phone,navy,0,0,0,0.223,0.044,0.42,0.021);
    box(phone,neon,0,0.023,0,0.196,0.006,0.347);
    const tray=group(g,-1.938,0,-0.162,pi/2);
    cabinet(tray,0,0,1.303,2,white,oak);
    books(tray,-0.558,1.11,0,8);
    plant(tray,0.414,1.11,-0.028,0.432);
    plant(g,1.699,0,1.714,0.819,teal);
  }

  // Um único lote de malhas opacas por sala, sem redesenhar cada livro ou folha.
  for(const g of Object.values(rooms)) {
    g.updateWorldMatrix(true,true);
    const local=g.matrixWorld.clone().invert();
    const parts=[], keep=[];
    g.traverse(o=>{
      if(!o.isMesh) return;
      const geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
      geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(local,o.matrixWorld));
      if(!o.material.isMeshStandardMaterial) {
        keep.push(new T.Mesh(geometry,o.material));
        return;
      }
      const rgb=new Float32Array(geometry.attributes.position.count*3);
      for(let i=0;i<rgb.length;i+=3) o.material.color.toArray(rgb,i);
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      parts.push(geometry);
    });
    g.clear();
    const mesh=new T.Mesh(T.mergeGeometries(parts),solid);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    g.add(mesh,...keep);
  }
  return rooms;
}
