// Exporta o mesmo tour em um arquivo para abrir ou enviar sem a pasta web/.
// Requer somente Node.js. Os recursos locais prontos acompanham o projeto.
const fs = require('node:fs');
const path = require('node:path');
const web = path.resolve(__dirname,'../../web/apresentacao');
const output = path.resolve(__dirname,'../../dist/NexoSaude.html');
const read = file => fs.readFileSync(path.join(web,file),'utf8');
const data = (file,type) => 'data:'+type+';base64,'+fs.readFileSync(path.join(web,file)).toString('base64');
const inline = js => '<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';

function exportTour() {
  const images = {};
  for (const file of fs.readdirSync(path.join(web,'imagens')).filter(f=>f.endsWith('.webp'))) {
    images[path.basename(file,'.webp')] = data('imagens/'+file,'image/webp');
  }
  const css = read('tour.css').replace('vendor/PlusJakartaSans.woff2',data('vendor/PlusJakartaSans.woff2','font/woff2'));
  const licenses = ['three','PlusJakartaSans'].map(name=>read('vendor/LICENSE-'+name+'.txt')).join('\n');
  const scripts = [inline('window.NexoImagens='+JSON.stringify(images))];
  const html = read('index.html')
    .replaceAll('../logo.png',data('../logo.png','image/png'))
    .replace('<link rel="stylesheet" href="tour.css">',()=>'<style>'+css+'</style>')
    .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{
      scripts.push(inline(read(file)));
      return '';
    })
    .replace('</body>',()=>scripts.join('\n')+'\n'+
      '<script type="text/plain" id="licencas">'+licenses+'</script>\n</body>');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,html);
  return output;
}

if (require.main===module) console.log(exportTour());
module.exports = { exportTour };
