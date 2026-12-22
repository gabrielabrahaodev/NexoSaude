(() => {
  'use strict';
  const embedded=window.self!==window.top;
  document.documentElement.classList.toggle('embedded',embedded);
  const $ = selector => document.querySelector(selector);
  const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
  const modules = [
    {id:'', label:'Visão geral', icon:'cube'},
    {id:'agenda', label:'Agenda', icon:'calendar', room:'Recepção',
      summary:'A recepção escolhe o profissional e o horário. Selecione uma das vagas da Dra. Alice para agendar a consulta de Lívia.'},
    {id:'portal', label:'Portal do paciente', icon:'mobile', room:'Sala de espera',
      summary:'Pelo link da clínica, Lívia pode confirmar a consulta ou pedir outro horário. A equipe decide se aprova a mudança.'},
    {id:'odonto', label:'Odontologia', icon:'tooth', room:'Consultório odontológico',
      summary:'O dentista consulta a ficha, o odontograma e o plano de tratamento. Ao finalizar a consulta, registra a evolução no prontuário.'},
    {id:'psico', label:'Psicologia', icon:'brain', room:'Sala de terapia',
      summary:'Na unidade de psicologia, Caio já veio a três sessões. Veja como o registro da quarta sessão afeta a cobrança do pacote mensal.'},
    {id:'financeiro', label:'Financeiro', icon:'wallet', room:'Caixa',
      summary:'A equipe confere as cobranças de cada unidade e registra o que recebeu. Finalizar a consulta mantém a cobrança em aberto até a baixa.'},
    {id:'gestao', label:'Multiclínicas', icon:'building', room:'Gestão',
      summary:'A gestão alterna entre as unidades vinculadas. Cada uma tem sua equipe e suas ferramentas. Troque de unidade para comparar.'}
  ];
  const times=['09:00','10:30','14:00'];
  const units=['Odontologia','Psicologia'];
  const money=value=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const initial=()=>({slot:1,confirmed:false,request:null,complete:false,tooth:16,
    attendance:2,paid:[false,false],unit:0});
  let demo=initial(), index=0;
  const popup=$('#popup'), example=$('#example'), stage=$('.stage');
  const moduleNumber=n=>String(n).padStart(2,'0');
  const items=modules.slice(1);
  const pageButtons=modules.map((m,i)=>
    '<button data-step="'+i+'" title="'+m.label+'" aria-label="'+m.label+'"></button>').join('');
  $('#progress').innerHTML=pageButtons;
  $('.pins').innerHTML=items.map((m,i)=>
    '<button class="pin" data-step="'+(i+1)+'" aria-label="Explorar '+m.label+'">'+
      '<span class="point"></span><span class="label">'+icon(m.icon)+m.label+'</span></button>').join('');
  $('.lines').innerHTML=items.map(()=>'<path/>').join('');
  const pins=items.map((m,i)=>{
    const button=$('.pins').children[i];
    button.addEventListener('pointerenter',()=>highlight(m.id));
    button.addEventListener('pointerleave',()=>highlight(''));
    return {id:m.id,button,point:button.firstElementChild,label:button.lastElementChild,line:$('.lines').children[i]};
  });
  function highlight(id) {
    pins.forEach(pin=>{
      pin.button.classList.toggle('hot',pin.id===id);
      pin.line.classList.toggle('hot',pin.id===id);
    });
  }

  // Distribui as etiquetas ao redor do modelo. A ordem circular evita cruzar
  // os traços de chamada quando o visitante gira a clínica.
  function place(coords,scale) {
    const w=stage.clientWidth,h=stage.clientHeight;
    const small=w<540;
    const slots=(small?
      [[-5.1,-6.89],[2.25,-6.72],[7.1,-3.95],[5.85,5.74],[-4.65,5.1],[-7.35,-3.56]]:
      [[-5.3,-5.87],[2.16,-5.42],[7.61,-3.56],[6.03,5.38],[-4.8,4.41],[-8.13,-3.15]]
    ).map(([x,y])=>[w/2+scale*x,h/2+scale*y]);
    const ordered=Object.keys(coords).sort((a,b)=>{
      const angle=([x,y])=>Math.atan2(y-h/2,x-w/2);
      return angle(coords[a])-angle(coords[b]);
    });
    let best=Infinity, offset=0;
    for(let i=0;i<6;i++) {
      let cost=0;
      for(let j=0;j<6;j++) {
        const [x,y]=coords[ordered[j]], [a,b]=slots[(j+i)%6];
        cost+=(a-x)**2+(b-y)**2;
      }
      if(cost<best) {best=cost;offset=i}
    }
    const sizes=pins.map(p=>[p.label.offsetWidth/2+4,p.label.offsetHeight/2+4]);
    pins.forEach(({id,button,point,line},i)=>{
      const [x,y]=coords[id];
      const [dx,dy]=slots[(ordered.indexOf(id)+offset)%6];
      const [mx,my]=sizes[i];
      const a=Math.max(mx,Math.min(w-mx,dx)),b=Math.max(my,Math.min(h-my,dy));
      button.style.left=a+'px';
      button.style.top=b+'px';
      point.style.left=(x-a+mx-4)+'px';
      point.style.top=(y-b+my-4)+'px';
      const elbow=y+Math.sign(b-y)*Math.min(Math.abs(a-x),Math.abs(b-y)*0.68);
      line.setAttribute('d','M'+x+' '+y+' L'+a+' '+elbow+' V'+b);
    });
  }
  const view=criarVisao(stage,go,highlight,place);

  const status=()=>demo.complete?'Finalizado':demo.request!==null?'Remarcação solicitada':demo.confirmed?'Confirmado':'A confirmar';
  const appointment=()=>'Segunda, 8 de junho · '+times[demo.slot];
  const balance=unit=>unit===0?280:150*(demo.attendance<=1?4:3);
  const person=(name,subtitle,tag='',ok=false)=>
    '<div class="row"><span class="person">'+name.split(' ').map(s=>s[0]).join('')+'</span>'+
    '<div><strong>'+name+'</strong><small>'+subtitle+'</small></div>'+
    (tag?'<span class="badgetext '+(ok?'done':'')+'">'+tag+'</span>':'')+'</div>';
  const patient=()=>person('Lívia Martins',appointment(),status(),demo.complete||demo.confirmed&&demo.request===null);
  const note=s=>'<div class="muted">'+s+'</div>';
  const success=s=>'<div class="row notice">'+icon('ok')+s+'</div>';
  const tag=s=>'<div class="tag">'+s+'</div>';
  const btn=(action,text,style='action')=>'<button class="'+style+'" data-action="'+action+'">'+text+'</button>';
  const replay=(action,text)=>btn(action,text,'replay');
  const choices=(key,options,selected,skip=-1)=>'<div class="choices">'+options.map((s,i)=>i===skip?'':(
    '<button class="choice" aria-pressed="'+(selected===i)+'" data-action="'+key+'" data-value="'+i+'">'+s+'</button>')).join('')+'</div>';
  const row=(a,b)=>'<div class="row spread">'+a+b+'</div>';
  const amount=(title,value)=>'<div class="row spread divider">'+title+'<strong class="amount">'+money(value)+'</strong></div>';
  const unitToggle=()=>choices('unit',units,demo.unit);

  function request() {
    return tag('Lívia pediu para mudar das '+times[demo.slot]+' para as '+times[demo.request]+'.')+
      row(btn('reject','Recusar','action ghost'),btn('approve','Aprovar horário'));
  }
  function agenda() {
    if(demo.complete) return patient()+success('Evolução disponível no prontuário.')+replay('visit','Refazer consulta');
    if(demo.request!==null) return patient()+request();
    return patient()+choices('slot',times,demo.slot)+note(demo.confirmed?
      'Lívia confirmou pelo portal. Alterar o horário pede nova confirmação.':
      'Consulta marcada para as '+times[demo.slot]+'. No próximo módulo, veja o que Lívia recebe no portal.');
  }
  let rescheduling=false;
  function portal() {
    if(demo.complete) return patient()+note('Consulta concluída. O histórico continua disponível na ficha.')+replay('visit','Refazer consulta');
    if(demo.request!==null) return patient()+note('Agora você está no papel da recepção.')+request();
    if(rescheduling) return patient()+note('Escolha uma vaga para solicitar à equipe.')+
      choices('ask',times,null,demo.slot)+replay('cancel','Voltar');
    return patient()+(demo.confirmed?success('A agenda da clínica já mostra a confirmação.')+
      row(replay('schedule','Pedir outro horário'),replay('visit','Refazer exemplo')):
      row(btn('schedule','Pedir remarcação','action ghost'),btn('confirm','Confirmar consulta')));
  }
  function dental() {
    if(demo.request!==null) return patient()+note('Há um pedido de remarcação. Decida o horário antes do atendimento.')+request();
    const record='Restauração realizada no dente '+demo.tooth+'.';
    if(demo.complete) return patient()+success('Presença e evolução registradas.')+
      tag('<strong>Prontuário · Dra. Alice</strong>'+record)+replay('visit','Refazer consulta');
    return patient()+note('Restauração · Selecione o dente atendido')+
      choices('tooth',[16,15,14].map(n=>icon('tooth')+n),16-demo.tooth)+
      tag('Evolução · '+record)+btn('complete','Finalizar atendimento');
  }
  function psychology() {
    const result=['As quatro sessões entram no cálculo.','A falta sem atestado entra no cálculo.',
      'A falta com atestado fica fora da cobrança.','A cobrança parcial considera as três sessões finalizadas.'];
    const labels=['Presença','Falta','Atestado','Pendente'];
    return person('Caio Alves','Junho · 4 sessões de R$ 150',money(600))+
      (demo.paid[1]?tag('4ª sessão · '+labels[demo.attendance])+success('Pacote pago. O valor registrado fica preservado.')+
        replay('undoPackage','Refazer simulação do pacote'):
        choices('attendance',labels,demo.attendance)+note(result[demo.attendance]))+
      amount(demo.paid[1]?'Recebido':'Valor do mês',balance(1));
  }
  function finance() {
    const u=demo.unit;
    const total=balance(u), paid=demo.paid[u];
    return unitToggle()+(u?person('Caio Alves','Pacote de junho'):person('Lívia Martins','Restauração · Dente '+demo.tooth))+
      amount(paid?'Recebido':'A receber',total)+(paid?
        row(success('Saldo em aberto de R$ 0,00'),replay('undo','Refazer')):
        btn('pay','Simular recebimento'));
  }
  function management() {
    const u=demo.unit;
    return unitToggle()+row('<strong>'+(u?'Unidade Jardim':'Unidade Centro')+'</strong>',u?'Psicologia':'Odontologia')+
      tag(u?'Dra. Clara · Psicóloga<br>Fluxo terapêutico e pacotes mensais':'Dra. Alice · Dentista<br>Orçamentos, odontograma e laboratório')+
      amount('Recebido neste exemplo',demo.paid[u]?balance(u):0)+btn('end','Concluir tour');
  }
  const examples=[null,agenda,portal,dental,psychology,finance,management];
  function refresh() {
    if(index) example.innerHTML=examples[index]();
  }
  function go(to,instant=false) {
    const next=typeof to==='number'?to:modules.findIndex(m=>m.id===to);
    if(next<0||next>=modules.length) return;
    if(popup.open) popup.close();
    index=next;
    rescheduling=false;
    const m=modules[index];
    highlight('');
    $('.shell').classList.toggle('selected',!!index);
    $('.intro').hidden=!!index;
    $('#detail').hidden=!index;
    if(index) {
      $('#chapter').textContent=moduleNumber(index)+' / 06  ·  '+m.room;
      $('#title').textContent=m.label;
      $('#summary').textContent=m.summary;
      refresh();
    }
    $('#back').disabled=index===0;
    const label=index===6?'Concluir tour':'Próximo · '+modules[index+1].label;
    $('#forward').setAttribute('aria-label',label);
    $('#forward').title=label+' (→)';
    for(const item of $('#progress').children) {
      if(+item.dataset.step===index) item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    }
    view.show(m.id,instant);
    $('#feedback').textContent=m.label+(index?'. '+m.summary:'');
    if(!document.activeElement.getClientRects().length||document.activeElement.closest('.pins')) {
      $(index?'#title':'.intro .primary').focus({preventScroll:true});
    }
    if(window.scrollY) window.scrollTo(0,0);
  }

  const actions={
    slot:v=>{if(v!==demo.slot) {demo.slot=v;demo.confirmed=false}},
    confirm:()=>{demo.confirmed=true},
    schedule:()=>{rescheduling=true},
    cancel:()=>{rescheduling=false},
    ask:v=>{demo.request=v;rescheduling=false},
    approve:()=>{demo.slot=demo.request;demo.request=null;demo.confirmed=true},
    reject:()=>{demo.request=null;demo.confirmed=false},
    tooth:v=>{demo.tooth=16-v},
    complete:()=>{demo.complete=true;demo.confirmed=true},
    visit:()=>{demo.complete=false;demo.confirmed=false;demo.request=null},
    attendance:v=>{demo.attendance=v},
    unit:v=>{demo.unit=v},
    pay:()=>{demo.paid[demo.unit]=true},
    undo:()=>{demo.paid[demo.unit]=false},
    undoPackage:()=>{demo.paid[1]=false},
    end:finish
  };
  example.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');
    if(!b) return;
    const {action,value}=b.dataset;
    actions[action](Number(value));
    if(!index||popup.open) return;
    refresh();
    const target=example.querySelector('[data-action="'+action+'"][data-value="'+value+'"]')||example.querySelector('button');
    target?.focus({preventScroll:true});
    $('#feedback').textContent=example.innerText;
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-step]');
    if(button?.matches('.intro .primary')) demo=initial();
    if(button) go(+button.dataset.step);
  });
  $('#back').onclick=()=>go(index-1);
  $('#forward').onclick=()=>index===6?finish():go(index+1);
  $('#in').onclick=()=>view.adjustZoom(1.15);
  $('#out').onclick=()=>view.adjustZoom(1/1.15);
  $('#reset').onclick=()=>view.show(modules[index].id);
  $('#close').onclick=()=>popup.close();
  popup.addEventListener('click',e=>{
    if(e.target!==popup) return;
    const r=popup.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) popup.close();
  });

  function openDialog(title,body) {
    $('#dialogTitle').textContent=title;
    $('#dialogBody').innerHTML=body;
    popup.showModal();
  }
  function finish() {
    const received=demo.paid.reduce((sum,paid,u)=>sum+(paid?balance(u):0),0);
    openDialog('O dia na clínica',
      '<div class="recap">'+
      person('Lívia Martins',appointment(),status(),demo.complete||demo.confirmed)+
      note(demo.complete?'A evolução do dente '+demo.tooth+' está no prontuário.':'A restauração continua no plano de tratamento.')+
      person('Caio Alves','Pacote de junho',money(balance(1)),true)+
      note(['Quatro presenças.','Três presenças e uma falta sem atestado.','Três presenças e uma falta com atestado.','Três presenças e uma sessão pendente.'][demo.attendance])+
      amount('Recebido nas duas unidades',received)+
      row(note('Saldo em aberto'),money(balance(0)+balance(1)-received))+
      '<button class="primary" data-step="0">Voltar à visão geral</button></div>');
  }
  $('#menu').onclick=()=>{
    openDialog('Módulos do tour',modules.map((m,i)=>
      '<button class="menu-row" data-step="'+i+'" '+(i===index?'aria-current="step"':'')+'>'+
      icon(m.icon)+m.label+'<span>'+(i?moduleNumber(i):'')+'</span></button>').join('')+
      btn('restart','Reiniciar simulação'));
    $('#dialogBody [data-action="restart"]').onclick=()=>{demo=initial();go(0)};
  };
  $('#help').onclick=()=>{
    openDialog('Como explorar',
      '<p><strong>Selecione um ambiente</strong> na maquete ou use Módulos para ir direto ao assunto.</p>'+
      (stage.classList.contains('flat')?'<p>Neste navegador, a maquete usa imagens fixas. Todas as simulações continuam disponíveis.</p>':
        '<p><strong>Arraste para girar.</strong> Use os botões + e − para o zoom. No teclado, use A e D para girar e R para restaurar a vista.</p>')+
      '<p><strong>Use as setas ← e →</strong> para mudar de módulo. Esc volta à visão geral.</p>'+
      '<p>As telas são exemplos simplificados com dados fictícios. Nenhuma ação envia mensagens, altera o sistema ou realiza pagamentos.</p>');
  };
  const fullscreen=$('#fullscreen');
  fullscreen.hidden=!document.fullscreenEnabled;
  fullscreen.onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      openDialog('Tela cheia indisponível','<p>Use o modo de tela cheia do navegador para ampliar a apresentação.</p>');
    }
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    fullscreen.title=active?'Sair da tela cheia':'Tela cheia';
    fullscreen.setAttribute('aria-label',fullscreen.title);
    fullscreen.innerHTML=icon(active?'exit':'full');
  });
  document.addEventListener('keydown',e=>{
    if(popup.open||e.ctrlKey||e.metaKey||e.altKey) return;
    const key=e.key.toLowerCase();
    const commands={arrowright:()=>$('#forward').click(),arrowleft:()=>$('#back').click(),
      escape:()=>go(0),home:()=>go(0),r:()=>$('#reset').click(),'+':()=>$('#in').click(),
      '=':()=>$('#in').click(),'-':()=>$('#out').click(),a:()=>view.rotate(-0.19),d:()=>view.rotate(0.19)};
    if(Object.hasOwn(commands,key)) {e.preventDefault();commands[key]()}
  });
  go(0,true);
})();
