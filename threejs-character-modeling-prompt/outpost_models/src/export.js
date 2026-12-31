// GLTFExporter wrapper and download handler.
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export function toGLB(object) {
  return new Promise((resolve, reject) => {
    new GLTFExporter().parse(object, resolve, reject, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
  });
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export async function exportModel(object) {
  const data = await toGLB(object);
  download(new Blob([data], { type: 'model/gltf-binary' }), `${object.name}.glb`);
  return data.byteLength;
}
