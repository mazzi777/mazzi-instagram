// Baixa os recursos 3D de terceiros usados nas tomadas (não vão para o git: são grandes e têm origem oficial).
// - Poly Haven (https://polyhaven.com, licença CC0): luz de rua (HDRI) e texturas.
// - Modelos do site da Mazzi (aj-clinic/apps/web/public/site/3d/modelos): vêm comprimidos em meshopt, que o Blender não
//   lê; este script os reabre. A licença de cada um está em estudio/CREDITOS.md.
// Uso: node estudio/3d/recursos.mjs <pasta-destino> [pasta-dos-modelos-do-site]
import { mkdirSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const [destino, modelosDoSite] = process.argv.slice(2);
if (!destino) { console.error('uso: node recursos.mjs <pasta-destino> [pasta-dos-modelos]'); process.exit(1); }

const HDRIS = { pretville_street: '2k', palermo_sidewalk: '2k', cobblestone_street_night: '2k', photo_studio_01: '1k' };
const TEXTURAS = ['marble_01', 'terrazzo_tiles', 'black_walnut_veneer_01', 'bamboo_veneer', 'concrete_floor_worn_001', 'painted_plaster_wall'];
// Objetos dos ramos nas fachadas do site e nas peças do Instagram (todos CC0): glTF com texturas de 1k.
const MODELOS = ['binder_notebook', 'stationery_supplies', 'desk_lamp_arm_01', 'book_encyclopedia_set_01', 'marble_bust_01', 'round_spectacles', 'digital_wrist_watch', 'plastic_thermos',
  'potted_plant_04', 'combination_wrench', 'metal_toolbox', 'old_tyre', 'small_oil_can_01', 'concrete_cat_statue', 'wooden_bowl_01', 'baseball_01', 'plastic_crate_02', 'food_apple_01', 'bananas',
  'food_avocado_01', 'industrial_wall_lamp', 'plastic_monobloc_chair_01', 'BarberShopChair_01', 'standing_chalkboard_01', 'potted_plant_01', 'potted_plant_02', 'planter_box_01',
  'pachira_aquatica_01', 'wine_bottles_01', 'croissant', 'wicker_basket_01', 'clipboard', 'exterior_aircon_unit', 'power_box_01', 'cardboard_box_01', 'wooden_crate_01',
  'metal_stool_01', 'spray_paint_bottles', 'long_life_food', 'CheeseBox_01', 'caged_hanging_light', 'fern_02', 'wall_clock', 'CashRegister_01', 'plastic_crate_01', 'dining_chair_02', 'alarm_clock_01', 'WetFloorSign_01'];
const MAPAS = { Diffuse: 'cor', Rough: 'aspereza', nor_gl: 'normal' };
const UA = { 'user-agent': 'asset-fetch/1.0' };

const json = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
async function baixar(url, arquivo) {
  if (existsSync(arquivo)) return;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  writeFileSync(arquivo, Buffer.from(await r.arrayBuffer()));
  console.log('baixado', path.basename(arquivo));
}

mkdirSync(path.join(destino, 'hdri'), { recursive: true });
mkdirSync(path.join(destino, 'texturas'), { recursive: true });
await Promise.all([
  ...Object.entries(HDRIS).map(async ([nome, res]) => {
    const f = await json(`https://api.polyhaven.com/files/${nome}`);
    await baixar(f.hdri[res].hdr.url, path.join(destino, 'hdri', `${nome}.hdr`));
  }),
  ...TEXTURAS.map(async (nome) => {
    const f = await json(`https://api.polyhaven.com/files/${nome}`);
    await Promise.all(Object.entries(MAPAS).map(async ([mapa, sufixo]) => {
      const url = f[mapa]?.['2k']?.jpg?.url;
      if (url) await baixar(url, path.join(destino, 'texturas', `${nome}-${sufixo}.jpg`));
      else console.warn(`${nome}: sem mapa ${mapa}`);
    }));
  }),
  ...MODELOS.map(async (nome) => {
    const g = (await json(`https://api.polyhaven.com/files/${nome}`)).gltf?.['1k']?.gltf;
    if (!g) return console.warn(`${nome}: sem glTF de 1k`);
    const pasta = path.join(destino, 'poly', nome);
    mkdirSync(path.join(pasta, 'textures'), { recursive: true });
    await baixar(g.url, path.join(pasta, `${nome}.gltf`));
    await Promise.all(Object.entries(g.include).map(([rel, x]) => { mkdirSync(path.dirname(path.join(pasta, rel)), { recursive: true }); return baixar(x.url, path.join(pasta, rel)); }));
  }),
]);

if (modelosDoSite) {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { dequantize } = await import('@gltf-transform/functions');
  const { MeshoptDecoder } = await import('meshoptimizer');
  await MeshoptDecoder.ready;
  mkdirSync(path.join(destino, 'modelos'), { recursive: true });
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const f of readdirSync(modelosDoSite).filter((n) => n.endsWith('.glb'))) {
    const doc = await io.read(path.join(modelosDoSite, f));
    await doc.transform(dequantize());
    for (const e of doc.getRoot().listExtensionsUsed()) if (/meshopt|quantization/.test(e.extensionName)) e.dispose();
    await io.write(path.join(destino, 'modelos', f), doc);
    console.log('aberto', f);
  }
}
