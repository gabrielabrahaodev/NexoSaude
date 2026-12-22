const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const {exportTour} = require('./exportar.cjs');

const web = path.resolve(__dirname,'../../web');
let browser, portable;
before(async()=>{
  portable=exportTour();
  browser=await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args:['--enable-unsafe-swiftshader'],
  });
});
after(()=>browser?.close());

async function open(t,{file=false,flat=false,width=1366,height=768,animate=false}={}) {
  const page=await browser.newPage({
    viewport:{width,height},reducedMotion:animate?'no-preference':'reduce',offline:true
  });
  const errors=[], requests=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url().slice(0,110)));
  page.on('request',r=>requests.push(r.url().slice(0,180)));
  t.after(async()=>{
    await page.close();
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests.filter(url=>!url.startsWith('file:')),[]);
    if(file) assert.equal(requests.length,1,'O HTML portátil precisa conter todos os recursos');
  });
  if(flat) await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      return type==='webgl2'?null:original.call(this,type,...args);
    };
  });
  await page.goto(pathToFileURL(file?portable:path.join(web,'apresentacao/index.html')).href);
  await page.waitForSelector('.pin .label');
  assert.equal(await page.locator('.flat').count(),flat?1:0);
  return page;
}

const action=(page,name,i)=>page.click('[data-action="'+name+'"]'+(i===undefined?'':'[data-value="'+i+'"]'));
const step=(page,i)=>page.click('#progress [data-step="'+i+'"]');
const contents=async page=>(await page.innerText('#example')).replace(/\s+/g,' ');

test('A página pública aponta para o tour. Giro, zoom, seleção, menu e teclado funcionam',async t=>{
  assert.match(fs.readFileSync(path.join(web,'landing.html'),'utf8'),/src="apresentacao\/index.html"/);
  const p=await open(t);
  const pos=async()=>Math.round((await p.locator('.pin[data-step="3"] .point').boundingBox()).x);
  const start=await pos();
  const {x,y,width,height}=await p.locator('canvas').boundingBox();
  await p.mouse.move(x+width/2,y+height/2);
  await p.mouse.down();
  await p.mouse.move(x+width*0.66,y+height*0.52,{steps:4});
  await p.mouse.up();
  await p.waitForTimeout(180);
  const moved=await pos();
  assert.ok(Math.abs(moved-start)>20);
  await p.click('#in');
  await p.waitForTimeout(180);
  assert.notEqual(await pos(),moved);
  await p.click('#reset');
  await p.waitForTimeout(180);
  assert.ok(Math.abs((await pos())-start)<2);
  await p.getByRole('button',{name:'Explorar Odontologia'}).click();
  assert.equal(await p.innerText('#title'),'Odontologia');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.innerText('#title'),'Psicologia');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.intro');
  await p.click('#menu');
  await p.click('#popup [data-step="5"]');
  assert.equal(await p.innerText('#title'),'Financeiro');
  await p.click('#help');
  assert.match(await p.innerText('#dialogBody'),/fictícios/);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('dialog[open]').count(),0);
});

test('O HTML portátil conecta agenda, portal, prontuário, pacote, baixa e troca de unidade',async t=>{
  const p=await open(t,{file:true});
  await p.click('.intro .primary');
  await action(p,'slot',0);
  await p.click('#forward');
  assert.match(await contents(p),/09:00/);
  await action(p,'confirm');
  await p.click('#back');
  assert.match(await contents(p),/Confirmado/);
  await step(p,2);
  await action(p,'schedule');
  await action(p,'ask',2);
  await action(p,'reject');
  assert.match(await contents(p),/09:00 A confirmar/);
  await action(p,'schedule');
  await action(p,'ask',2);
  await step(p,1);
  await action(p,'approve');
  assert.match(await contents(p),/14:00 Confirmado/);
  await step(p,3);
  await action(p,'tooth',1);
  await action(p,'complete');
  assert.match(await contents(p),/Prontuário.*dente 15/);
  await step(p,4);
  for(const [choice,value] of [[0,600],[1,600],[3,450],[2,450]]) {
    await action(p,'attendance',choice);
    assert.ok((await contents(p)).endsWith('R$ '+value+',00'));
  }
  await step(p,5);
  assert.match(await contents(p),/Dente 15.*A receber R\$ 280,00/);
  await action(p,'unit',1);
  assert.match(await contents(p),/Caio Alves.*A receber R\$ 450,00/);
  await action(p,'pay');
  await step(p,4);
  assert.match(await contents(p),/Pacote pago/);
  assert.equal(await p.locator('[data-action="attendance"]').count(),0);
  await step(p,6);
  assert.match(await contents(p),/Unidade Jardim.*R\$ 450,00/);
  await action(p,'unit',0);
  assert.match(await contents(p),/Unidade Centro.*R\$ 0,00/);
  await action(p,'end');
  assert.match((await p.innerText('#popup')).replace(/\s+/g,' '),/dente 15.*450,00.*280,00/);
  await p.click('#popup [data-step="0"]');
  await p.click('#menu');
  await action(p,'restart');
  await step(p,1);
  assert.match(await contents(p),/10:30 A confirmar/);
});

