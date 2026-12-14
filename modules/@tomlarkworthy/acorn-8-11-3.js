const _1emgxs3 = function _1(md){return(
md`# [Acorn@8.11.3](https://github.com/acornjs/acorn) & acorn-walk@8.2.2

\`\`\`\`js
import { acorn } from "@tomlarkworthy/acorn-8-11-3"
\`\`\``
)};
const _1xdqqxo = function _acorn(acorn_url){return(
import(acorn_url)
)};
const _vctqpi = function _acorn_walk(acorn_walk_url){return(
import(acorn_walk_url)
)};
const _1c0mco9 = async function _acorn_walk_url(unzip,FileAttachment)
{
  const blob = await unzip(FileAttachment("acorn-walk-8.3.2.js.gz"));

  const objectURL = URL.createObjectURL(
    new Blob([blob], { type: "application/javascript" })
  );
  return objectURL;
};
const _jdtsxp = async function _acorn_url(unzip,FileAttachment)
{
  const blob = await unzip(FileAttachment("acorn-8.11.3.js.gz"));

  const objectURL = URL.createObjectURL(
    new Blob([blob], { type: "application/javascript" })
  );
  return objectURL;
};
const _17n6uge = function _unzip(Response,DecompressionStream){return(
async (attachment) =>
  await new Response(
    (await attachment.stream()).pipeThrough(new DecompressionStream("gzip"))
  ).blob()
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  const fileAttachments = new Map(["acorn-8.11.3.js.gz","acorn-walk-8.3.2.js.gz"].map((name) => {
    const module_name = "@tomlarkworthy/acorn-8-11-3";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));

  $def("_1emgxs3", null, ["md"], _1emgxs3);  
  $def("_1xdqqxo", "acorn", ["acorn_url"], _1xdqqxo);  
  $def("_vctqpi", "acorn_walk", ["acorn_walk_url"], _vctqpi);  
  $def("_1c0mco9", "acorn_walk_url", ["unzip","FileAttachment"], _1c0mco9);  
  $def("_jdtsxp", "acorn_url", ["unzip","FileAttachment"], _jdtsxp);  
  $def("_17n6uge", "unzip", ["Response","DecompressionStream"], _17n6uge);
  return main;
}
