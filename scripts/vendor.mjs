// Copies browser builds of third-party libraries into public/vendor (run automatically after npm install).
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const out = new URL('../public/vendor/', import.meta.url);
await mkdir(out, { recursive: true });
const nm = p => new URL('../node_modules/' + p, import.meta.url);
await cp(nm('@supabase/supabase-js/dist/umd/supabase.js'), new URL('supabase.js', out));
await cp(nm('@supabase/supabase-js/LICENSE'), new URL('SUPABASE-LICENSE.txt', out));
const chess = (await readFile(nm('chess.js/dist/esm/chess.js'), 'utf8')).replace(/\n\/\/# sourceMappingURL=.*$/m, '');
await writeFile(new URL('chess.mjs', out), chess);
await cp(nm('chess.js/LICENSE'), new URL('CHESSJS-LICENSE.txt', out));
console.log('vendor libraries copied to public/vendor');
// Leaflet (maps for /budgettracker)
await mkdir(new URL('leaflet/', out), { recursive: true });
await cp(nm('leaflet/dist/leaflet.js'), new URL('leaflet/leaflet.js', out));
await cp(nm('leaflet/dist/leaflet.css'), new URL('leaflet/leaflet.css', out));
await cp(nm('leaflet/dist/images'), new URL('leaflet/images', out), {recursive:true});
await cp(nm('leaflet/LICENSE'), new URL('leaflet/LICENSE.txt', out));
console.log('leaflet copied');
// Puppet Stage (/apps/puppet-stage/): three.js with its controls as one module, MediaPipe face tracking, Fredoka.
{
  const { build } = await import('esbuild');
  const dir = new URL('puppet/', out);
  await mkdir(new URL('wasm/', dir), { recursive: true });
  await build({
    stdin: {
      contents: "export * from 'three';\nexport { OrbitControls } from 'three/addons/controls/OrbitControls.js';\nexport { TransformControls } from 'three/addons/controls/TransformControls.js';\nexport { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';\n",
      resolveDir: fileURLToPath(new URL('../', import.meta.url))
    },
    bundle: true, format: 'esm', minify: true, legalComments: 'none',
    outfile: fileURLToPath(new URL('three.js', dir))
  });
  await cp(nm('three/LICENSE'), new URL('THREE-LICENSE.txt', dir));
  const vision = (await readFile(nm('@mediapipe/tasks-vision/vision_bundle.mjs'), 'utf8')).replace(/\n\/\/# sourceMappingURL=.*$/m, '');
  await writeFile(new URL('vision.mjs', dir), vision);
  for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'])
    await cp(nm('@mediapipe/tasks-vision/wasm/' + f), new URL('wasm/' + f, dir));
  await cp(nm('@mediapipe/tasks-vision/LICENSE'), new URL('MEDIAPIPE-LICENSE.txt', dir));
  for (const f of ['fredoka-latin-wght-normal.woff2', 'fredoka-latin-ext-wght-normal.woff2'])
    await cp(nm('@fontsource-variable/fredoka/files/' + f), new URL(f, dir));
  await cp(nm('@fontsource-variable/fredoka/LICENSE'), new URL('FREDOKA-LICENSE.txt', dir));
  console.log('puppet stage libraries copied');
}
