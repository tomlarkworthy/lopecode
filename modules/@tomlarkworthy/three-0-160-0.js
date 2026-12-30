const _threeintro = function _1(md){return(
md`# three@0.160.0

~~~js
import {THREE} from "@tomlarkworthy/three-0-160-0"
~~~`
)};
const _threelib = async function _THREE(unzip,FileAttachment){
  const blob = await unzip(FileAttachment("three-0.160.0.module.min.js.gz"));
  const objectURL = URL.createObjectURL(new Blob([blob], { type: "application/javascript" }));
  try {
    return await import(objectURL);
  } finally {
    URL.revokeObjectURL(objectURL);
  }
};
const _unzip = function _unzip(Response,DecompressionStream){return(
async (attachment) =>
  await new Response((await attachment.stream()).pipeThrough(new DecompressionStream("gzip"))).blob()
)};
const _threetest = function test_three_revision(THREE)
{
  if (THREE.REVISION !== "160") throw new Error(`expected three r160, got r${THREE.REVISION}`);
  if (!(new THREE.Scene() instanceof THREE.Scene)) throw new Error("THREE.Scene cannot be constructed");
  return `three r${THREE.REVISION}`;
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  const fileAttachments = new Map(["three-0.160.0.module.min.js.gz"].map((name) => {
    const module_name = "@tomlarkworthy/three-0-160-0";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));

  $def("_threeintro", null, ["md"], _threeintro);
  $def("_threelib", "THREE", ["unzip","FileAttachment"], _threelib);
  $def("_unzip", "unzip", ["Response","DecompressionStream"], _unzip);
  $def("_threetest", "test_three_revision", ["THREE"], _threetest);
  return main;
}