test('Sem WebGL, os sete cenários e os exemplos ainda funcionam no celular offline',async t=>{
  const p=await open(t,{file:true,flat:true,width:390,height:844});
  await p.waitForFunction(()=>document.querySelector('.fallback').naturalWidth===1280);
  assert.equal(await p.locator('.controls').isVisible(),false);
  const images=new Set();
  for(const i of [0,2,3,4,5,6,1]) {
    await step(p,i);
    const image=await p.locator('.fallback').evaluate(async img=>{await img.decode();return img.src.length});
    images.add(image);
    assert.equal(await p.evaluate(()=>document.body.scrollWidth),390);
  }
  assert.equal(images.size,7);
  await action(p,'slot',2);
  await step(p,2);
  await action(p,'confirm');
  assert.match(await contents(p),/14:00 Confirmado/);
});

test('As seis etiquetas e os controles cabem em telas de 320 a 1920 pixels',async t=>{
  const p=await open(t,{flat:true});
  for(const [width,height] of [[320,640],[360,740],[390,844],[412,915],[768,1024],[844,390],[1024,768],[1280,720],[1440,900],[1920,1080]]) {
    await p.setViewportSize({width,height});
    await step(p,0);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const ok=await p.evaluate(()=>{
      const labels=Array.from(document.querySelectorAll('.label'),el=>el.getBoundingClientRect());
      return labels.every((a,i)=>a.left>=0&&a.right<=innerWidth&&labels.every((b,j)=>
        i===j||b.right<=a.left||a.right<=b.left||b.bottom<=a.top||a.bottom<=b.top));
    });
    assert.ok(ok,'Etiquetas em '+width+' × '+height);
    for(let i=0;i<=6;i++) {
      const overflow=await p.evaluate(i=>{
        document.querySelector('#progress').children[i].click();
        return Array.from(document.querySelectorAll('.copy,.demo,.choices,.row,.pager,header,footer'))
          .filter(node=>node.scrollWidth>node.clientWidth+2).map(node=>node.className||node.tagName);
      },i);
      assert.deepEqual(overflow,[],width+' × '+height+' módulo '+i);
    }
  }
});

test('Cliques rápidos durante a transição deixam a última sala selecionada',async t=>{
  const p=await open(t,{animate:true,width:1024,height:768});
  await p.click('.intro .primary');
  await step(p,4);
  await step(p,2);
  await p.waitForTimeout(850);
  assert.equal(await p.innerText('#title'),'Portal do paciente');
  await action(p,'confirm');
  await p.click('.return');
  await p.waitForTimeout(850);
  await p.click('.pin[data-step="1"] .point');
  assert.match(await contents(p),/Confirmado/);
});

test('A landing mantém o tour incorporado, inclusive por toque e em tela cheia', async t=>{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  t.after(()=>page.close());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  // Reproduz o layout público do Hosting em memória e isola os CDNs da landing.
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='cdn.tailwindcss.com') {
      return route.fulfill({contentType:'application/javascript',body:'window.tailwind = {};'});
    }
    if(url.origin!=='https://clinica.test') return route.fulfill({body:''});
    const file=url.pathname==='/'?'landing.html':url.pathname.slice(1);
    if(!/^(landing\.html|logo\.png|apresentacao\/[a-zA-Z0-9_./-]+)$/.test(file)||file.includes('..')) return route.abort();
    return route.fulfill({path:path.join(web,file)});
  });
  await page.goto('https://clinica.test/');
  await page.tap('a[href="#tour"]');
  await page.waitForURL('https://clinica.test/#tour');
  const tour=page.frameLocator('#tour iframe');
  await tour.locator('.pin[data-step="4"]').tap();
  await tour.locator('[data-action="attendance"][data-value="0"]').tap();
  const summary=async()=> (await tour.locator('#example').innerText()).replace(/\s+/g,' ');
  assert.match(await summary(),/Valor do mês R\$ 600,00/);
  await tour.locator('#fullscreen').tap();
  await page.waitForFunction(()=>document.fullscreenElement?.tagName==='IFRAME');
  await tour.locator('#forward').tap();
  await tour.locator('#fullscreen').tap();
  await page.waitForFunction(()=>!document.fullscreenElement);
  await tour.locator('[data-action="unit"][data-value="1"]').tap();
  assert.match(await summary(),/A receber R\$ 600,00/);
  assert.equal(page.url(),'https://clinica.test/#tour');
  assert.deepEqual(errors,[]);
});
