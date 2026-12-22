// Necessário apenas ao mudar o modelo, a iluminação ou as versões das bibliotecas.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { buildSync } = require('esbuild');

const web = path.resolve(__dirname, '../../web/apresentacao');
const vendor = path.join(web, 'vendor');
const images = path.join(web, 'imagens');

function bundle() {
  fs.mkdirSync(vendor, {recursive:true});
  buildSync({
    stdin:{
      resolveDir:__dirname,
      contents:`
        export {
          Vector3, Group, Scene, OrthographicCamera, WebGLRenderer, VSMShadowMap,
          Mesh, MeshStandardMaterial, MeshBasicMaterial, MeshPhongMaterial,
          BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
          HemisphereLight, DirectionalLight, SRGBColorSpace, CatmullRomCurve3,
          TubeGeometry, Float32BufferAttribute, Matrix4, CanvasTexture, Raycaster
        } from "three";
        export { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
        export { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
      `
    },
    minify:true, bundle:true, format:'iife', globalName:'Nexo3D',
    outfile:path.join(vendor,'three.min.js'),
  });
  const font = path.join(__dirname, 'node_modules/@fontsource-variable/plus-jakarta-sans');
  fs.copyFileSync(path.join(font, 'files/plus-jakarta-sans-latin-wght-normal.woff2'),path.join(vendor,'PlusJakartaSans.woff2'));
  fs.copyFileSync(path.join(__dirname, '../../assets/fonts/OFL-PlusJakartaSans.txt'),path.join(vendor,'LICENSE-PlusJakartaSans.txt'));
  fs.copyFileSync(path.join(__dirname, 'node_modules/three/LICENSE'),path.join(vendor,'LICENSE-three.txt'));
}

async function stills() {
  fs.mkdirSync(images, {recursive:true});
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args:['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({viewport:{width:1280,height:843}, reducedMotion:'reduce'});
    await page.setContent('<body style="margin:0"><main style="height:100vh;width:100vw"><canvas></canvas></main></body>');
    for (const file of ['vendor/three.min.js','clinica.js','visao.js']) {
      await page.addScriptTag({path:path.join(web,file)});
    }
    await page.evaluate(()=>{
      if (!document.querySelector('canvas').getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true})) {
        throw new Error('WebGL 2 é necessário para gerar as vistas.');
      }
      window.view=criarVisao(document.querySelector('main'),()=>{},()=>{},()=>{});
    });
    for(const id of ['','agenda','portal','odonto','psico','financeiro','gestao']) {
      if(id) await page.setViewportSize({width:1080,height:845});
      const data=await page.evaluate(async id=>{
        window.view.show(id,true);
        await new Promise(requestAnimationFrame);
        return document.querySelector('canvas').toDataURL('image/webp',0.92);
      },id);
      if(!data.startsWith('data:image/webp;')||data.length<12000) throw new Error('Vista ausente para '+id);
      fs.writeFileSync(path.join(images,(id||'clinica')+'.webp'),Buffer.from(data.split(',')[1],'base64'));
    }
  } finally {
    await browser.close();
  }
}

if (!process.argv.includes('--imagens')) bundle();
if (!process.argv.includes('--vendor')) stills().catch(error=>{console.error(error);process.exitCode=1});
