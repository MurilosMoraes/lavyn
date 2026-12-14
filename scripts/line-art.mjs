// Converte um desenho a nanquim (preto no branco) em PNG transparente com as linhas em dourado.
// Uso: node scripts/line-art.mjs entrada.jpg saida.png [r,g,b]
import sharp from 'sharp';
const [, , input, output, color = '248,214,122'] = process.argv;
const [r, g, b] = color.split(',').map(Number);
const { data, info } = await sharp(input).greyscale().raw().toBuffer({ resolveWithObject: true });
const out = Buffer.alloc(info.width * info.height * 4);
for (let i = 0; i < data.length; i++) {
  const ink = Math.min(1, Math.max(0, (225 - data[i]) / 150)); // papel vira 0, nanquim vira 1
  out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b;
  out[i * 4 + 3] = Math.round(ink * 255);
}
await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(output);
console.log('ok', output, info.width, info.height);
