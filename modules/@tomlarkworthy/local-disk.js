const _ld_doc = function _1(md){return(
md`# local-disk
Mounts one folder from this machine at \`/local-disk\` for the notebook and its agents, through the
File System Access API (\`showDirectoryPicker({mode:'readwrite'})\`, works from a \`file://\` notebook).
Reads are lazy \`File\` objects and writes go back through the folder's own handles, so a scientist's
data folder is read where it is and results land beside it. The handle is remembered in IndexedDB;
after a reload one click re-grants permission. \`mountLocalDisk(handle)\` is the programmatic seam
(tests hand it a synthetic handle; the picker cannot be driven headlessly).`
)};
const _ld_viewof = function _viewofLocalDiskHandle(htl){
  const IDB_NAME = 'lopecode-local-disk', STORE = 'handles', KEY = 'root';
  const openDB = () => new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const idb = async (mode, fn) => {
    let db;
    try { db = await openDB(); } catch (e) { return undefined; }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const r = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(r && r.result);
      tx.onerror = () => reject(tx.error);
    });
  };
  const container = htl.html`<div style="display:flex;gap:6px;align-items:center;font:12px ui-monospace,Menlo,monospace">
    <button class="main" style="padding:4px 10px;cursor:pointer">Mount local folder</button>
    <span class="status" style="color:#8b949e"></span>
    <button class="forget" style="padding:2px 8px;cursor:pointer;display:none">Unmount</button>
  </div>`;
  const btn = container.querySelector('.main'), status = container.querySelector('.status'), forget = container.querySelector('.forget');
  container.value = null;
  const emit = () => container.dispatchEvent(new window.Event('input', { bubbles: true }));
  const setMounted = (handle) => {
    container.value = handle;
    btn.textContent = '● /local-disk ← ' + handle.name;
    btn.onclick = pick;
    forget.style.display = '';
    status.textContent = '';
    emit();
  };
  const setUnmounted = (msg) => {
    container.value = null;
    btn.textContent = 'Mount local folder';
    btn.onclick = pick;
    forget.style.display = 'none';
    status.textContent = msg || '';
    emit();
  };
  async function pick() {
    if (typeof window.showDirectoryPicker !== 'function') { status.textContent = 'File System Access API unavailable in this browser'; return; }
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      await idb('readwrite', s => s.put(handle, KEY)).catch(() => {});
      setMounted(handle);
    } catch (e) {
      if (!(e && e.name === 'AbortError')) status.textContent = String(e && e.message || e);
    }
  }
  forget.onclick = async () => { await idb('readwrite', s => s.delete(KEY)).catch(() => {}); setUnmounted(); };
  // programmatic seam: hand in a handle (real or synthetic) without the picker
  container.mount = (handle) => { if (!handle || handle.kind !== 'directory') throw new Error('mount needs a FileSystemDirectoryHandle'); setMounted(handle); };
  btn.onclick = pick;
  (async () => {
    const saved = await idb('readonly', s => s.get(KEY)).catch(() => undefined);
    if (!saved) return;
    let perm = 'prompt';
    try { perm = await saved.queryPermission({ mode: 'readwrite' }); } catch (e) {}
    if (perm === 'granted') setMounted(saved);
    else {
      btn.textContent = 'Remount ' + saved.name;
      btn.onclick = async () => {
        try { if ((await saved.requestPermission({ mode: 'readwrite' })) === 'granted') setMounted(saved); else await pick(); }
        catch (e) { await pick(); }
      };
    }
  })();
  return container;
};
const _ld_value = function _localDiskHandle(Generators,$0){return(
Generators.input($0)
)};
const _ld_mount = function _mountLocalDisk($0){return(
(handle) => { $0.mount(handle); return handle.name; }
)};
const _ld_api = function _localDisk(localDiskHandle){
  const ROOT = '/local-disk';
  const SKIP = new Set(['.git', 'node_modules', '.venv', '__pycache__', '.DS_Store', 'target', 'dist', '.cache']);
  const handle = localDiskHandle || null;
  const need = () => { if (!handle) throw new Error('no local folder mounted at /local-disk (click "Mount local folder")'); return handle; };
  const parts = (path) => {
    let p = String(path || '');
    if (p === ROOT) p = '';
    else if (p.startsWith(ROOT + '/')) p = p.slice(ROOT.length + 1);
    else if (p.startsWith('/')) throw new Error(path + ' is outside ' + ROOT);
    const out = p.split('/').filter(Boolean);
    if (out.some(s => s === '..')) throw new Error('".." is not allowed in ' + path);
    return out;
  };
  const dir = async (path, { create = false } = {}) => {
    let cur = need();
    for (const seg of parts(path)) cur = await cur.getDirectoryHandle(seg, { create });
    return cur;
  };
  const fileHandle = async (path, { create = false } = {}) => {
    const segs = parts(path);
    if (!segs.length) throw new Error(ROOT + ' is a directory');
    const name = segs.pop();
    let cur = need();
    for (const seg of segs) cur = await cur.getDirectoryHandle(seg, { create });
    return cur.getFileHandle(name, { create });
  };
  const join = (base, name) => (base === ROOT ? ROOT : base.replace(/\/$/, '')) + '/' + name;
  const exists = async (path) => {
    try { await fileHandle(path); return 'file'; } catch (e) {}
    try { await dir(path); return 'directory'; } catch (e) {}
    return null;
  };
  const list = async (path = ROOT) => {
    const d = await dir(path);
    const out = [];
    for await (const [name, h] of d.entries()) out.push({ name, kind: h.kind, path: join(path, name) });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  };
  const walk = async (path = ROOT, { maxDepth = 8, maxEntries = 5000, skip = SKIP } = {}) => {
    const out = [];
    const rec = async (p, d, depth) => {
      if (depth > maxDepth || out.length >= maxEntries) return;
      for await (const [name, h] of d.entries()) {
        if (out.length >= maxEntries) return;
        if (skip.has(name)) continue;
        const full = join(p, name);
        if (h.kind === 'file') out.push(full);
        else await rec(full, h, depth + 1);
      }
    };
    await rec(path, await dir(path), 0);
    return out.sort();
  };
  const read = async (path) => (await fileHandle(path)).getFile();
  const readBytes = async (path) => new Uint8Array(await (await read(path)).arrayBuffer());
  const readText = async (path) => {
    const f = await read(path);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()); }
    catch (e) { throw new Error(path + ' is not UTF-8 text (' + f.size + ' bytes) — attach it with attach_file({path}) or read bytes in a cell with localDisk.readBytes'); }
  };
  const write = async (path, data) => {
    const fh = await fileHandle(path, { create: true });
    const w = await fh.createWritable();
    try { await w.write(data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data) ? data : String(data ?? '')); }
    finally { await w.close(); }
    const f = await fh.getFile();
    return { path, size: f.size };
  };
  const remove = async (path, { recursive = false } = {}) => {
    const segs = parts(path);
    if (!segs.length) throw new Error('refusing to remove ' + ROOT);
    const name = segs.pop();
    const d = await dir(ROOT + (segs.length ? '/' + segs.join('/') : ''));
    await d.removeEntry(name, { recursive });
  };
  return { root: ROOT, mounted: !!handle, name: handle ? handle.name : null, handle, SKIP, parts, dir, fileHandle, exists, list, walk, read, readBytes, readText, write, remove };
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  $def("_ld_doc", null, ["md"], _ld_doc);
  $def("_ld_viewof", "viewof localDiskHandle", ["htl"], _ld_viewof);
  $def("_ld_value", "localDiskHandle", ["Generators","viewof localDiskHandle"], _ld_value);
  $def("_ld_mount", "mountLocalDisk", ["viewof localDiskHandle"], _ld_mount);
  $def("_ld_api", "localDisk", ["localDiskHandle"], _ld_api);
  return main;
}
