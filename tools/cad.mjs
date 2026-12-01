// Compress a SolidWorks glTF/GLB export for the web, keeping every part's name.
// Usage: node tools/cad.mjs <in.glb> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const [inp, out] = process.argv.slice(2);
if (!inp || !out) { console.error('Usage: node tools/cad.mjs <in.glb> <out.glb>'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
// drop SolidWorks' saved camera node; the viewer frames the model itself
for (const n of doc.getRoot().listNodes()) if (n.getCamera()) { n.setCamera(null); }
await doc.transform(dedup(), prune({ keepLeaves: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, doc);
const parts = doc.getRoot().listNodes().filter(n => n.getMesh()).length;
console.log(out, parts + ' parts');
