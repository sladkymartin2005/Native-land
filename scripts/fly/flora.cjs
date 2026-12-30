// Z kořene projektu: node scripts/fly/flora.cjs (sharp 0.34.5).
// Levá polovina snímku v osadě je barva s krytím, pravá je osvětlení.
// Jedna mapa pro celý let, včetně siluet korun pro stíny.
const sharp = require('sharp');
const book = require('../../media/camera/plants.json');
const names = Object.keys(book).sort();
const cell = 144, pad = 8, side = 8 * cell;
async function build() {
  const tiles = [];
  if (names.length > 48) throw Error('Rozšířit atlas i v js/village.js');
  for (const [i, name] of names.entries()) {
    const src = sharp('media/camera/p-' + name + '.webp');
    const { width, height } = await src.metadata();
    const input = await src.extract({left:0, top:0, width:width >> 1, height})
      .resize(cell-2*pad,cell-2*pad,{fit:'fill'}).png().toBuffer();
    tiles.push({input, left:i%8*cell+pad, top:(i>>3)*cell+pad});
  }
  // Šest různých výřezů trsů ze stejné palety trávy jako v osadách.
  for(let i=0;i<6;i++) {
    const input=await sharp('media/camera/grass.webp')
      .extract({left:(i%2)*1024,top:65+Math.floor(i/2)*560,width:1024,height:496})
      .resize(128,128,{fit:'fill'}).png().toBuffer();
    tiles.push({input,left:i*cell+pad,top:6*cell+pad});
  }
  await sharp({create:{width:side,height:side,channels:4,background:'#00000000'}})
    .composite(tiles).webp({quality:89,alphaQuality:96}).toFile('media/fly/flora.webp');
}
build().catch(e=>{console.error(e);process.exitCode=1;});
