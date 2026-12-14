// node tools/compress.mjs [in.glb] [out.glb] : deterministic Draco compression for cabin.glb (preserves 12-bit vertex colors/UVs)
import { NodeIO } from "@gltf-transform/core";
import { KHRDracoMeshCompression } from "@gltf-transform/extensions";
import { draco } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import fs from "fs";
import path from "path";

const def = path.resolve(import.meta.dirname, "../site/assets/cabin.glb");
const src = process.argv[2] || def, dst = process.argv[3] || src;
const before = fs.statSync(src).size;
const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({ "draco3d.encoder": await draco3d.createEncoderModule() });
const doc = await io.read(src);
await doc.transform(draco({
  method: "edgebreaker", encodeSpeed: 5, decodeSpeed: 5, quantizationVolume: "mesh",
  quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 12, quantizeGeneric: 8
}));
await io.write(dst, doc);
const after = fs.statSync(dst).size;
console.log(`DRACO ${(before/1e6).toFixed(2)} MB -> ${(after/1e6).toFixed(2)} MB (${Math.round((1-after/before)*100)}% smaller)`);
