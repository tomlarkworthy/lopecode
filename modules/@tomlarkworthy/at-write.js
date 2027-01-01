const _mhr6o6 = function _publishWidget(publisher,currentSession,xrpc,notebook_title,loginWidget){return(
publisher({
    session: currentSession,
    xrpc,
    defaultTitle: notebook_title,
    loginWidget
})
)};
const _11omwb6 = function _2(md){return(
md`---
## About

\`at-write\` publishes Lopecode documents to the atmosphere. You have several options to choose from:

1. From a Lopecode HTML file, which you might have downloaded earlier and modified locally.
2. From this runtime — the one serving what you are reading now.
3. From another at:// address, but we will open it in a new browser tab first so you can customize it before publishing.
4. From this runtime, but with the option of adding a new module.

Lopecode documents are collections of modules. Everything you see — e.g. the DOM renderer, the multi-notebook interface, the editor — is implemented in userspace. So there is no "blank notebook" template inherent to Lopecode; the experience you're seeing is achieved through many modules collaborating on a reactive substrate. Thus it usually makes sense to start from a working runtime first.`
)};
const _1iduepw = function _publisher(lopeTokens,notebook_title,exportToHTML,globalThis,utils,extractFiles,extractCard,resolveImageBytes,publishBundle,ensureScopes,currentSession,xrpc,loginWidget,publishToStdSite,publishStdPub,publishStdDoc,notifyOfUpdate,didHost,headMeta,mediaProxy,publishMedia,getMedia,$0)
{
    return ((cs, xrpcRef, lwRef) => ({
        session = cs,
        xrpc = xrpcRef,
        defaultTitle,
        loginWidget: loginWidgetFn = lwRef,
        permit = null // async (scopes, popup) => ({session, xrpc, end}): a permission for one publish; without it the stored sign-in is upgraded
    } = {}) => {
        const T = lopeTokens;
        const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const css = (...rules) => rules.filter(Boolean).join(';');
        const fmtSize = b => b < 1024 ? `${ b } B` : b < 1024 * 1024 ? `${ (b / 1024).toFixed(1) } KB` : `${ (b / 1024 / 1024).toFixed(2) } MB`;
        const monoLabel = text => `<div style="font-family:${ T.mono };font-size:10px;letter-spacing:0.04em;text-transform:uppercase;color:${ T.inkMute }">${ esc(text) }</div>`;
        const signedIn = !!(session && typeof xrpc === 'function');
        const state = {
            stage: 'pick',
            source: null,
            sourceFileName: null,
            files: null,
            sourceHtml: null,
            card: null,
            knownCids: null,
            title: defaultTitle ?? notebook_title ?? '',
            // poster: { kind:'upload'|'attachment', bytes, mime, name, sourceId?, previewSrc }
            poster: null,
            video: null,
            posterError: null,
            videoError: null,
            posterPick: false,
            publishStatus: '',
            error: null,
            result: null,
            forkUri: '',
            forkError: null,
            liveForkSlug: '',
            liveForkError: null,
            sidecars: { bskyPost: false },
            bskyText: ''
        };
        const root = document.createElement('div');
        root.style.cssText = css(`width:100%;max-width:720px;background:${ T.paper }`, `border:1px solid ${ T.rule };font-family:${ T.sans };color:${ T.ink }`, `display:flex;flex-direction:column;box-sizing:border-box;position:relative`, `box-shadow:0 1px 3px rgba(0,0,0,0.04)`);
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.html,text/html';
        fileInput.style.display = 'none';
        fileInput.addEventListener('change', () => {
            const f = fileInput.files?.[0];
            if (f)
                handleDroppedFile(f);
            fileInput.value = '';
        });
        root.append(fileInput);
        const coverInput = document.createElement('input');
        coverInput.type = 'file';
        coverInput.accept = 'image/*';
        coverInput.style.display = 'none';
        coverInput.addEventListener('change', async () => {
            const f = coverInput.files?.[0];
            coverInput.value = '';
            if (!f)
                return;
            if (f.size > MAX_POSTER_BYTES) {
                state.posterError = `image is ${ fmtSize(f.size) } — poster must be ≤ ${ fmtSize(MAX_POSTER_BYTES) }`;
                renderMeta();
                return;
            }
            try {
                setPoster({
                    kind: 'upload',
                    bytes: new Uint8Array(await f.arrayBuffer()),
                    mime: f.type || 'image/png',
                    name: f.name
                });
            } catch {
                state.posterError = 'could not read that image';
                renderMeta();
            }
        });
        root.append(coverInput);
        const videoInput = document.createElement('input');
        videoInput.type = 'file';
        videoInput.accept = 'video/*';
        videoInput.style.display = 'none';
        videoInput.addEventListener('change', async () => {
            const f = videoInput.files?.[0];
            videoInput.value = '';
            if (!f)
                return;
            if (f.size > MAX_VIDEO_BYTES) {
                state.videoError = `video is ${ fmtSize(f.size) } — must be ≤ ${ fmtSize(MAX_VIDEO_BYTES) }`;
                renderMeta();
                return;
            }
            try {
                const bytes = new Uint8Array(await f.arrayBuffer());
                const mime = f.type || 'video/mp4';
                state.video = {
                    bytes,
                    mime,
                    name: f.name,
                    previewSrc: objectUrl(bytes, mime)
                };
                state.videoError = null;
                renderMeta();
            } catch {
                state.videoError = 'could not read that video';
                renderMeta();
            }
        });
        root.append(videoInput);
        const dropOverlay = document.createElement('div');
        dropOverlay.style.cssText = css(`position:absolute;inset:0;background:${ T.accent }1a`, `border:2px dashed ${ T.accent };display:none`, `align-items:center;justify-content:center;pointer-events:none;z-index:5`, `font-family:${ T.serif };font-size:18px;color:${ T.accent }`);
        dropOverlay.textContent = 'Drop the .html lopebook to publish';
        root.append(dropOverlay);
        let dragDepth = 0;
        root.addEventListener('dragenter', e => {
            if (![...e.dataTransfer?.types || []].includes('Files'))
                return;
            if (!signedIn)
                return;
            e.preventDefault();
            dragDepth++;
            dropOverlay.style.display = 'flex';
        });
        root.addEventListener('dragover', e => {
            if (![...e.dataTransfer?.types || []].includes('Files'))
                return;
            if (!signedIn)
                return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        });
        root.addEventListener('dragleave', () => {
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0)
                dropOverlay.style.display = 'none';
        });
        root.addEventListener('drop', e => {
            if (!signedIn)
                return;
            e.preventDefault();
            dragDepth = 0;
            dropOverlay.style.display = 'none';
            const f = e.dataTransfer?.files?.[0];
            if (f)
                handleDroppedFile(f);
        });
        const header = document.createElement('div');
        header.style.cssText = `padding:22px 26px 14px;border-bottom:1px solid ${ T.rule }`;
        const identity = document.createElement('div');
        identity.style.cssText = css(`padding:10px 26px;background:${ T.paperWarm }`, `border-bottom:1px solid ${ T.rule }`, `display:flex;align-items:center;gap:14px;flex-wrap:wrap`, `font-family:${ T.mono };font-size:11px`);
        const meta = document.createElement('div');
        meta.style.cssText = `display:flex;align-items:center;gap:14px;flex-wrap:wrap;min-width:0;flex:1`;
        if (signedIn) {
            const authBadge = session.authType === 'oauth' ? 'OAuth' : 'app pw';
            meta.innerHTML = `
      <span style="color:${ T.ok }">●</span>
      <span style="color:${ T.ink }">@${ esc(session.handle) }</span>
      <span style="color:${ T.inkFaint }">·</span>
      <span style="color:${ T.inkMute };overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ esc(session.did) }</span>
      <span style="color:${ T.inkFaint }">·</span>
      <span style="color:${ T.inkMute }">${ esc(authBadge) }</span>`;
        } else {
            meta.style.color = T.warn;
            meta.innerHTML = `<span style="color:${ T.warn }">●</span> Sign in to publish`;
        }
        identity.append(meta);
        if (typeof loginWidgetFn === 'function') {
            const lw = loginWidgetFn();
            if (lw && typeof lw.nodeType === 'number') {
                const slot = document.createElement('div');
                slot.style.cssText = `margin-left:auto;flex:0 0 auto`;
                slot.append(lw);
                identity.append(slot);
            }
        }
        const body = document.createElement('div');
        body.style.cssText = `padding:20px 26px;display:flex;flex-direction:column;gap:18px`;
        const sourceSection = document.createElement('div');
        const diffSection = document.createElement('div');
        const metaSection = document.createElement('div');
        const sidecarsSection = document.createElement('div');
        const footer = document.createElement('div');
        footer.style.cssText = css(`padding:12px 26px;border-top:1px solid ${ T.rule }`, `background:${ T.paperDeep };display:flex;align-items:center;gap:14px`);
        const stepLabel = () => state.stage === 'pick' || state.stage === 'computing' ? 'step 1/3' : state.stage === 'done' ? 'step 3/3' : 'step 2/3';
        const renderHeader = () => {
            header.innerHTML = `
      <div style="display:flex;align-items:baseline;justify-content:space-between">
        <h2 style="${ css(`font-family:${ T.serif };font-weight:600;font-size:28px`, `margin:0;letter-spacing:-0.018em`) }">Publish a lopebook</h2>
        <span style="${ css(`font-family:${ T.mono };font-size:10px;letter-spacing:0.04em`, `text-transform:uppercase;color:${ T.inkFaint }`) }">${ esc(stepLabel()) }</span>
      </div>
      <p style="${ css(`font-family:${ T.serif };font-size:14px;color:${ T.inkSoft }`, `margin:4px 0 0;line-height:1.45`) }">Writes a <span style="font-family:${ T.mono };color:${ T.accent }">com.lopecode.bundle</span> and a <span style="font-family:${ T.mono };color:${ T.accent }">site.standard.document</span> to your PDS.</p>`;
        };
        const renderSourceSection = () => {
            const card = (icon, title, sub, source, enabled, requiresAuth = true) => {
                const active = state.source === source;
                const authOk = !requiresAuth || signedIn;
                const dim = !enabled || !authOk;
                const subText = active && state.sourceFileName && source === 'drop-file' ? state.sourceFileName : sub;
                return `<div data-source="${ esc(source) }" style="${ css(`padding:12px 14px;border:${ active ? 1.5 : 1 }px solid ${ active ? T.accent : T.rule }`, `background:${ active ? T.paper : T.paperWarm }`, `cursor:${ enabled && authOk ? 'pointer' : 'not-allowed' }`, `display:flex;gap:12px;align-items:flex-start;position:relative`, dim ? 'opacity:0.5' : '') }"><span style="font-family:${ T.mono };font-size:22px;color:${ active ? T.accent : T.inkMute };line-height:1;margin-top:1px">${ icon }</span><div style="min-width:0"><div style="font-family:${ T.serif };font-weight:600;font-size:15px;color:${ T.ink };line-height:1.2">${ esc(title) }</div><div style="font-family:${ T.sans };font-size:11px;color:${ T.inkMute };margin-top:3px;line-height:1.4">${ esc(subText) }</div></div>${ active ? `<span style="position:absolute;top:6px;right:8px;font-family:${ T.mono };font-size:9px;color:${ T.accent }">● selected</span>` : '' }${ !enabled && authOk ? `<span style="position:absolute;top:6px;right:8px;font-family:${ T.mono };font-size:9px;color:${ T.inkFaint }">soon</span>` : '' }</div>`;
            };
            const forkPanel = state.source === 'fork' ? `<div style="margin-top:10px;padding:12px 14px;border:1px solid ${ T.rule };background:${ T.paperWarm };display:flex;flex-direction:column;gap:8px"><div style="font-family:${ T.mono };font-size:10px;color:${ T.inkMute };letter-spacing:0.04em;text-transform:uppercase">paste at:// URI or lopecode.com URL</div><div style="display:flex;gap:8px"><input data-fork-input value="${ esc(state.forkUri) }" placeholder="at://did:plc:…/com.lopecode.bundle/{rkey}  —  or  https://did-….lopecode.com/r/{rkey}" style="flex:1;padding:7px 10px;background:${ T.paper };border:1px solid ${ T.rule };font-family:${ T.mono };font-size:12px;color:${ T.ink };box-sizing:border-box" /><button data-fork-open style="font-family:${ T.sans };font-size:12px;font-weight:600;padding:7px 14px;background:${ T.accent };color:#fff;border:none;cursor:pointer">Open in new tab ↗</button></div><div style="font-family:${ T.sans };font-size:11px;color:${ state.forkError ? T.accent : T.inkMute };line-height:1.4">${ state.forkError ? esc(state.forkError) : 'Opens the bundle in a new tab where you can edit and re-publish under your own DID.' }</div></div>` : '';
            const liveForkPanel = state.source === 'live-fork' ? `<div style="margin-top:10px;padding:12px 14px;border:1px solid ${ T.rule };background:${ T.paperWarm };display:flex;flex-direction:column;gap:10px"><div style="font-family:${ T.mono };font-size:10px;color:${ T.inkMute };letter-spacing:0.04em;text-transform:uppercase">name your new module</div><div style="font-family:${ T.sans };font-size:12px;color:${ T.inkMute };line-height:1.45">Forks this runtime and adds a fresh blank module under the id you choose below. You'll edit its cells in a new tab, then publish from there.</div><div style="display:grid;grid-template-columns:120px 1fr;gap:8px;align-items:center"><label style="font-family:${ T.mono };font-size:11px;color:${ T.inkMute }">new module id</label><input data-live-fork-slug value="${ esc(state.liveForkSlug) }" placeholder="@${ esc(session?.handle?.split('.')[0] || 'you') }/my-thing" style="padding:7px 10px;background:${ T.paper };border:1px solid ${ T.rule };font-family:${ T.mono };font-size:12px;color:${ T.ink };box-sizing:border-box" /></div><div style="display:flex;align-items:center;gap:10px"><button data-live-fork-go style="font-family:${ T.sans };font-size:12px;font-weight:600;padding:7px 14px;background:${ T.accent };color:#fff;border:none;cursor:pointer">Open in new tab \u2197</button>${ state.liveForkError ? `<div style="font-family:${ T.sans };font-size:11px;color:${ T.accent };line-height:1.4">${ esc(state.liveForkError) }</div>` : '' }</div></div>` : '';
            sourceSection.innerHTML = `${ monoLabel('source \xB7 pick one') }<div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:10px">${ card('\u2913', 'Drop a .html file', 'A Lopecode document from disk', 'drop-file', true) }${ card('\u2336', 'From your live editor', 'A snapshot of the current runtime', 'live-editor', true) }${ card('\u2197', 'Fork an at:// URI', 'Fork an ATProto hosted document', 'fork', true, false) }${ card('\u2387', 'Live Fork', 'Add new module to edit before publishing', 'live-fork', true, false) }</div>${ forkPanel }${ liveForkPanel }`;
            if (signedIn) {
                sourceSection.querySelectorAll('[data-source="live-editor"]').forEach(el => {
                    el.addEventListener('click', () => onPickSource('live-editor'));
                });
                sourceSection.querySelectorAll('[data-source="drop-file"]').forEach(el => {
                    el.addEventListener('click', () => fileInput.click());
                });
            }
            sourceSection.querySelectorAll('[data-source="fork"]').forEach(el => {
                el.addEventListener('click', () => {
                    state.source = state.source === 'fork' ? null : 'fork';
                    state.forkError = null;
                    renderSourceSection();
                    const inp = sourceSection.querySelector('[data-fork-input]');
                    if (inp)
                        inp.focus();
                });
            });
            const forkInput = sourceSection.querySelector('[data-fork-input]');
            if (forkInput) {
                forkInput.addEventListener('input', e => {
                    state.forkUri = e.target.value;
                });
                forkInput.addEventListener('keydown', e => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        onForkOpen();
                    }
                });
            }
            const forkBtn = sourceSection.querySelector('[data-fork-open]');
            if (forkBtn)
                forkBtn.addEventListener('click', onForkOpen);
            sourceSection.querySelectorAll('[data-source="live-fork"]').forEach(el => {
                el.addEventListener('click', () => {
                    state.source = state.source === 'live-fork' ? null : 'live-fork';
                    state.liveForkError = null;
                    renderSourceSection();
                    const inp = sourceSection.querySelector('[data-live-fork-slug]');
                    if (inp)
                        inp.focus();
                });
            });
            const liveForkSlugInput = sourceSection.querySelector('[data-live-fork-slug]');
            if (liveForkSlugInput) {
                liveForkSlugInput.addEventListener('input', e => {
                    state.liveForkSlug = e.target.value;
                });
                liveForkSlugInput.addEventListener('keydown', e => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        onOpenLiveFork();
                    }
                });
            }
            const liveForkGo = sourceSection.querySelector('[data-live-fork-go]');
            if (liveForkGo)
                liveForkGo.addEventListener('click', onOpenLiveFork);
        };
        const onForkOpen = () => {
            const input = String(state.forkUri || '').trim();
            let webUrl;
            const atMatch = input.match(/^at:\/\/(did:[a-z]+:[^/]+)\/com\.lopecode\.bundle\/([^/?#]+)$/);
            if (atMatch) {
                const [, did, rkey] = atMatch;
                webUrl = `https://${ didHost(did) }/r/${ rkey }`;
            } else if (/^https?:\/\/[^/]*lopecode\.com\/r\//.test(input)) {
                webUrl = input;
            } else {
                state.forkError = 'expected at://did:.../com.lopecode.bundle/{rkey} or https://did-\u2026.lopecode.com/r/{rkey}';
                renderSourceSection();
                return;
            }
            window.open(webUrl, '_blank', 'noopener');
        };
        const blankModuleSource = title => {
            const pid = '_lf_' + Math.random().toString(36).slice(2, 8);
            const safe = String(title).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
            return `\nconst ${ pid } = function _intro(md){return (md\`# ${ safe }\n\nA blank lopebook. Use the editor to write cells.\`);};\n\nexport default function define(runtime, observer) {\n  const main = runtime.module();\n  main.variable(observer()).define(null, ["md"], ${ pid });\n  return main;\n}\n`;
        };
        const forgeLiveForkHtml = (html, slug, title) => {
            const doc = new DOMParser().parseFromString(html, 'text/html');
            let titleEl = doc.querySelector('title');
            if (!titleEl) {
                titleEl = doc.createElement('title');
                doc.head.appendChild(titleEl);
            }
            titleEl.textContent = title;
            const bootconfEl = [...doc.querySelectorAll('script[id="bootconf.json"]')].find(s => (s.textContent || '').length < 4000);
            if (!bootconfEl)
                throw new Error('bootconf.json script not found in exported HTML');
            const conf = JSON.parse(bootconfEl.textContent.trim());
            if (!Array.isArray(conf.mains))
                conf.mains = [];
            const liveForkMains = [
                slug,
                '@tomlarkworthy/at-write',
                '@tomlarkworthy/exporter-3',
                '@tomlarkworthy/module-selection'
            ];
            for (const m of liveForkMains) {
                if (!conf.mains.includes(m))
                    conf.mains = [
                        ...conf.mains,
                        m
                    ];
            }
            conf.hash = `#view=S100(${ liveForkMains.join(',') })&open=${ slug }`;
            bootconfEl.textContent = '\n' + JSON.stringify(conf, null, 2) + '\n';
            const existing = [...doc.querySelectorAll('script[type="text/plain"][id]')].find(s => s.id === slug);
            if (!existing) {
                const script = doc.createElement('script');
                script.setAttribute('id', slug);
                script.setAttribute('type', 'text/plain');
                script.setAttribute('data-mime', 'application/javascript');
                script.textContent = blankModuleSource(title);
                doc.body.appendChild(script);
            } else {
                existing.textContent = blankModuleSource(title);
            }
            return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
        };
        const onOpenLiveFork = async () => {
            if (state.stage === 'computing' || state.stage === 'publishing')
                return;
            const slug = String(state.liveForkSlug || '').trim();
            if (!/^@[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/.test(slug)) {
                state.liveForkError = 'module id must look like @handle/slug \u2014 lowercase, hyphens';
                renderSourceSection();
                return;
            }
            const title = slug.split('/')[1].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            state.liveForkError = null;
            renderSourceSection();
            try {
                const {source: html} = await exportToHTML({ mains: globalThis.__ojs_runtime?.mains });
                const forged = forgeLiveForkHtml(html, slug, title);
                const blob = new Blob([forged], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const hash = `#view=S100(${ slug },@tomlarkworthy/at-write,@tomlarkworthy/exporter-3,@tomlarkworthy/module-selection)&open=${ slug }`;
                window.open(url + hash, '_blank', 'noopener');
            } catch (err) {
                state.liveForkError = err.message;
                renderSourceSection();
            }
        };
        const renderDiff = () => {
            if (!state.files) {
                diffSection.innerHTML = '';
                return;
            }
            const known = state.knownCids;
            const totalSize = state.files.reduce((a, f) => a + f.size, 0);
            const newFiles = state.files.filter(f => !known.has(f.cid));
            const cachedFiles = state.files.filter(f => known.has(f.cid));
            const newSize = newFiles.reduce((a, f) => a + f.size, 0);
            const all = [
                ...newFiles,
                ...cachedFiles
            ];
            const rows = all.map((f, i) => {
                const isNew = !known.has(f.cid);
                const color = isNew ? T.accent : T.ok;
                const tag = isNew ? 'NEW' : 'CACHED';
                return `<div style="display:grid;grid-template-columns:70px 1fr 60px;padding:4px 12px;gap:10px;${ i < all.length - 1 ? `border-bottom:1px dashed ${ T.ruleSoft }` : '' }"><span style="color:${ color };font-size:9px;letter-spacing:0.05em">${ tag }</span><span style="color:${ T.inkSoft };overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ esc(f.id) }</span><span style="color:${ T.inkMute };text-align:right">${ esc(fmtSize(f.size)) }</span></div>`;
            }).join('');
            diffSection.innerHTML = `${ monoLabel('file table \xB7 diffed against your repo') }<div style="margin-top:8px;border:1px solid ${ T.rule };background:${ T.paperWarm };font-family:${ T.mono };font-size:11px"><div style="padding:8px 12px;border-bottom:1px solid ${ T.rule };display:flex;align-items:baseline;gap:14px;color:${ T.inkMute };flex-wrap:wrap"><span><span style="color:${ T.ink };font-size:14px">${ state.files.length }</span> files total</span><span><span style="color:${ T.ok };font-size:14px">${ cachedFiles.length }</span> already pinned</span><span><span style="color:${ T.accent };font-size:14px">${ newFiles.length }</span> new uploads</span><span style="margin-left:auto;color:${ T.inkSoft }">${ fmtSize(totalSize) } → ${ fmtSize(newSize) } to upload</span></div><div style="max-height:180px;overflow:auto">${ rows }</div></div>`;
        };
        const renderMeta = () => {
            if (state.stage === 'pick' || state.stage === 'computing') {
                metaSection.innerHTML = '';
                return;
            }
            let rkeyPreview;
            try {
                rkeyPreview = state.title ? utils.slugifyTitle(state.title) : '(generated on publish)';
            } catch {
                rkeyPreview = '(invalid title)';
            }
            const card = state.card || {};
            // Poster preview: the freshly picked bytes if any, else whatever
            // og:image the source head already carries.
            const posterSrc = state.poster?.previewSrc || card.coverSrc || null;
            const posterNote = state.posterError ? esc(state.posterError) : state.poster ? `${ esc(state.poster.name || state.poster.sourceId || 'poster') } · ${ esc(fmtSize(state.poster.bytes.length)) } · written to og:image as ${ esc(mediaProxy.origin) }/{did}/{poster CID}` : card.coverSrc ? `from the source head · ${ mediaProxy.parse(card.coverSrc) ? 'already a media record — blobs reused, no upload' : 'legacy URL — re-uploaded into a media record on publish' }` : `required for a link preview · ≤ ${ fmtSize(MAX_POSTER_BYTES) }`;
            const attachments = imageAttachments();
            const pickPanel = state.posterPick ? `<div style="margin-top:6px;border:1px solid ${ T.rule };background:${ T.paperWarm };max-height:170px;overflow:auto">${ attachments.length ? attachments.map(f => `<div data-attach="${ esc(f.id) }" style="display:flex;align-items:center;gap:10px;padding:6px 10px;cursor:pointer;border-bottom:1px dashed ${ T.ruleSoft }"><img src="${ esc(previewFor(f)) }" style="width:32px;height:32px;object-fit:cover;border:1px solid ${ T.rule };flex:0 0 auto" /><span style="font-family:${ T.mono };font-size:11px;color:${ T.inkSoft };overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${ esc(f.id) }</span><span style="font-family:${ T.mono };font-size:10px;color:${ T.inkMute }">${ esc(fmtSize(f.size)) }</span></div>`).join('') : `<div style="padding:8px 10px;font-family:${ T.sans };font-size:11px;color:${ T.inkMute }">no image/* blocks in this notebook</div>` }</div>` : '';
            const videoNote = state.videoError ? esc(state.videoError) : state.video ? `${ esc(state.video.name) } · ${ esc(fmtSize(state.video.bytes.length)) } · og:video` : card.videoSrc ? `${ esc(card.videoSrc) }` : `optional · ≤ ${ fmtSize(MAX_VIDEO_BYTES) } · adds og:video to the head`;
            metaSection.innerHTML = `${ monoLabel('head metadata \xB7 the file is the authority') }<div style="margin-top:8px;display:flex;flex-direction:column;gap:10px"><div style="display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:baseline">${ monoLabel('title') }<input data-field="title" value="${ esc(state.title) }" style="padding:6px 10px;background:${ T.paper };border:1px solid ${ T.rule };font-family:${ T.sans };font-size:13px;color:${ T.ink };box-sizing:border-box;width:100%" /></div><div style="display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:baseline">${ monoLabel('rkey') }<div data-field="rkey" style="padding:6px 10px;background:${ T.paperWarm };border:1px solid ${ T.rule };font-family:${ T.mono };font-size:11px;color:${ T.inkMute }">${ esc(rkeyPreview) }</div></div><div style="display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:start">${ monoLabel('description') }<textarea data-field="description" rows="3" placeholder="Card summary for link previews (og:description)" style="padding:6px 10px;background:${ T.paper };border:1px solid ${ T.rule };font-family:${ T.sans };font-size:13px;color:${ T.ink };box-sizing:border-box;width:100%;resize:vertical;line-height:1.4">${ esc(card.description || '') }</textarea></div><div style="display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:start">${ monoLabel('poster') }<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${ posterSrc ? `<img src="${ esc(posterSrc) }" style="width:56px;height:56px;object-fit:cover;border:1px solid ${ T.rule };background:${ T.paperWarm };flex:0 0 auto" />` : '' }<button data-btn="poster-upload" style="font-family:${ T.sans };font-size:12px;padding:6px 12px;background:${ T.paperWarm };border:1px solid ${ T.rule };color:${ T.inkSoft };cursor:pointer">Upload a file…</button><button data-btn="poster-pick" style="font-family:${ T.sans };font-size:12px;padding:6px 12px;background:${ state.posterPick ? T.paper : T.paperWarm };border:1px solid ${ state.posterPick ? T.accent : T.rule };color:${ T.inkSoft };cursor:pointer">From this notebook…</button>${ state.poster ? `<button data-btn="poster-clear" style="font-family:${ T.sans };font-size:12px;padding:6px 10px;background:transparent;border:1px solid ${ T.rule };color:${ T.inkMute };cursor:pointer">Remove</button>` : '' }</div>${ pickPanel }<div data-field="poster-note" style="font-family:${ T.mono };font-size:10px;color:${ state.posterError ? T.accent : T.inkMute };line-height:1.4">${ posterNote }</div></div></div><div style="display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:start">${ monoLabel('video') }<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${ state.video ? `<video src="${ esc(state.video.previewSrc) }" muted playsinline style="width:96px;height:56px;object-fit:cover;border:1px solid ${ T.rule };background:${ T.paperWarm };flex:0 0 auto"></video>` : '' }<button data-btn="video-pick" style="font-family:${ T.sans };font-size:12px;padding:6px 12px;background:${ T.paperWarm };border:1px solid ${ T.rule };color:${ T.inkSoft };cursor:pointer">${ state.video ? 'Replace video…' : 'Attach a video…' }</button>${ state.video ? `<button data-btn="video-clear" style="font-family:${ T.sans };font-size:12px;padding:6px 10px;background:transparent;border:1px solid ${ T.rule };color:${ T.inkMute };cursor:pointer">Remove</button>` : '' }</div><div data-field="video-note" style="font-family:${ T.mono };font-size:10px;color:${ state.videoError ? T.accent : T.inkMute };line-height:1.4;overflow-wrap:anywhere">${ videoNote }</div></div></div></div>`;
            const titleInput = metaSection.querySelector('[data-field="title"]');
            titleInput.addEventListener('input', e => {
                state.title = e.target.value;
                const rkeyEl = metaSection.querySelector('[data-field="rkey"]');
                try {
                    rkeyEl.textContent = state.title ? utils.slugifyTitle(state.title) : '(generated on publish)';
                } catch {
                    rkeyEl.textContent = '(invalid title)';
                }
            });
            const descInput = metaSection.querySelector('[data-field="description"]');
            descInput.addEventListener('input', e => {
                (state.card ||= { description: null, coverSrc: null });
                const v = e.target.value.slice(0, 2000);
                state.card.description = v.trim() ? v : null;
            });
            metaSection.querySelector('[data-btn="poster-upload"]')?.addEventListener('click', () => coverInput.click());
            metaSection.querySelector('[data-btn="poster-pick"]')?.addEventListener('click', () => {
                state.posterPick = !state.posterPick;
                renderMeta();
            });
            metaSection.querySelector('[data-btn="poster-clear"]')?.addEventListener('click', () => {
                setPoster(null);
            });
            metaSection.querySelectorAll('[data-attach]').forEach(el => {
                el.addEventListener('click', () => {
                    const f = imageAttachments().find(x => x.id === el.getAttribute('data-attach'));
                    if (!f)
                        return;
                    if (f.size > MAX_POSTER_BYTES) {
                        state.posterError = `${ f.id } is ${ fmtSize(f.size) } — poster must be ≤ ${ fmtSize(MAX_POSTER_BYTES) }`;
                        renderMeta();
                        return;
                    }
                    state.posterPick = false;
                    setPoster({
                        kind: 'attachment',
                        bytes: f.bytes,
                        mime: f.mime,
                        name: f.id,
                        sourceId: f.id,
                        previewSrc: previewFor(f)
                    });
                });
            });
            metaSection.querySelector('[data-btn="video-pick"]')?.addEventListener('click', () => videoInput.click());
            metaSection.querySelector('[data-btn="video-clear"]')?.addEventListener('click', () => {
                state.video = null;
                state.videoError = null;
                renderMeta();
            });
        };
        // The bundle + site.standard.document/publication are always written (the
        // publish). The Bluesky post is opt-in — the only record that broadcasts.
        const renderSidecars = () => {
            if (state.stage === 'pick' || state.stage === 'computing') {
                sidecarsSection.innerHTML = '';
                return;
            }
            const checked = state.sidecars.bskyPost;
            const textareaHtml = checked ? `<textarea data-bsky-text style="margin-top:8px;width:100%;padding:6px 8px;border:1px solid ${ T.rule };background:${ T.paper };font-family:${ T.sans };font-size:12px;min-height:56px;resize:vertical;box-sizing:border-box" placeholder="Bluesky post text…">${ esc(state.bskyText || `${ state.title } published as a com.lopecode.bundle`) }</textarea>` : '';
            sidecarsSection.innerHTML = `${ monoLabel('share \xB7 optional') }<div style="margin-top:8px"><div data-toggle="bskyPost" style="${ css(`display:flex;gap:10px;align-items:flex-start`, `padding:8px 10px;border:1px solid ${ T.rule }`, `background:${ checked ? T.paper : T.paperWarm };cursor:pointer`) }"><span style="${ css(`width:16px;height:16px;margin-top:2px;flex:0 0 auto`, `border:1.5px solid ${ checked ? T.accent : T.inkFaint }`, `background:${ checked ? T.accent : 'transparent' }`, `display:flex;align-items:center;justify-content:center`, `color:#fff;font-size:11px;font-family:${ T.mono }`) }">${ checked ? '✓' : '' }</span><div style="min-width:0;flex:1"><div style="font-weight:600;color:${ T.ink };font-family:${ T.sans };font-size:13px">Share to Bluesky</div><div style="font-size:11px;color:${ T.inkMute };margin-top:2px;line-height:1.4;font-family:${ T.sans }">app.bsky.feed.post \xB7 link card to did-…lopecode.com/r/{rkey} \xB7 embed.associatedRefs strong-ref the standard.site document + publication</div>${ textareaHtml }</div></div></div>`;
            sidecarsSection.querySelector('[data-toggle="bskyPost"]')?.addEventListener('click', e => {
                if (e.target.tagName === 'TEXTAREA')
                    return;
                state.sidecars.bskyPost = !state.sidecars.bskyPost;
                renderSidecars();
            });
            sidecarsSection.querySelector('[data-bsky-text]')?.addEventListener('input', e => {
                state.bskyText = e.target.value;
            });
        };
        const renderFooter = () => {
            let summaryText;
            if (!signedIn)
                summaryText = 'sign in to continue';
            else if (state.stage === 'pick')
                summaryText = 'pick a source to continue';
            else if (state.stage === 'computing')
                summaryText = 'computing diff\u2026';
            else if (state.stage === 'publishing')
                summaryText = state.publishStatus || 'publishing\u2026';
            else if (state.stage === 'error')
                summaryText = `error: ${ state.error }`;
            else if (state.stage === 'done')
                summaryText = 'published';
            else {
                const known = state.knownCids;
                const newFiles = state.files.filter(f => !known.has(f.cid));
                const newSize = newFiles.reduce((a, f) => a + f.size, 0);
                summaryText = `${ state.error ? `not published: ${ state.error } · ` : '' }${ newFiles.length } blob${ newFiles.length === 1 ? '' : 's' } · ${ fmtSize(newSize) } to upload`;
            }
            const canPublish = signedIn && state.stage === 'diff';
            const isBusy = state.stage === 'publishing';
            footer.innerHTML = `<span style="font-family:${ T.mono };font-size:10px;color:${ state.stage === 'error' ? T.accent : T.inkMute }">${ esc(summaryText) }</span><span style="margin-left:auto"></span><button data-btn="publish" ${ canPublish ? '' : 'disabled' } style="${ css(`font-family:${ T.sans };font-size:13px;font-weight:600`, `padding:7px 16px`, `background:${ canPublish ? T.accent : T.paperWarm }`, `color:${ canPublish ? '#fff' : T.inkFaint }`, `border:${ canPublish ? 'none' : `1px solid ${ T.rule }` }`, `cursor:${ canPublish ? 'pointer' : 'not-allowed' }`) }">${ state.stage === 'pick' || state.stage === 'computing' ? 'Publish \u2192' : isBusy ? 'Publishing\u2026' : state.stage === 'done' ? 'Done' : 'Upload + createRecord \u2192' }</button>`;
            const btn = footer.querySelector('[data-btn="publish"]');
            if (btn && canPublish)
                btn.addEventListener('click', onPublish);
            if (state.stop) {
                const cancel = document.createElement('button');
                cancel.dataset.btn = 'cancel';
                cancel.textContent = 'cancel';
                cancel.style.cssText = css(`order:1;font-family:${ T.sans };font-size:12px;padding:5px 10px`, `background:transparent;border:1px solid ${ T.rule };color:${ T.inkSoft };cursor:pointer`);
                cancel.addEventListener('click', state.stop);
                footer.insertBefore(cancel, btn);
            }
        };
        const renderDone = () => {
            body.innerHTML = '';
            const r = state.result;
            const card = document.createElement('div');
            card.style.cssText = css(`padding:14px 18px;border:1px solid ${ T.rule }`, `background:${ T.paperWarm };font-family:${ T.sans };font-size:13px;color:${ T.ink }`, `display:flex;flex-direction:column;gap:10px`);
            card.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px">
        <span style="color:${ T.ok };font-family:${ T.mono }">●</span>
        <strong style="font-family:${ T.serif };font-size:18px">Published</strong>
        <span style="color:${ T.inkMute };font-family:${ T.mono };font-size:11px">${ r.uploaded } uploaded · ${ r.skipped } cached</span>
      </div>
      <a href="${ esc(r.webUri) }" target="_blank" style="color:${ T.link };word-break:break-all;font-family:${ T.mono };font-size:12px">${ esc(r.webUri) }</a>
      <code style="background:${ T.paper };padding:6px 8px;font-family:${ T.mono };font-size:11px;color:${ T.inkSoft };user-select:all;border:1px solid ${ T.rule };word-break:break-all">${ esc(r.bundleUri) }</code>
      ${ r.posterUrl ? `<div style="font-family:${ T.mono };font-size:11px;color:${ T.inkMute };overflow-wrap:anywhere">og:image · <a href="${ esc(r.posterUrl) }" target="_blank" style="color:${ T.link }">${ esc(r.posterUrl) }</a>${ r.videoUrl ? `<br>og:video · <a href="${ esc(r.videoUrl) }" target="_blank" style="color:${ T.link }">${ esc(r.videoUrl) }</a>` : '' }</div>` : '' }
      ${ r.bskyUrl ? `<div style="font-family:${ T.mono };font-size:11px;color:${ T.ok }">✓ shared to bluesky · <a href="${ esc(r.bskyUrl) }" target="_blank" style="color:${ T.link }">${ esc(r.bskyUrl) }</a></div>` : '' }
      ${ (r.sidecarWarning || r.posterSkipped) ? `<div style="font-family:${ T.mono };font-size:11px;color:${ T.warn };line-height:1.4">⚠ ${ esc([r.posterSkipped ? 'poster/card image' : null, 'standard.site / bluesky'].filter(Boolean).join(' + ')) } skipped — bundle published.${ r.sidecarWarning ? ` ${ esc(r.sidecarWarning) }` : '' }${ r.posterError && r.posterError !== r.sidecarWarning ? ` · poster: ${ esc(r.posterError) }` : '' }</div>` : '' }
      <button data-btn="another" style="${ css(`align-self:flex-start;font-family:${ T.sans };font-size:12px;padding:5px 10px`, `background:transparent;border:1px solid ${ T.rule };color:${ T.inkSoft };cursor:pointer`) }">Publish another</button>`;
            body.append(card);
            body.querySelector('[data-btn="another"]').addEventListener('click', () => {
                state.stage = 'pick';
                state.source = null;
                state.sourceFileName = null;
                state.files = null;
                state.sourceHtml = null;
                state.knownCids = null;
                state.poster = null;
                state.video = null;
                state.posterError = null;
                state.videoError = null;
                state.posterPick = false;
                state.error = null;
                state.result = null;
                renderAll();
            });
        };
        const renderAll = () => {
            renderHeader();
            if (state.stage === 'done') {
                renderDone();
            } else {
                body.innerHTML = '';
                body.append(sourceSection, diffSection, metaSection, sidecarsSection);
                renderSourceSection();
                renderDiff();
                renderMeta();
                renderSidecars();
            }
            renderFooter();
        };
        // com.lopecode.media blob caps.
        const MAX_POSTER_BYTES = 1000000;
        const MAX_VIDEO_BYTES = 5000000;
        const objectUrl = (bytes, mime) => URL.createObjectURL(new Blob([bytes], { type: mime }));
        const previewUrls = new Map();
        const previewFor = f => {
            if (!previewUrls.has(f.cid))
                previewUrls.set(f.cid, objectUrl(f.bytes, f.mime));
            return previewUrls.get(f.cid);
        };
        const imageAttachments = () => (state.files || []).filter(f => /^image\//.test(f.mime || ''));
        const setPoster = p => {
            if (state.poster?.kind === 'upload' && state.poster.previewSrc)
                URL.revokeObjectURL(state.poster.previewSrc);
            state.poster = p ? {
                ...p,
                previewSrc: p.previewSrc || objectUrl(p.bytes, p.mime)
            } : null;
            state.posterError = null;
            renderMeta();
        };
        const computeDiff = async html => {
            const files = await extractFiles(html);
            if (files.length === 0)
                throw new Error('no <script id data-mime> blocks found');
            state.files = files;
            state.sourceHtml = html;
            state.card = extractCard(html);
            state.knownCids = utils.knownCids(session.did);
            state.stage = 'diff';
            renderAll();
        };
        const onPickSource = async source => {
            if (!signedIn)
                return;
            if (state.stage !== 'pick' && state.stage !== 'error' && state.stage !== 'diff')
                return;
            state.source = source;
            state.stage = 'computing';
            state.error = null;
            renderAll();
            try {
                const {source: html} = await exportToHTML({ mains: globalThis.__ojs_runtime?.mains });
                await computeDiff(html);
            } catch (err) {
                state.error = err.message;
                state.stage = 'error';
                renderAll();
            }
        };
        const handleDroppedFile = async file => {
            if (!signedIn)
                return;
            if (state.stage === 'computing' || state.stage === 'publishing')
                return;
            if (!/\.html?$/i.test(file.name) && file.type && !file.type.includes('html')) {
                state.error = `expected an .html file (got ${ file.type || 'unknown type' })`;
                state.stage = 'error';
                renderAll();
                return;
            }
            state.source = 'drop-file';
            state.sourceFileName = file.name;
            state.stage = 'computing';
            state.error = null;
            renderAll();
            try {
                const html = await file.text();
                const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
                if (titleMatch && titleMatch[1].trim())
                    state.title = titleMatch[1].trim();
                await computeDiff(html);
            } catch (err) {
                state.error = err.message;
                state.stage = 'error';
                renderAll();
            }
        };
        const stored = { xrpc, ensureScopes };
        const onPublish = async () => {
            if (!signedIn || state.stage !== 'diff')
                return;
            // Scopes needed this publish: the bundle (+version DAG) and the
            // always-written standard.site records; plus the Bluesky post when
            // Share is toggled. Pre-open a popup synchronously if OAuth is
            // missing any \u2014 user-gesture context is lost once async work runs.
            let {xrpc, ensureScopes} = stored, once = null;
            const refused = why => {
                state.error = why;
                state.stage = 'diff';
                renderFooter();
            };
            const needScopes = [
                'repo:com.lopecode.bundle',
                'blob:*/*',
                'repo:com.lopecode.bundle.version',
                'repo:com.lopecode.media',
                'repo:site.standard.publication',
                'repo:site.standard.document'
            ];
            if (state.sidecars.bskyPost)
                needScopes.push('repo:app.bsky.feed.post');
            let pendingScopePopup = null;
            if (session?.authType === 'oauth') {
                const have = new Set(session.scopes || []);
                if (needScopes.some(sc => !have.has(sc))) {
                    try {
                        pendingScopePopup = window.open('', '_blank', 'width=480,height=640');
                    } catch {
                    }
                }
            }
            state.stage = 'publishing';
            state.error = null;
            state.publishStatus = 'starting\u2026';
            renderFooter();
            try {
                const title = (state.title || '').trim() || document.title || 'untitled';
                const rkey = utils.slugifyTitle(title);
                const known = state.knownCids;
                const baseUrl = `https://${ didHost(session.did) }`;
                const webUri = `${ baseUrl }/r/${ rkey }`;
                state.publishStatus = 'checking existing record\u2026';
                renderFooter();
                // Fetch the prior live bundle (if any). Capture the CID (for CAS
                // via swapRecord), the full value (to snapshot into the version
                // DAG before overwriting), and its bskyPostUri (to overwrite the
                // same companion post on re-Share rather than minting duplicates).
                let priorBundle = null;
                const gr = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=com.lopecode.bundle&rkey=${ encodeURIComponent(rkey) }`, { method: 'GET' });
                if (gr.ok) {
                    const got = await gr.json();
                    priorBundle = {
                        cid: got.cid,
                        value: got.value
                    };
                }
                // Upgrade scopes once, up front, with the pre-opened popup. The
                // per-write helpers (publishToStdSite, publishBundleVersion) also
                // call ensureScopes, but those are no-ops now that the scopes are
                // present. `s` is the fresh session used for every write below.
                //
                // Best-effort: a failed upgrade (e.g. the Bluesky-post scope
                // re-auth is declined or the OAuth popup breaks) must NOT abort
                // the publish when the bundle scope is held already: the bundle
                // still lands and the rest degrades to a sidecar warning.
                state.publishStatus = 'authorizing\u2026';
                renderFooter();
                let s = session;
                let scopeError = null;
                const hasAllScopes = sess => !!sess && needScopes.every(sc => (sess.scopes || []).includes(sc));
                if (session?.authType === 'oauth') {
                    try {
                        if (permit && !hasAllScopes(session)) {
                            const asked = permit(needScopes, pendingScopePopup);
                            let gone = false;
                            const stopped = new Promise((_, no) => { state.stop = () => { gone = true; no(new Error('cancelled')); }; });
                            asked.then(late => gone && late.end(), () => {}); // the window can answer after a cancel
                            renderFooter();
                            once = await Promise.race([asked, stopped]).finally(() => { state.stop = null; });
                            s = once.session;
                            xrpc = once.xrpc;
                            ensureScopes = async () => s;
                        } else
                            s = await ensureScopes(needScopes, pendingScopePopup ? { popup: pendingScopePopup } : undefined) || session;
                    } catch (e) {
                        scopeError = e.message || String(e);
                        if (permit)
                            return refused(scopeError);
                    }
                    // Popup-race recovery: the OAuth grant can persist a beat AFTER
                    // ensureScopes rejects (COOP severs popup.closed), landing on the
                    // live `mutable currentSession` ($0). Poll it before giving up \u2014
                    // turns the old two-publish scope dance into one.
                    if (scopeError && !hasAllScopes(s)) {
                        state.publishStatus = 'waiting for authorization\u2026';
                        renderFooter();
                        for (let i = 0; i < 40 && !hasAllScopes($0.value); i++)
                            await new Promise(r => setTimeout(r, 300));
                        if (hasAllScopes($0.value)) {
                            s = $0.value;
                            scopeError = null;
                        }
                    }
                    // a sign-in for private sessions holds no public scope: nothing would land
                    if (!(s.scopes || []).includes('repo:com.lopecode.bundle'))
                        return refused(scopeError || 'the permission was not given');
                }
                if (pendingScopePopup && !pendingScopePopup.closed) {
                    try {
                        pendingScopePopup.close();
                    } catch {
                    }
                    pendingScopePopup = null;
                }
                // Media first, because its proxy URL is what goes into the head,
                // and the head is what every record below mirrors. Three ways in:
                // a poster the user picked (upload or a block of this notebook);
                // an og:image that already names a media record (reuse its blob
                // objects verbatim — the rkey IS the poster CID, so no re-upload
                // and no CORS fetch); or a legacy absolute/data: og:image, which
                // is fetched, uploaded and given a media record so it converges.
                state.publishStatus = 'resolving poster…';
                renderFooter();
                let media = null;
                let posterUrl = state.card?.coverSrc || null;
                let videoUrl = state.card?.videoSrc || null;
                let videoType = state.card?.videoType || null;
                const videoArg = state.video ? {
                    bytes: state.video.bytes,
                    mime: state.video.mime
                } : null;
                try {
                    if (state.poster) {
                        media = await publishMedia({
                            session: s,
                            xrpc,
                            ensureScopes,
                            poster: { bytes: state.poster.bytes, mime: state.poster.mime },
                            video: videoArg,
                            alt: title,
                            sourceId: state.poster.sourceId || null,
                            knownCids: known
                        });
                    } else if (mediaProxy.parse(posterUrl)) {
                        const existing = await getMedia({ session: s, xrpc, url: posterUrl });
                        media = existing && videoArg ? await publishMedia({
                            session: s,
                            xrpc,
                            ensureScopes,
                            poster: { blob: existing.poster },
                            video: videoArg,
                            alt: existing.value?.alt || title,
                            sourceId: existing.value?.sourceId || null,
                            knownCids: known
                        }) : existing;
                    } else if (posterUrl) {
                        const blob = await resolveImageBytes(posterUrl);
                        if (blob && blob.size && blob.size <= MAX_POSTER_BYTES) {
                            media = await publishMedia({
                                session: s,
                                xrpc,
                                ensureScopes,
                                poster: {
                                    bytes: new Uint8Array(await blob.arrayBuffer()),
                                    mime: blob.type || 'image/png'
                                },
                                video: videoArg,
                                alt: title,
                                knownCids: known
                            });
                        }
                    }
                } catch (e) {
                    state.posterError = e.message || String(e);
                }
                if (media) {
                    posterUrl = media.posterUrl;
                    videoUrl = media.videoUrl || null;
                    videoType = media.video?.mimeType || null;
                }
                const coverBlob = media?.poster || null;
                // Head write-back. The notebook's own <head> is the authority:
                // the edited title/description/poster are written INTO it, and
                // every record below is filled from reading it back. For the live
                // runtime that is document.head, which exporter-3 scans on export;
                // for a dropped or forked file it is the parsed document, patched
                // before it is serialised.
                state.publishStatus = 'writing the head…';
                renderFooter();
                const live = state.source === 'live-editor';
                const headValues = {
                    title,
                    description: state.card?.description || null,
                    coverSrc: posterUrl,
                    videoSrc: videoUrl,
                    videoType
                };
                let headDoc;
                if (live) {
                    headDoc = headMeta.write(document, headValues);
                } else {
                    state.sourceHtml = headMeta.patchHtml(state.sourceHtml || '', headValues);
                    headDoc = new DOMParser().parseFromString(state.sourceHtml, 'text/html');
                }
                const head = headMeta.read(headDoc);
                const description = head.description;
                // Sidecars (best-effort, before the bundle so bskyPostUri can be
                // baked into the bundle record). Always write the standard.site
                // document + publication; if Share is on, also write the
                // companion post whose embed strong-refs both. A failure here
                // warns but does not block the bundle (the canonical artifact).
                let newPostUri = null;
                let newPostCid = null;
                let newStdDocUri = null;
                let sidecarWarning = scopeError;
                try {
                    state.publishStatus = 'writing standard.site records\u2026';
                    renderFooter();
                    const std = await publishToStdSite({
                        session: s,
                        xrpc,
                        ensureScopes,
                        rkey,
                        priorDocUri: priorBundle?.value?.stdDocUri,
                        title,
                        baseUrl,
                        description,
                        coverImage: coverBlob,
                        pubName: `@${ session.handle }`,
                        pubUrl: baseUrl
                    }, { publishStdPub, publishStdDoc });
                    newStdDocUri = std.uri;
                    const docRef = { $type: 'com.atproto.repo.strongRef', uri: std.uri, cid: std.cid };
                    const pubRef = { $type: 'com.atproto.repo.strongRef', uri: std.publication.uri, cid: std.publication.cid };
                    if (state.sidecars.bskyPost && !scopeError) {
                        state.publishStatus = 'sharing to bluesky\u2026';
                        renderFooter();
                        const text = (state.bskyText || `${ title } published as a com.lopecode.bundle`).trim();
                        const cropped = text.length > 290 ? text.slice(0, 287) + '\u2026' : text;
                        const post = {
                            $type: 'app.bsky.feed.post',
                            text: cropped,
                            langs: ['en'],
                            createdAt: new Date().toISOString(),
                            embed: {
                                $type: 'app.bsky.embed.external',
                                external: {
                                    uri: webUri,
                                    title,
                                    description: description || `A lopecode bundle by @${ session.handle }`,
                                    ...coverBlob ? { thumb: coverBlob } : {},
                                    // #4978: strong refs to the standard.site records this
                                    // card represents \u2014 the document + publication. Lives
                                    // INSIDE external (not embed) per the spec.
                                    associatedRefs: [
                                        docRef,
                                        pubRef
                                    ]
                                }
                            }
                        };
                        // app.bsky.feed.post is key:tid \u2014 the slug rkey is rejected.
                        // First Share mints a TID via createRecord; re-Share
                        // putRecords at that same TID (read off the prior bundle).
                        const priorPostUri = priorBundle?.value?.bskyPostUri;
                        if (priorPostUri) {
                            const postRkey = priorPostUri.split('/').pop();
                            const rp = await xrpc(s, 'com.atproto.repo.putRecord', {
                                method: 'POST',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({ repo: s.did, collection: 'app.bsky.feed.post', rkey: postRkey, record: post })
                            });
                            if (!rp.ok)
                                throw new Error(`putRecord app.bsky.feed.post ${ rp.status }: ${ await rp.text() }`);
                            newPostUri = priorPostUri;
                            newPostCid = (await rp.json()).cid || null;
                        } else {
                            const rp = await xrpc(s, 'com.atproto.repo.createRecord', {
                                method: 'POST',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({ repo: s.did, collection: 'app.bsky.feed.post', record: post })
                            });
                            if (!rp.ok)
                                throw new Error(`createRecord app.bsky.feed.post ${ rp.status }: ${ await rp.text() }`);
                            const created = await rp.json();
                            newPostUri = created.uri;
                            newPostCid = created.cid || null;
                        }
                    }
                    // The reference is circular \u2014 the post's embed strong-refs the
                    // document, the document's bskyPostRef strong-refs the post \u2014 so
                    // the document is written twice: minted above, bound here once
                    // the post exists. putRecord at the same TID, so publishedAt
                    // survives and only updatedAt moves.
                    if (newPostUri && newPostCid) {
                        state.publishStatus = 'linking post \u2192 document\u2026';
                        renderFooter();
                        const rebound = await publishStdDoc({
                            session: s,
                            xrpc,
                            rkey,
                            priorDocUri: std.uri,
                            site: std.publication.uri,
                            title,
                            baseUrl,
                            description,
                            coverImage: coverBlob,
                            bskyPostRef: {
                                $type: 'com.atproto.repo.strongRef',
                                uri: newPostUri,
                                cid: newPostCid
                            }
                        });
                        newStdDocUri = rebound.uri || newStdDocUri;
                    }
                } catch (e) {
                    sidecarWarning = e.message || String(e);
                }
                const pubRes = await publishBundle({
                    session: s,
                    xrpc,
                    ensureScopes,
                    files: state.files,
                    title,
                    rkey,
                    prior: priorBundle,
                    knownCids: known,
                    description: description || null,
                    coverImage: coverBlob,
                    bskyPostUri: newPostUri,
                    stdDocUri: newStdDocUri,
                    onProgress: msg => {
                        state.publishStatus = msg;
                        renderFooter();
                    }
                });
                state.publishResult = pubRes;
                const uploaded = pubRes.uploaded, skipped = pubRes.skipped;
                utils.saveKnownCids(session.did, known);
                const bundleUri = pubRes.uri || `at://${ session.did }/com.lopecode.bundle/${ rkey }`;
                notifyOfUpdate(bundleUri);
                state.result = {
                    uploaded,
                    skipped,
                    bundleUri,
                    webUri,
                    rkey,
                    versionUri: state.publishResult?.versionUri || null,
                    bskyUrl: newPostUri ? `https://bsky.app/profile/${ session.handle }/post/${ newPostUri.split('/').pop() }` : null,
                    posterUrl: media ? media.posterUrl : null,
                    videoUrl: media ? media.videoUrl : null,
                    // A blocked/declined scope upgrade kills the poster too --
                    // com.lopecode.media is in the same needScopes batch -- so the
                    // notice has to name it. Saying only "standard.site / bluesky"
                    // reads as "your image was fine", which is how a real publish
                    // silently lost its card.
                    posterSkipped: !!(state.poster && !media),
                    posterError: state.posterError || null,
                    sidecarWarning
                };
                state.stage = 'done';
                renderAll();
            } catch (err) {
                state.error = err.message;
                state.stage = 'error';
                renderFooter();
            } finally {
                once?.end();
                if (pendingScopePopup && !pendingScopePopup.closed) {
                    try {
                        pendingScopePopup.close();
                    } catch {
                    }
                }
            }
        };
        root.append(header, identity, body, footer);
        renderAll();
        return root;
    })(currentSession, xrpc, loginWidget);
};
const _atwfix = function _tinyPublish(publisher){return(
async permit => {
    // drops a one-module file on a publisher whose PDS takes no upload, clicks publish, and answers what was called
    const calls = [], sess = { did: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa', handle: 'ada.example.com', authType: 'oauth', scopes: ['atproto'] };
    const pds = who => async (_, path, {method}) => {
        calls.push(`${ who } ${ method } ${ path.split('?')[0].split('.').pop() }`);
        return new Response('{}', { status: method === 'GET' ? 404 : 400 });
    };
    const open = window.open;
    window.open = () => null;
    const root = publisher({ session: sess, xrpc: pds('stored'), permit: (scopes, popup) => permit({ session: { ...sess, scopes }, xrpc: pds('once'), end: () => calls.push('end') }, scopes) });
    const seen = found => new Promise(ok => {
        const look = () => found() && (watch.disconnect(), ok(found()));
        const watch = new MutationObserver(look);
        watch.observe(root, { childList: true, subtree: true, characterData: true });
        look();
    });
    const input = root.querySelector('input[accept^=".html"]');
    Object.defineProperty(input, 'files', { value: [new File(['<title>Tiny test</title><script id="@ada/tiny" type="text/plain" data-mime="application/javascript">1</' + 'script>'], 'tiny.html', { type: 'text/html' })] });
    input.dispatchEvent(new Event('change'));
    (await seen(() => root.querySelector('[data-btn="publish"]:not([disabled])'))).click();
    window.open = open;
    return { root, calls, seen };
}
)};
const _atwtst1 = async function _test_publisher_writes_nothing_when_the_permission_is_refused(tinyPublish)
{
    const {root, calls, seen} = await tinyPublish(async () => { throw new Error('access_denied'); });
    await seen(() => /not published: access_denied/.test(root.textContent) && root.querySelector('[data-btn="publish"]:not([disabled])'));
    if (calls.some(c => !/ GET /.test(c)))
        throw new Error(calls.join(', '));
    return 'ok';
};
const _atwtst2 = async function _test_publisher_writes_with_the_permission_and_ends_it(tinyPublish)
{
    const {root, calls, seen} = await tinyPublish(async allowed => allowed);
    await seen(() => /error: /.test(root.textContent) && calls.includes('end'));
    const writes = calls.filter(c => / POST /.test(c));
    if (!writes.length || writes.some(c => !c.startsWith('once')) || calls.indexOf('end') !== calls.length - 1)
        throw new Error(calls.join(', '));
    return 'ok';
};
const _atwtst3 = async function _test_publisher_can_stop_waiting_for_the_permission(tinyPublish)
{
    let answer;
    const {root, calls, seen} = await tinyPublish(allowed => new Promise(ok => { answer = () => ok(allowed); }));
    (await seen(() => root.querySelector('[data-btn="cancel"]'))).click();
    await seen(() => /not published: cancelled/.test(root.textContent));
    answer();
    await Promise.resolve().then(() => {}).then(() => {});
    if (calls.some(c => / POST /.test(c)) || !calls.includes('end'))
        throw new Error(calls.join(', '));
    return 'ok';
};
const _1hpecn1 = function _5(md){return(
md`---
## How it works

### The head is the authority

The notebook's own \`<head>\` holds the card metadata — \`<title>\`, \`description\`, \`og:title\`, \`og:description\`, \`og:image\`, and \`og:video\` + \`og:video:type\` when there is a video. The atproto records are a mirror of it, not a second opinion.

Publishing writes the edited title, description and poster URL **into** the head first, then reads them back out and fills the records from what it read (\`headMeta.write\` then \`headMeta.read\`). There is no path where a record carries a value the head does not. Two heads to patch, one code path each:

- **this runtime** — \`document.head\` is patched in place. That is the head [\`@tomlarkworthy/exporter-3\`](https://tomlarkworthy.github.io/lopecode/notebooks/@tomlarkworthy_exporter-3.html) scans on export, so every later export and save-in-place carries the values. \`og:video\`/\`og:video:type\` are not in exporter-3's managed set, so they survive as preserved metas; \`og:image\` and \`og:description\` are managed and re-emitted from the same values.
- **a dropped or forked file** — the parsed document is patched before it is serialised.

Earlier the widget's title and description fields only *prefilled* from the head and the edited value went to the record, which made the form the authority and let the file drift from what the feed showed.

### Posters and video: \`com.lopecode.media\`

A poster is not a bundle file and not an inline \`data:\` URL. It is a \`com.lopecode.media\` record — a required \`poster\` blob (\`image/*\`, ≤ 1 MB), an optional \`video\` blob (\`video/*\`, ≤ 5 MB), plus \`alt\`, \`width\`, \`height\`, \`sourceId\`, \`createdAt\` — served by the media proxy at:

\`\`\`
poster  https://images.lopecode.com/{did}/{rkey}
video   https://images.lopecode.com/{did}/{rkey}/video
\`\`\`

**The rkey IS the poster blob's CID.** Two things follow. The URL is known as soon as the bytes are, so \`publishMedia()\` can be called on its own, before any bundle publish — which is what makes the URL exist in time to be written into the head. And the URL is a serialised blob ref: given one, \`getRecord\` returns the blob objects to reuse verbatim for \`bundle.coverImage\`, \`site.standard.document.coverImage\` and the Bluesky \`embed.external.thumb\` — no re-upload, no CORS fetch of the image.

The widget offers two poster sources: upload a file, or pick an image block already inside the notebook being published (any \`<script data-mime="image/*">\`, with \`sourceId\` set to that block's id). Generating a poster by screenshotting the DOM was dropped — it handles complex DOM badly.

An \`og:image\` that is some other absolute URL (the legacy GitHub Pages ones, or a \`data:\` URL) is still fetched by \`resolveImageBytes\` and uploaded, and a media record is created for it, so the head converges on a proxy URL. A fetch that fails (CORS) leaves the original \`og:image\` in the head and the records without a cover.

### What one publish writes

| record | rkey | when |
|---|---|---|
| \`com.lopecode.media\` | the poster blob's CID | whenever a poster resolves; skipped when \`og:image\` already names one and no video was added |
| \`site.standard.publication\` | TID | once per author; upserted, and skipped when nothing changed |
| \`site.standard.document\` | TID | every publish; \`putRecord\` in place when the bundle carries \`stdDocUri\` |
| \`app.bsky.feed.post\` | TID | only when **Share to Bluesky** is ticked |
| \`com.lopecode.bundle\` | \`slugifyTitle(title)\` | every publish, written last |
| \`com.lopecode.bundle.version\` | \`{bundleRkey}--{TID}\` | on republish: a verbatim snapshot of the bundle about to be overwritten |

The document is written twice when Share is on. The post's \`embed.external.associatedRefs\` strong-ref the document and the publication, and the document's \`bskyPostRef\` strong-refs the post; the cycle only resolves by writing the document, then the post, then the document again at the same TID. \`publishedAt\` is read back off the live record and preserved across both writes, so an update does not bump the doc to the top of an indexer's feed; \`updatedAt\` is stamped on every in-place rewrite.

The bundle is written last because it is the only record of truth for the sidecar URIs — \`bskyPostUri\` and \`stdDocUri\` live there and nowhere else. A republish that does not rewrite a sidecar (Share left off, or the standard.site step failed and degraded to a warning) carries the prior bundle's URI forward instead of dropping it. \`com.lopecode.bundle.crossRef\` was the earlier home for the Bluesky URI; it is retired, and \`adoptLegacyCrossRefs()\` moves what those records hold onto the bundle and deletes them.

### Lexicon: \`com.lopecode.bundle\`

A record at \`at://{did}/com.lopecode.bundle/{rkey}\`. One record per published snapshot. \`rkey\` is derived from the title via \`utils.slugifyTitle\`, so two publishes under the same title overwrite each other (the prior value is snapshotted into \`com.lopecode.bundle.version\` first).

| field | type | meaning |
|---------------|----------|---------|
| \`$type\` | string | always \`"com.lopecode.bundle"\` |
| \`title\` | string | human title |
| \`files\` | array | one entry per \`<script id data-mime>\` block, plus \`prerender.html\` when the page carries exporter-3's prerender wrapper |
| \`createdAt\` | datetime | ISO 8601 |
| \`description\` | string? | mirror of \`og:description\`, read back off the head |
| \`coverImage\` | blob? | the \`poster\` blob of the \`com.lopecode.media\` record \`og:image\` names — a standalone PDS blob, not a bundle file |
| \`bskyPostUri\` | string? | the companion \`app.bsky.feed.post\` |
| \`stdDocUri\` | string? | the \`site.standard.document\` |

Each \`files[]\` entry:

| field       | type   | meaning |
|-------------|--------|---------|
| \`id\`      | string | script tag id, e.g. \`@user/module\`, \`@user/module/asset.png\`, \`bootconf.json\`, or \`prerender.html\` for the wrapper |
| \`encoding\`| string | \`"text"\` or \`"base64"\` from \`data-encoding\` |
| \`blob\`    | blob   | atproto blob ref — carries CID (v1 raw + sha-256), \`mimeType\`, \`size\` |

### Pipeline

1. **Source**: \`exportToHTML\` from \`@tomlarkworthy/exporter-3\` serializes the running runtime, *or* \`file.text()\` reads a dropped \`.html\` lopebook. The head is read once here to prefill the title, description, poster and video fields.
2. \`DOMParser\` extracts every \`<script id data-mime>\` block; when the page carries exporter-3's prerender wrapper (\`#lope-prerender-style\`, \`#lope-prerender\`, \`#lope-prerender-cleanup\`), it adds the wrapper's raw source bytes as one \`prerender.html\` file (\`text/html\`, \`text\`), so browsers and CI carry the same bytes.
3. Compute CID v1 (raw codec, sha-256) per block client-side.
4. Diff against the per-DID set of CIDs cached in \`localStorage\`; the dialog renders \`NEW\` vs \`CACHED\` for each block before you click Publish.
5. On Publish: resolve the poster to a \`com.lopecode.media\` record, write title/description/\`og:image\`/\`og:video\` into the head, and read the head back. Everything below uses what was read.
6. \`uploadBlob\` only the new blocks. The bundle and its version snapshot are written in one \`applyWrites\`, so a snapshot can never be missing for a record that was overwritten. The write is conditional (\`swapCommit\`): when the live bundle is no longer the one this publish read, it stops with \`BundleMoved\` and writes neither the bundle nor its snapshot. The poster, the \`site.standard.*\` records and a shared post were written before it and stay. The CID cache in \`localStorage\` is **only persisted after that write succeeds** — otherwise an orphaned blob (uploaded, never referenced, then GC'd by the PDS) would leave the cache claiming success forever.
7. If the write returns \`BlobNotFound\` (cache thought a blob existed but the PDS had GC'd it), \`at-write\` clears the cache for this publish, re-uploads every block, and retries once.
8. Fire-and-forget \`POST https://contrail.lopecode.com/xrpc/com.lopecode.notifyOfUpdate\` so the contrail indexer picks up the new bundle without waiting for the next jetstream poll.

A first publish uploads every block (~80 for a typical notebook). Subsequent publishes touching one module upload one or two.

### Scopes

The default sign-in asks for \`atproto repo:com.lopecode.bundle repo:com.lopecode.bundle.version blob:*/*\` — enough to publish, snapshot and delete bundles, nothing else. Publishing upgrades the session in place via \`ensureScopes\`, once and up front so one popup covers the whole publish, adding \`repo:com.lopecode.media\`, \`repo:site.standard.publication\` and \`repo:site.standard.document\`, plus \`repo:app.bsky.feed.post\` when Share is ticked. A declined or broken upgrade does not stop a publish when the sign-in holds the bundle scopes: the bundle and snapshot land and the result card names what was skipped. A sign-in without them, such as the Ledger's for private sessions, publishes nothing.

\`publisher({permit})\` keeps the stored sign-in as it is. \`permit(scopes, popup)\` answers \`{session, xrpc, end}\`, a permission for this publish only, and \`end()\` is called when the publish is over. If it is declined, nothing is written. The Ledger does this with \`withPermission\` of \`@tomlarkworthy/at-session\`.

### Deleting

\`deleteBundle({session, xrpc, rkey})\` removes the bundle record and nothing else. \`deleteBundleCascade({session, xrpc, rkey, deletePost})\` also removes every \`com.lopecode.bundle.version\` snapshot under \`{rkey}--\`, the \`site.standard.document\` at \`bundle.stdDocUri\`, and — only with \`deletePost: true\` — the post at \`bundle.bskyPostUri\`. The bundle is read first (it holds the sidecar URIs) and deleted last; sidecars go one \`deleteRecord\` at a time so a missing scope on one cannot roll back the rest, and the snapshots plus the bundle go in \`applyWrites\` batches of 50. It returns \`{deleted, skipped}\`, both arrays of strings.

### Roadmap

- **The media proxy.** \`images.lopecode.com\` is being built alongside this; the URL contract above is fixed but no publish has been round-tripped through a live proxy yet (2026-08-30). \`publishMedia\`, \`headMeta\` and \`mediaProxy.parse\` are covered by a headless test against a fake PDS (\`tools/scratch/at-write-media-test.ts\`, 25 assertions) — the browser UI is not.
- **A Bluesky post from CI.** \`tools/atproto-publish.ts\` writes bundle, version, publication and document (2026-08-30); the post stays a browser-side, opt-in step.
- **Live verification.** Whether a standard.site indexer lists a bundle once \`/.well-known/site.standard.publication\` answers the TID publication (fixed in \`lopecode.com\` 2026-08-30) has not been checked against a validator.

### See also

- \`@tomlarkworthy/at-read\` — fetch a bundle by \`at://\` URI and render it.
- \`@tomlarkworthy/ledger\` — manage published bundles.
- [\`@tomlarkworthy/exporter-3\`](https://tomlarkworthy.github.io/lopecode/notebooks/@tomlarkworthy_exporter-3.html) — the HTML serialization format.
- [lopecode-dev on GitHub](https://github.com/tomlarkworthy/lopecode-dev) — design notes; \`plan/publishing-ux-map.md\` is the map this module was aligned to (2026-08-30).`
)};
const _1is17n9 = function _deleteBundle()
{
    return async ({session, xrpc, rkey} = {}) => {
        // Delete one com.lopecode.bundle record by rkey. Idempotent
        // server-side: deleting a non-existent record returns 200.
        // Caller owns auth — `session` and `xrpc` come from
        // @tomlarkworthy/at-login (passed in for the same stale-
        // promise reason `publisher` documents above).
        if (!session || typeof xrpc !== 'function') {
            throw new Error('deleteBundle requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        if (!rkey || typeof rkey !== 'string') {
            throw new Error('deleteBundle requires { rkey: string }');
        }
        const r = await xrpc(session, 'com.atproto.repo.deleteRecord', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                repo: session.did,
                collection: 'com.lopecode.bundle',
                rkey
            })
        });
        if (!r.ok)
            throw new Error(`deleteRecord ${ r.status }: ${ await r.text() }`);
        return r.json();
    };
};
const _delcasc = function _deleteBundleCascade(URLSearchParams)
{
    return async ({session, xrpc, rkey, deletePost = false} = {}) => {
        // Cascading delete for one bundle: the bundle record, every
        // com.lopecode.bundle.version snapshot keyed `<rkey>--<tid>`, the
        // site.standard.document at bundle.stdDocUri, and — only when
        // `deletePost` — the app.bsky.feed.post at bundle.bskyPostUri.
        //
        // The bundle is the only record of truth for those two URIs, so it is
        // read first and deleted last. Sidecars are deleted one at a time
        // rather than folded into the applyWrites batch: applyWrites is atomic,
        // so a missing OAuth scope on site.standard.document would roll the
        // bundle deletion back with it. A sidecar failure is reported in
        // `skipped` and leaves the pointer intact for a retry.
        //
        // Returns { deleted: [uri], skipped: [reason] }.
        if (!session || typeof xrpc !== 'function') {
            throw new Error('deleteBundleCascade requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        if (!rkey || typeof rkey !== 'string') {
            throw new Error('deleteBundleCascade requires { rkey: string }');
        }
        const deleted = [];
        const skipped = [];
        const at = (collection, rk) => `at://${ session.did }/${ collection }/${ rk }`;
        const del = async (collection, rk) => {
            const r = await xrpc(session, 'com.atproto.repo.deleteRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    repo: session.did,
                    collection,
                    rkey: rk
                })
            });
            if (!r.ok)
                throw new Error(`deleteRecord ${ collection }/${ rk } ${ r.status }: ${ await r.text() }`);
        };
        const parseUri = uri => {
            const m = String(uri || '').match(/^at:\/\/([^/]+)\/([^/]+)\/(.+)$/);
            if (!m)
                return null;
            return {
                did: m[1],
                collection: m[2],
                rkey: m[3]
            };
        };
        let bundle = null;
        const gr = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=com.lopecode.bundle&rkey=${ encodeURIComponent(rkey) }`, { method: 'GET' });
        if (gr.ok)
            bundle = (await gr.json()).value;
        else
            skipped.push(`com.lopecode.bundle/${ rkey }: not found — sidecar URIs unknown`);
        const sidecar = async (uri, label, enabled, disabledReason) => {
            if (!uri) {
                skipped.push(`${ label }: bundle carries no URI`);
                return;
            }
            if (!enabled) {
                skipped.push(`${ label }: ${ disabledReason } — ${ uri }`);
                return;
            }
            const p = parseUri(uri);
            if (!p || p.did !== session.did) {
                skipped.push(`${ label }: ${ uri } is not a record in this repo`);
                return;
            }
            try {
                await del(p.collection, p.rkey);
                deleted.push(uri);
            } catch (e) {
                skipped.push(`${ label }: ${ e.message || String(e) }`);
            }
        };
        await sidecar(bundle?.stdDocUri, 'site.standard.document', true);
        await sidecar(bundle?.bskyPostUri, 'app.bsky.feed.post', deletePost, 'kept (deletePost=false)');
        // Snapshot rkeys are `<rkey>--<tid>`. rkeyStart/rkeyEnd are ignored by
        // bsky.network PDSes (see listBundleVersions), so page and filter here
        // too rather than trusting a range query.
        const prefix = `${ rkey }--`;
        const versionRkeys = [];
        let cursor = null;
        for (let page = 0; page < 50; page++) {
            const q = new URLSearchParams({
                repo: session.did,
                collection: 'com.lopecode.bundle.version',
                limit: '100',
                ...cursor ? { cursor } : {}
            });
            const lr = await xrpc(session, `com.atproto.repo.listRecords?${ q }`, { method: 'GET' });
            if (!lr.ok) {
                skipped.push(`com.lopecode.bundle.version: listRecords ${ lr.status }: ${ await lr.text() }`);
                break;
            }
            const data = await lr.json();
            for (const rec of data.records || []) {
                const rk = String(rec.uri).split('/').pop();
                if (rk.startsWith(prefix))
                    versionRkeys.push(rk);
            }
            cursor = data.cursor;
            if (!cursor)
                break;
        }
        // One applyWrites per 50 ops; the bundle's own delete is the last op of
        // the last batch, so an interrupted cascade never leaves a live bundle
        // whose snapshots are already gone.
        const ops = [
            ...versionRkeys.map(rk => ({
                '$type': 'com.atproto.repo.applyWrites#delete',
                collection: 'com.lopecode.bundle.version',
                rkey: rk
            })),
            {
                '$type': 'com.atproto.repo.applyWrites#delete',
                collection: 'com.lopecode.bundle',
                rkey
            }
        ];
        for (let i = 0; i < ops.length; i += 50) {
            const batch = ops.slice(i, i + 50);
            const r = await xrpc(session, 'com.atproto.repo.applyWrites', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    repo: session.did,
                    writes: batch
                })
            });
            if (!r.ok)
                throw new Error(`applyWrites delete ${ r.status }: ${ await r.text() }`);
            for (const op of batch)
                deleted.push(at(op.collection, op.rkey));
        }
        return {
            deleted,
            skipped
        };
    };
};
const _adoptxr = function _adoptLegacyCrossRefs(URLSearchParams)
{
    return async ({session, xrpc} = {}) => {
        // Retire com.lopecode.bundle.crossRef. The bundle is the only record of
        // truth for sidecar URIs, so a crossRef's `bsky.uri` is moved onto the
        // bundle (`bskyPostUri`) and the crossRef is deleted. A crossRef whose
        // value has nothing left to adopt — no bsky.uri, or a bundle that
        // already carries one, or no bundle at all — is deleted unread.
        //
        // The crossRef rkey IS the bundle rkey (that was the whole addressing
        // scheme). The bundle is rewritten with putRecord + swapRecord so a
        // concurrent publish loses rather than silently clobbering; every other
        // field is copied verbatim, never enumerated.
        //
        // Returns { adopted: [uri], deleted: [uri], skipped: [reason] }.
        if (!session || typeof xrpc !== 'function') {
            throw new Error('adoptLegacyCrossRefs requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        const adopted = [];
        const deleted = [];
        const skipped = [];
        const records = [];
        let cursor = null;
        for (let page = 0; page < 50; page++) {
            const q = new URLSearchParams({
                repo: session.did,
                collection: 'com.lopecode.bundle.crossRef',
                limit: '100',
                ...cursor ? { cursor } : {}
            });
            const lr = await xrpc(session, `com.atproto.repo.listRecords?${ q }`, { method: 'GET' });
            if (!lr.ok) {
                const errText = await lr.text();
                if (lr.status === 404 || /RecordNotFound|InvalidRequest/.test(errText))
                    break;
                throw new Error(`listRecords com.lopecode.bundle.crossRef ${ lr.status }: ${ errText }`);
            }
            const data = await lr.json();
            records.push(...data.records || []);
            cursor = data.cursor;
            if (!cursor)
                break;
        }
        const dropCrossRef = async rk => {
            const r = await xrpc(session, 'com.atproto.repo.deleteRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    repo: session.did,
                    collection: 'com.lopecode.bundle.crossRef',
                    rkey: rk
                })
            });
            if (!r.ok)
                throw new Error(`deleteRecord com.lopecode.bundle.crossRef/${ rk } ${ r.status }: ${ await r.text() }`);
            deleted.push(`at://${ session.did }/com.lopecode.bundle.crossRef/${ rk }`);
        };
        for (const rec of records) {
            const rk = String(rec.uri).split('/').pop();
            const postUri = rec.value?.bsky?.uri || null;
            try {
                const gr = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=com.lopecode.bundle&rkey=${ encodeURIComponent(rk) }`, { method: 'GET' });
                if (!gr.ok) {
                    skipped.push(`${ rk }: no com.lopecode.bundle — crossRef is an orphan`);
                    await dropCrossRef(rk);
                    continue;
                }
                const got = await gr.json();
                const value = got.value || {};
                if (!postUri) {
                    skipped.push(`${ rk }: crossRef carries no bsky.uri`);
                    await dropCrossRef(rk);
                    continue;
                }
                if (value.bskyPostUri) {
                    skipped.push(`${ rk }: bundle already carries bskyPostUri`);
                    await dropCrossRef(rk);
                    continue;
                }
                const record = {
                    ...value,
                    bskyPostUri: postUri
                };
                const pr = await xrpc(session, 'com.atproto.repo.putRecord', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({
                        repo: session.did,
                        collection: 'com.lopecode.bundle',
                        rkey: rk,
                        record,
                        ...got.cid ? { swapRecord: got.cid } : {}
                    })
                });
                if (!pr.ok)
                    throw new Error(`putRecord com.lopecode.bundle/${ rk } ${ pr.status }: ${ await pr.text() }`);
                adopted.push(`at://${ session.did }/com.lopecode.bundle/${ rk }`);
                // Keep the document's back-link in step with the bundle: the
                // post now has a home on the bundle, so the doc that the post
                // embeds should strong-ref it. Written verbatim + bskyPostRef so
                // publishedAt and every other field survive.
                if (value.stdDocUri) {
                    const docRkey = String(value.stdDocUri).split('/').pop();
                    const postRes = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=app.bsky.feed.post&rkey=${ encodeURIComponent(String(postUri).split('/').pop()) }`, { method: 'GET' });
                    const dr = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=site.standard.document&rkey=${ encodeURIComponent(docRkey) }`, { method: 'GET' });
                    if (postRes.ok && dr.ok) {
                        const postGot = await postRes.json();
                        const docGot = await dr.json();
                        const docRecord = {
                            ...docGot.value,
                            bskyPostRef: {
                                $type: 'com.atproto.repo.strongRef',
                                uri: postUri,
                                cid: postGot.cid
                            },
                            updatedAt: new Date().toISOString()
                        };
                        const dp = await xrpc(session, 'com.atproto.repo.putRecord', {
                            method: 'POST',
                            headers: { 'content-type': 'application/json' },
                            body: JSON.stringify({
                                repo: session.did,
                                collection: 'site.standard.document',
                                rkey: docRkey,
                                record: docRecord,
                                ...docGot.cid ? { swapRecord: docGot.cid } : {}
                            })
                        });
                        if (!dp.ok)
                            skipped.push(`${ rk }: doc bskyPostRef not set — putRecord ${ dp.status }`);
                    } else {
                        skipped.push(`${ rk }: doc bskyPostRef not set — post or document unreadable`);
                    }
                }
                await dropCrossRef(rk);
            } catch (e) {
                skipped.push(`${ rk }: ${ e.message || String(e) }`);
            }
        }
        return {
            adopted,
            deleted,
            skipped
        };
    };
};
const _3i591w = function _getStdPub()
{
    return async ({session, xrpc} = {}) => {
        // Fetch the user's site.standard.publication record (rkey=self).
        // Returns the record value or null if absent. Caller owns auth.
        if (!session || typeof xrpc !== 'function') {
            throw new Error('getStdPub requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        // key:tid → discover via listRecords (prefer a TID-keyed record; tolerate
        // a legacy non-TID one). Returns { uri, cid, value } or null.
        const lr = await xrpc(session, `com.atproto.repo.listRecords?repo=${ encodeURIComponent(session.did) }&collection=site.standard.publication&limit=10`, { method: 'GET' });
        if (!lr.ok) {
            const errText = await lr.text();
            if (lr.status === 404 || /RecordNotFound/.test(errText))
                return null;
            throw new Error(`listRecords site.standard.publication ${ lr.status }: ${ errText }`);
        }
        const recs = (await lr.json()).records || [];
        const isTid = k => /^[234567abcdefghijklmnopqrstuvwxyz]{13}$/.test(k);
        return recs.find(x => isTid(x.uri.split('/').pop())) || recs[0] || null;
    };
};
const _17z95h0 = function _publishStdPub()
{
    return async ({session, xrpc, url, name, description, icon, showInDiscover = true} = {}) => {
        // Idempotent upsert of the author's single site.standard.publication.
        // The lexicon is key:tid, so the rkey is a server-minted TID (NOT a
        // fixed `self`) — we discover the existing record via listRecords and
        // reuse its TID, or createRecord (mint a TID) the first time. A legacy
        // non-TID record (the old rkey=self) is left in place, NOT deleted: the
        // publication is shared across every bundle, and other bundles' docs may
        // still reference it until they republish. We just stop writing to it and
        // mint the compliant TID that new docs/posts point at. Required: url, name.
        if (!session || typeof xrpc !== 'function') {
            throw new Error('publishStdPub requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        if (!url || !name) {
            throw new Error('publishStdPub requires { url, name }');
        }
        const isTid = k => /^[234567abcdefghijklmnopqrstuvwxyz]{13}$/.test(k);
        const lr = await xrpc(session, `com.atproto.repo.listRecords?repo=${ encodeURIComponent(session.did) }&collection=site.standard.publication&limit=10`, { method: 'GET' });
        let existingRkey = null, existingCid = null, existingValue = null;
        if (lr.ok) {
            const recs = (await lr.json()).records || [];
            const rk = u => u.split('/').pop();
            // Only reuse a TID-keyed record; a legacy non-TID one is ignored (we
            // mint a fresh TID and leave the legacy in place — see above).
            const tid = recs.find(x => isTid(rk(x.uri)));
            if (tid) {
                existingRkey = rk(tid.uri);
                existingCid = tid.cid;
                existingValue = tid.value;
            }
        } else {
            const errText = await lr.text();
            if (lr.status !== 404 && !/RecordNotFound/.test(errText)) {
                throw new Error(`listRecords site.standard.publication ${ lr.status }: ${ errText }`);
            }
        }
        const record = {
            $type: 'site.standard.publication',
            url,
            name,
            ...description ? { description } : {},
            ...icon ? { icon } : {},
            preferences: { showInDiscover: !!showInDiscover }
        };
        if (existingRkey && existingValue && existingValue.url === record.url && existingValue.name === record.name && (existingValue.description || undefined) === record.description && JSON.stringify(existingValue.icon || null) === JSON.stringify(record.icon || null) && !!(existingValue.preferences && existingValue.preferences.showInDiscover) === record.preferences.showInDiscover) {
            return {
                uri: `at://${ session.did }/site.standard.publication/${ existingRkey }`,
                cid: existingCid,
                skipped: true
            };
        }
        let out;
        if (existingRkey) {
            const r = await xrpc(session, 'com.atproto.repo.putRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ repo: session.did, collection: 'site.standard.publication', rkey: existingRkey, record, ...existingCid ? { swapRecord: existingCid } : {} })
            });
            if (!r.ok)
                throw new Error(`putRecord site.standard.publication ${ r.status }: ${ await r.text() }`);
            out = await r.json();
        } else {
            const r = await xrpc(session, 'com.atproto.repo.createRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ repo: session.did, collection: 'site.standard.publication', record })
            });
            if (!r.ok)
                throw new Error(`createRecord site.standard.publication ${ r.status }: ${ await r.text() }`);
            out = await r.json();
        }
        return out;
    };
};
const _1wmzsvv = function _getStdDoc()
{
    return async ({session, xrpc, rkey} = {}) => {
        // Fetch a site.standard.document by rkey for the signed-in user.
        // Returns the record value or null if absent.
        if (!session || typeof xrpc !== 'function') {
            throw new Error('getStdDoc requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        if (!rkey || typeof rkey !== 'string') {
            throw new Error('getStdDoc requires { rkey: string }');
        }
        const r = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=site.standard.document&rkey=${ encodeURIComponent(rkey) }`, { method: 'GET' });
        if (!r.ok) {
            // Some PDSes (incl. bsky.social) return 400 RecordNotFound instead
            // of a clean 404 when the record is absent. Treat both as null.
            const errText = await r.text();
            if (r.status === 404 || /RecordNotFound/.test(errText))
                return null;
            throw new Error(`getRecord site.standard.document ${ r.status }: ${ errText }`);
        }
        return r.json();
    };
};
const _1erepsl = function _publishStdDoc()
{
    return async ({session, xrpc, rkey, priorDocUri, site, title, baseUrl, publishedAt, updatedAt, description, textContent, coverImage, bskyPostRef, tags} = {}) => {
        // Upsert this bundle's site.standard.document. The lexicon is key:tid, so
        // the record key is a server-minted TID — NOT the bundle slug. `rkey`
        // (the slug) is used only for the `path` (/r/<slug>). The TID is tracked
        // off-record by storing the doc's AT-URI on the bundle (`stdDocUri`),
        // passed back here as `priorDocUri`: present → putRecord that TID;
        // absent → createRecord a fresh TID. `site` is the publication's AT-URI
        // (also a TID now). A legacy slug-keyed doc (pre-migration) is deleted.
        //
        // publishedAt anchors a document to its discovery moment on standard.site:
        // indexers (docs.surf RSS, Tap consumers) sort feeds by this field. We
        // preserve the existing record's value on republish so updates don't bump
        // the doc back to the top; the caller's `publishedAt` is a first-publish
        // fallback (e.g. backdating).
        if (!session || typeof xrpc !== 'function') {
            throw new Error('publishStdDoc requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        if (!rkey || typeof rkey !== 'string') {
            throw new Error('publishStdDoc requires { rkey: string }');
        }
        if (!title) {
            throw new Error('publishStdDoc requires { title }');
        }
        if (!site) {
            throw new Error('publishStdDoc requires { site } (publication AT-URI)');
        }
        let existingRkey = null, existingCid = null, existingPublishedAt = null, existingBskyPostRef = null;
        if (priorDocUri) {
            const dk = priorDocUri.split('/').pop();
            const gr = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=site.standard.document&rkey=${ encodeURIComponent(dk) }`, { method: 'GET' });
            if (gr.ok) {
                const got = await gr.json();
                existingRkey = dk;
                existingCid = got.cid;
                existingPublishedAt = got.value?.publishedAt || null;
                existingBskyPostRef = got.value?.bskyPostRef || null;
            } else {
                const errText = await gr.text();
                if (gr.status !== 404 && !/RecordNotFound/.test(errText)) {
                    throw new Error(`getRecord site.standard.document ${ gr.status }: ${ errText }`);
                }
            }
        }
        const finalPublishedAt = existingPublishedAt || publishedAt || new Date().toISOString();
        // An in-place rewrite is an update, so stamp `updatedAt` unless the
        // caller pinned one. A first publish leaves it absent — publishedAt
        // already says when that was.
        const finalUpdatedAt = updatedAt || (existingRkey ? new Date().toISOString() : null);
        // bskyPostRef is a sidecar binding, not content: a republish that does
        // not re-share must not drop the link to the existing post. Same
        // carry-forward rule publishBundle applies to bskyPostUri/stdDocUri.
        const finalBskyPostRef = bskyPostRef || existingBskyPostRef;
        const record = {
            $type: 'site.standard.document',
            site,
            title,
            path: `/r/${ rkey }`,
            publishedAt: finalPublishedAt,
            ...finalUpdatedAt ? { updatedAt: finalUpdatedAt } : {},
            ...description ? { description } : {},
            ...textContent ? { textContent } : {},
            ...coverImage ? { coverImage } : {},
            ...finalBskyPostRef ? { bskyPostRef: finalBskyPostRef } : {},
            ...tags && tags.length ? { tags } : {}
        };
        let out;
        if (existingRkey) {
            const r = await xrpc(session, 'com.atproto.repo.putRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ repo: session.did, collection: 'site.standard.document', rkey: existingRkey, record, ...existingCid ? { swapRecord: existingCid } : {} })
            });
            if (!r.ok)
                throw new Error(`putRecord site.standard.document ${ r.status }: ${ await r.text() }`);
            out = await r.json();
        } else {
            const r = await xrpc(session, 'com.atproto.repo.createRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ repo: session.did, collection: 'site.standard.document', record })
            });
            if (!r.ok)
                throw new Error(`createRecord site.standard.document ${ r.status }: ${ await r.text() }`);
            out = await r.json();
            // best-effort: drop a legacy slug-keyed doc from before the migration
            await xrpc(session, 'com.atproto.repo.deleteRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ repo: session.did, collection: 'site.standard.document', rkey })
            }).catch(() => {});
        }
        return out;
    };
};
const _87a353 = function _unpublishStdDoc()
{
    return async ({session, xrpc, rkey} = {}) => {
        // Delete one site.standard.document by rkey. Idempotent server-side.
        // Does NOT delete the underlying com.lopecode.bundle — only the
        // discoverability record. Caller decides whether to also delete the
        // publication when the last document is removed (we don't, by default).
        if (!session || typeof xrpc !== 'function') {
            throw new Error('unpublishStdDoc requires { session, xrpc } from @tomlarkworthy/at-login');
        }
        if (!rkey || typeof rkey !== 'string') {
            throw new Error('unpublishStdDoc requires { rkey: string }');
        }
        const r = await xrpc(session, 'com.atproto.repo.deleteRecord', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                repo: session.did,
                collection: 'site.standard.document',
                rkey
            })
        });
        if (!r.ok)
            throw new Error(`deleteRecord site.standard.document ${ r.status }: ${ await r.text() }`);
        return r.json();
    };
};
const _a509v3 = function _publishToStdSite()
{
    return async ({session, xrpc, ensureScopes, rkey, priorDocUri, title, baseUrl, publishedAt, updatedAt, description, textContent, coverImage, bskyPostRef, tags, pubName, pubUrl, pubDescription, popup} = {}, deps = {}) => {
        // High-level orchestrator. Single entry point for the ledger UI:
        //  1. ensureScopes upgrades the OAuth session if the two NSIDs are absent
        //  2. ensure a site.standard.publication exists at rkey=self
        //  3. write the site.standard.document for this bundle
        // Caller passes ensureScopes + the publishStd* helpers as `deps` to keep
        // this self-contained (the helpers are sibling cells in the same module).
        if (!session || typeof xrpc !== 'function' || typeof ensureScopes !== 'function') {
            throw new Error('publishToStdSite requires { session, xrpc, ensureScopes }');
        }
        if (!rkey || !title || !pubUrl || !pubName) {
            // publishedAt is optional — publishStdDoc defaults to "now" on first
            // publish and preserves the existing value on republish.
            throw new Error('publishToStdSite requires { rkey, title, pubUrl, pubName }');
        }
        const {publishStdPub, publishStdDoc} = deps;
        if (typeof publishStdPub !== 'function' || typeof publishStdDoc !== 'function') {
            throw new Error('publishToStdSite requires deps.publishStdPub and deps.publishStdDoc');
        }
        const fresh = await ensureScopes([
            'repo:site.standard.publication',
            'repo:site.standard.document'
        ], { popup });
        const s = fresh || session;
        const publication = await publishStdPub({
            session: s,
            xrpc,
            url: pubUrl,
            name: pubName,
            description: pubDescription
        });
        const doc = await publishStdDoc({
            session: s,
            xrpc,
            rkey,
            priorDocUri,
            site: publication.uri,
            title,
            baseUrl,
            publishedAt,
            updatedAt,
            description,
            textContent,
            coverImage,
            bskyPostRef,
            tags
        });
        // doc {uri,cid} stays top-level (back-compat); publication ref alongside.
        return { ...doc, publication };
    };
};
const _5b8msq = function _utils(safeStorage)
{
    return {
        // at-write-specific helpers: CID computation + per-DID seen-CIDs in
        // localStorage. Generic byte utilities live in @tomlarkworthy/atproto.
        //
        // Storage is accessed via `safeStorage`, imported from
        // @mbostock/safe-local-storage. Renaming on import (`localStorage as
        // safeStorage`) is required because Observable collapses imports whose
        // name matches a JS global with the implicit-global auto-binding —
        // bare `localStorage` references would still resolve to
        // `window.localStorage` and throw in sandboxed iframes.
        _b32: 'abcdefghijklmnopqrstuvwxyz234567',
        encodeBase32(bytes) {
            let bits = 0, value = 0, out = '';
            for (let i = 0; i < bytes.length; i++) {
                value = value << 8 | bytes[i];
                bits += 8;
                while (bits >= 5) {
                    out += this._b32[value >>> bits - 5 & 31];
                    bits -= 5;
                }
            }
            if (bits > 0)
                out += this._b32[value << 5 - bits & 31];
            return out;
        },
        async sha256(bytes) {
            const buf = await crypto.subtle.digest('SHA-256', bytes);
            return new Uint8Array(buf);
        },
        // CID v1, raw codec (0x55), sha256 multihash (0x12, len 0x20)
        async computeCid(bytes) {
            const hash = await this.sha256(bytes);
            const cid = new Uint8Array(4 + hash.length);
            cid[0] = 1;
            cid[1] = 85;
            cid[2] = 18;
            cid[3] = 32;
            cid.set(hash, 4);
            return 'b' + this.encodeBase32(cid);
        },
        knownCids(did) {
            const raw = safeStorage.getItem(`lopejack.cids.${ did }`);
            try {
                return new Set(raw ? JSON.parse(raw) : []);
            } catch {
                return new Set();
            }
        },
        saveKnownCids(did, set) {
            safeStorage.setItem(`lopejack.cids.${ did }`, JSON.stringify([...set]));
        },
        // atproto TID — 13-char base32-sortable timestamp identifier.
        // Top bit 0, 53-bit microseconds since epoch, 10-bit random clock.
        // Used as the snapshot suffix in com.lopecode.bundle.version rkeys
        // (`<bundleRkey>--<tid>`). TIDs are globally unique even under
        // concurrent writes from multiple devices and sort lexicographically
        // by creation time, so a per-bundle rkey-range listRecords returns
        // snapshots in chronological order without a server-side index.
        _tidAlpha: '234567abcdefghijklmnopqrstuvwxyz',
        _tidLastUs: 0n,
        genTid() {
            let us = BigInt(Date.now()) * 1000n;
            if (us <= this._tidLastUs)
                us = this._tidLastUs + 1n;
            this._tidLastUs = us;
            const clock = BigInt(Math.floor(Math.random() * 1024));
            let v = us << 10n | clock;
            let s = '';
            for (let i = 0; i < 13; i++) {
                s = this._tidAlpha[Number(v & 31n)] + s;
                v >>= 5n;
            }
            return s;
        },
        // Slugify a human title into the atproto rkey alphabet
        // [a-zA-Z0-9_.-]. The bundle's identity is its title, not its main
        // module — composing the same modules under a different title is a
        // different work, and renaming a title is creating a new work
        // (cleanup the old via deleteBundle). NFKD-strip non-ASCII so emojis
        // don't survive; cap length so titles can't push the URI long.
        //   "Hello, world!"  → "hello-world"
        //   "atproto"        → "atproto"
        //   "✨ Notebook v2"  → "notebook-v2"
        slugifyTitle(title) {
            const slug = String(title).normalize('NFKD').replace(/[^\x00-\x7F]/g, '').replace(/[^a-zA-Z0-9_.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').toLowerCase().slice(0, 64);
            if (!slug)
                throw new Error(`Cannot slugify title: ${ JSON.stringify(title) }`);
            return slug;
        }
    };
};
const _oivp5h = function _publishBundleVersion(URLSearchParams,utils)
{
    return async ({session, xrpc, rkey, newRecord, prior, ensureScopes, popup} = {}) => {
        // Atomically (a) snapshot the prior live bundle into
        // com.lopecode.bundle.version/<rkey>--<tid> and (b) overwrite the
        // live com.lopecode.bundle/<rkey> with newRecord. Both writes happen
        // inside one com.atproto.repo.applyWrites call so the snapshot can
        // never be missing for a live record that was overwritten.
        //
        // The snapshot's `record` field is a verbatim copy of the prior
        // value (NOT enumerated field by field), so future bundle schema
        // additions don't need code changes here. The snapshot's
        // `previousVersion` field links to the most-recent prior snapshot
        // (if any) so the version DAG can be reconstructed by walking back
        // from each snapshot without re-listing the whole collection.
        //
        // Caller passes:
        //   prior = { cid, value }  // result of getRecord on the live bundle
        //   newRecord                // the new bundle value to write
        //
        // If `prior` is null/undefined the helper does a plain putRecord
        // (first publish — nothing to snapshot).
        //
        // Both writes are conditional: the live bundle must still be `prior`
        // (or still not exist), else this throws `BundleMoved` and writes neither.
        if (!session || typeof xrpc !== 'function') {
            throw new Error('publishBundleVersion requires { session, xrpc }');
        }
        if (!rkey || typeof rkey !== 'string') {
            throw new Error('publishBundleVersion requires { rkey: string }');
        }
        if (!newRecord) {
            throw new Error('publishBundleVersion requires { newRecord }');
        }
        if (!prior) {
            // First publish — no snapshot to take, just write.
            const r = await xrpc(session, 'com.atproto.repo.putRecord', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    repo: session.did,
                    collection: 'com.lopecode.bundle',
                    rkey,
                    record: newRecord,
                    swapRecord: null // it must not exist yet
                })
            });
            if (!r.ok) {
                const text = await r.text();
                throw new Error(/InvalidSwap/.test(text) ? `BundleMoved: com.lopecode.bundle/${ rkey } exists already; it was not found when this publish looked` : `putRecord com.lopecode.bundle ${ r.status }: ${ text }`);
            }
            const out = await r.json();
            return {
                ...out,
                versionUri: null,
                versionRkey: null
            };
        }
        // Find the most recent prior snapshot to chain `previousVersion`
        // from. rkeyStart/rkeyEnd would be the natural query but bsky.network
        // PDSes ignore them (observed 2026-08-25: the range query returned
        // another bundle's snapshot), so page the collection and filter
        // client-side; the tip is the lexicographic max of the rkey TIDs.
        let previousVersion = null;
        try {
            const prefix = `${ rkey }--`;
            let cursor = null;
            let tipRkey = null;
            for (let page = 0; page < 50; page++) {
                const lr = await xrpc(session, `com.atproto.repo.listRecords?${ new URLSearchParams({
                    repo: session.did,
                    collection: 'com.lopecode.bundle.version',
                    limit: '100',
                    ...cursor ? { cursor } : {}
                }) }`, { method: 'GET' });
                if (!lr.ok)
                    break;
                const data = await lr.json();
                for (const rec of data.records || []) {
                    const rk = String(rec.uri).split('/').pop();
                    if (rk.startsWith(prefix) && (!tipRkey || rk > tipRkey)) {
                        tipRkey = rk;
                        previousVersion = rec.uri;
                    }
                }
                cursor = data.cursor;
                if (!cursor)
                    break;
            }
        } catch {
        }
        const snapshotRkey = `${ rkey }--${ utils.genTid() }`;
        const snapshotValue = {
            $type: 'com.lopecode.bundle.version',
            versionOf: `at://${ session.did }/com.lopecode.bundle/${ rkey }`,
            ...previousVersion ? { previousVersion } : {},
            record: { ...prior.value }
        };
        // Upgrade the OAuth session in-place if it lacks scope for the
        // bundle.version collection. Sessions issued before this lexicon
        // existed have only `repo:com.lopecode.bundle`; calling
        // ensureScopes is idempotent and a no-op for app-password sessions.
        if (typeof ensureScopes === 'function') {
            const fresh = await ensureScopes(['repo:com.lopecode.bundle.version'], popup ? { popup } : undefined);
            if (fresh)
                session = fresh;
        }
        // applyWrites is atomic — either both ops succeed or neither, so
        // we can never produce an orphan snapshot or an un-snapshotted
        // overwrite. It has no per-op swapRecord, only swapCommit, which covers
        // the whole repo: read the commit, then the bundle, and write only if
        // the repo is still at that commit. An InvalidSwap is any other write
        // to the repo, so look again; only a moved bundle is a conflict.
        const read = async path => {
            const g = await xrpc(session, path, { method: 'GET' });
            if (!g.ok)
                throw new Error(`${ path.split('?')[0] } ${ g.status }: ${ await g.text() }`);
            return g.json();
        };
        const did = encodeURIComponent(session.did);
        let r;
        for (let attempt = 1;; attempt++) {
            const {cid: swapCommit} = await read(`com.atproto.sync.getLatestCommit?did=${ did }`);
            const live = await read(`com.atproto.repo.getRecord?repo=${ did }&collection=com.lopecode.bundle&rkey=${ encodeURIComponent(rkey) }`);
            if (live.cid !== prior.cid)
                throw new Error(`BundleMoved: com.lopecode.bundle/${ rkey } is ${ live.cid }, not ${ prior.cid }; somebody published it since it was read`);
            r = await xrpc(session, 'com.atproto.repo.applyWrites', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    repo: session.did,
                    swapCommit,
                    writes: [
                        {
                            '$type': 'com.atproto.repo.applyWrites#create',
                            collection: 'com.lopecode.bundle.version',
                            rkey: snapshotRkey,
                            value: snapshotValue
                        },
                        {
                            '$type': 'com.atproto.repo.applyWrites#update',
                            collection: 'com.lopecode.bundle',
                            rkey,
                            value: newRecord
                        }
                    ]
                })
            });
            if (r.ok)
                break;
            const text = await r.text();
            if (attempt >= 5 || !/InvalidSwap/.test(text))
                throw new Error(`applyWrites com.lopecode.bundle.version+bundle ${ r.status }: ${ text }`);
        }
        const out = await r.json();
        // applyWrites returns results[] in the same order as writes[]; the
        // create result carries the snapshot CID, the update result carries
        // the new bundle CID. Surface both so the caller can update local
        // state with what was actually written.
        const versionResult = out.results?.[0] || {};
        const updateResult = out.results?.[1] || {};
        return {
            uri: `at://${ session.did }/com.lopecode.bundle/${ rkey }`,
            cid: updateResult.cid || null,
            versionUri: `at://${ session.did }/com.lopecode.bundle.version/${ snapshotRkey }`,
            versionRkey: snapshotRkey,
            versionCid: versionResult.cid || null,
            previousVersion
        };
    };
};
const _atwswp0 = function _movingRepo(publishBundleVersion){return(
async between => {
    // a repo of one bundle; between(n, repo) runs before the n-th applyWrites, as another writer would
    const repo = { commit: 'c1', bundle: 'b1', tries: 0, written: null };
    const xrpc = async (_, path, {body}) => {
        const name = path.split('?')[0].split('.').pop(), json = (o, status = 200) => new Response(JSON.stringify(o), { status });
        if (name === 'getLatestCommit') return json({ cid: repo.commit });
        if (name === 'getRecord') return json({ cid: repo.bundle, value: {} });
        if (name === 'listRecords') return json({ records: [] });
        between(++repo.tries, repo);
        const sent = JSON.parse(body);
        if (sent.swapCommit !== repo.commit) return json({ error: 'InvalidSwap' }, 400);
        repo.written = sent.writes[1].value;
        return json({ results: [{ cid: 'v1' }, { cid: 'b2' }] });
    };
    const done = await publishBundleVersion({ session: { did: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa' }, xrpc, rkey: 'tiny', newRecord: { title: 'new' }, prior: { cid: 'b1', value: { title: 'old' } } }).catch(e => e);
    return { repo, done };
}
)};
const _atwswp1 = async function _test_publishBundleVersion_retries_over_an_unrelated_write(movingRepo)
{
    const {repo, done} = await movingRepo((n, repo) => { if (n === 1) repo.commit = 'c2'; });
    if (repo.tries !== 2 || repo.written?.title !== 'new' || done.cid !== 'b2')
        throw new Error(JSON.stringify({ repo, done: String(done) }));
    return 'ok';
};
const _atwswp2 = async function _test_publishBundleVersion_stops_when_the_bundle_moved(movingRepo)
{
    const {repo, done} = await movingRepo((n, repo) => { repo.commit = 'c2'; repo.bundle = 'bX'; });
    if (repo.written || !/^BundleMoved/.test(done.message))
        throw new Error(JSON.stringify({ repo, done: String(done) }));
    return 'ok';
};
const _1d3t3j = function _listBundleVersions(URLSearchParams)
{
    return async ({session, xrpc, did, rkey, limit = 100, reverse = true} = {}) => {
        // List com.lopecode.bundle.version snapshots for one bundle.
        // Snapshots use rkey `<bundleRkey>--<tid>`. reverse=true (default)
        // returns newest first.
        //
        // session is optional — pass `did` to view another user's history;
        // pass `session` to read your own without exposing the did.
        const repo = did || session?.did;
        if (!repo)
            throw new Error('listBundleVersions requires { did } or { session }');
        if (!rkey || typeof rkey !== 'string')
            throw new Error('listBundleVersions requires { rkey: string }');
        if (typeof xrpc !== 'function')
            throw new Error('listBundleVersions requires { xrpc }');
        // rkeyStart/rkeyEnd would scope this to one bundle in a single
        // roundtrip, but bsky.network PDSes ignore them (observed 2026-08-25:
        // the range query returned other bundles' snapshots), so page the
        // collection and filter by the `<rkey>--` prefix client-side.
        const prefix = `${ rkey }--`;
        const mine = [];
        let cursor = null;
        for (let page = 0; page < 50; page++) {
            const q = new URLSearchParams({
                repo,
                collection: 'com.lopecode.bundle.version',
                limit: '100',
                ...cursor ? { cursor } : {}
            });
            const r = await xrpc(session, `com.atproto.repo.listRecords?${ q }`, { method: 'GET' });
            if (!r.ok)
                throw new Error(`listRecords com.lopecode.bundle.version ${ r.status }: ${ await r.text() }`);
            const data = await r.json();
            for (const rec of data.records || []) {
                const rk = String(rec.uri).split('/').pop();
                if (rk.startsWith(prefix))
                    mine.push(rec);
            }
            cursor = data.cursor;
            if (!cursor)
                break;
        }
        // Snapshot rkeys are `<rkey>--<tid>` and TIDs sort lexicographically
        // by creation time, so rkey order IS version order.
        mine.sort((a, b) => String(a.uri) < String(b.uri) ? -1 : 1);
        if (reverse)
            mine.reverse();
        return mine.slice(0, limit);
    };
};
const _1ajlyxt = function _extractFiles(DOMParser,decodeBase64,textBytes,utils){return(
async html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const scripts = doc.querySelectorAll('script[data-mime][id]');
    const files = [];
    for (const el of scripts) {
        const id = el.getAttribute('id');
        const mime = el.getAttribute('data-mime');
        const encoding = (el.getAttribute('data-encoding') || 'text').toLowerCase();
        const body = el.textContent || '';
        const bytes = encoding === 'base64' ? decodeBase64(body) : textBytes(body);
        const cid = await utils.computeCid(bytes);
        files.push({
            id,
            mime,
            encoding,
            bytes,
            size: bytes.length,
            cid
        });
    }
    // The exporter-3 prerender wrapper travels as its raw source bytes: DOM serialisation differs between browsers
    // and CI (Chrome writes <path></path>, linkedom <path />), while the page's own wrapper text is the same in both.
    if (!files.some(f => f.id === 'prerender.html')) {
        const closeScript = '</scr' + 'ipt>';
        const spans = [];
        for (let i = 0; ;) {
            const at = html.indexOf('<script', i);
            if (at === -1)
                break;
            const comment = html.indexOf('<!--', i);
            if (comment !== -1 && comment < at) {
                const closes = html.indexOf('-->', comment + 4);
                if (closes === -1)
                    break;
                i = closes + 3;
                continue;
            }
            const gt = html.indexOf('>', at);
            if (gt === -1)
                break;
            const close = html.indexOf(closeScript, gt);
            const end = close === -1 ? html.length : close + closeScript.length;
            const m = /^<script\s+id="([^"]+)"/.exec(html.slice(at, gt + 1));
            if (m)
                spans.push({
                    id: m[1],
                    start: at,
                    end
                });
            i = end;
        }
        const startTag = '<style id="lope-prerender-style">';
        let at = -1;
        for (let j = html.indexOf(startTag); j >= 0; j = html.indexOf(startTag, j + 1)) {
            if (!spans.some(s => j > s.start && j < s.end)) {
                at = j;
                break;
            }
        }
        const cleanup = at === -1 ? null : spans.find(s => s.id === 'lope-prerender-cleanup' && s.start > at);
        const divAt = at === -1 ? -1 : html.indexOf('<div id="lope-prerender"', at);
        if (at !== -1 && cleanup && divAt !== -1 && divAt < cleanup.start) {
            const id = 'prerender.html';
            const mime = 'text/html';
            const encoding = 'text';
            const bytes = textBytes(html.slice(at, cleanup.end));
            const cid = await utils.computeCid(bytes);
            files.push({
                id,
                mime,
                encoding,
                bytes,
                size: bytes.length,
                cid
            });
        }
    }
    return files;
}
)};
const _prtst2 = function _test_extractFiles_carries_prerender_raw_source_bytes(extractFiles){return(
async () => {
    const end = '</scr' + 'ipt>';
    const wrapper = `<style id="lope-prerender-style">\ntheme\n</style>\n<div id="lope-prerender"><svg><path d="M0 0" /></svg></div>\n<script id="lope-prerender-cleanup">clean()${ end }`;
    const html = `<html><body>\n${ wrapper }\n<script id="@t/a" type="text/plain" data-mime="application/javascript">a${ end }\n</body></html>`;
    const files = await extractFiles(html);
    const pre = files.find(f => f.id === 'prerender.html');
    if (!pre)
        throw new Error('no prerender.html entry');
    if (pre.mime !== 'text/html' || pre.encoding !== 'text')
        throw new Error(`wrong mime or encoding: ${ pre.mime } ${ pre.encoding }`);
    const text = new TextDecoder().decode(pre.bytes);
    if (text !== wrapper)
        throw new Error(`wrapper not raw source: ${ JSON.stringify(text) }`);
    if (!text.includes('<path d="M0 0" />'))
        throw new Error('SVG path not raw source bytes');
    const phantom = `<html><body><script id="@t/a" type="text/plain" data-mime="application/javascript">const s = '<style id="lope-prerender-style">';${ end }</body></html>`;
    if ((await extractFiles(phantom)).some(f => f.id === 'prerender.html'))
        throw new Error('phantom wrapper inside a script block');
    return 'ok';
}
)};
const _didhost = function _didHost(){return(
did => {
    // The render worker routes on `did-<method>-<id>.lopecode.com`; the host
    // regexes forbid `.`, so did:web cannot be expressed here.
    const s = String(did || '');
    if (!/^did:[a-z]+:[^/]+$/.test(s))
        throw new Error(`didHost expects a did:method:id, got ${ JSON.stringify(did) }`);
    return `${ s.replace(/:/g, '-') }.lopecode.com`;
}
)};
const _11hp8p6 = function _lopeTokens(){return(
{
    paper: '#f5efe5',
    paperWarm: '#efe7d8',
    paperDeep: '#e8dec9',
    ink: '#1a1814',
    inkSoft: '#3a342b',
    inkMute: '#7a6f5e',
    inkFaint: '#b6aa92',
    rule: '#d8cdb4',
    ruleSoft: '#e3d9c3',
    accent: '#c54f2b',
    accentSoft: '#e8a991',
    accentBg: '#f5d9cc',
    ok: '#3f7a3a',
    warn: '#b88017',
    link: '#1f4fb0',
    serif: '"Source Serif 4", "Source Serif Pro", "Iowan Old Style", Georgia, serif',
    sans: '"Inter Tight", "Helvetica Neue", Helvetica, Arial, sans-serif',
    mono: '"JetBrains Mono", "Berkeley Mono", "IBM Plex Mono", ui-monospace, "SF Mono", monospace'
}
)};
const _rsiblob = function _resolveImageBytes(fetch,atob,Blob,Uint8Array){return(
async src => {
    // Resolve an og:image src to a Blob (mime + bytes), or null. Pure for the
    // data: path (deterministic decode), does I/O for the http(s) path. Image
    // data: URLs are always base64; a non-base64 data: URL returns null. A
    // failed/CORS fetch returns null. Not a bundle file — the caller uploadBlobs
    // the result as the standalone cover blob.
    try {
        if (!src)
            return null;
        if (src.startsWith('data:')) {
            const comma = src.indexOf(',');
            if (comma < 0)
                return null;
            const meta = src.slice(5, comma);
            if (!/;base64/i.test(meta))
                return null;
            const mime = meta.split(';')[0] || 'image/png';
            const bin = atob(src.slice(comma + 1));
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++)
                bytes[i] = bin.charCodeAt(i);
            return new Blob([bytes], { type: mime });
        }
        const r = await fetch(src);
        if (!r.ok)
            return null;
        return new Blob([await r.arrayBuffer()], { type: r.headers.get('content-type') || 'image/png' });
    } catch {
        return null;
    }
}
)};

const _xtcard2 = function _extractCard(DOMParser,headMeta) {return(
html => {
    // Card metadata from the source HTML head — the file is the authority, the
    // atproto records mirror it. exportToHTML bakes the head from the live page,
    // so a live-editor export carries it too. The poster is NOT a bundle file:
    // it lives in a com.lopecode.media record and og:image names it by URL.
    try {
        return headMeta.read(new DOMParser().parseFromString(html, 'text/html'));
    } catch {
        return { title: null, description: null, coverSrc: null, videoSrc: null, videoType: null };
    }
})
};
const _hdmeta = function _headMeta(DOMParser) {return(
{
    // The two directions on a notebook's <head>. Everything card-shaped lives
    // there — <title>, description, og:title/description/image/video — and the
    // records are filled by reading it back after a write, never from the form
    // directly. `doc` is the live `document` when publishing this runtime, or a
    // DOMParser document when publishing a dropped or forked file.
    read(doc) {
        const content = sel => doc.querySelector(sel)?.getAttribute('content')?.trim() || null;
        const description = content('meta[property="og:description"]') || content('meta[name="description"]');
        return {
            title: doc.querySelector('title')?.textContent?.trim() || null,
            description: description ? description.slice(0, 2000) : null,
            coverSrc: content('meta[property="og:image"]'),
            videoSrc: content('meta[property="og:video"]'),
            videoType: content('meta[property="og:video:type"]')
        };
    },
    write(doc, {title, description, coverSrc, videoSrc, videoType} = {}) {
        const head = doc.head || doc.querySelector('head');
        if (!head)
            throw new Error('headMeta.write: document has no <head>');
        // A null/empty value removes the tag rather than writing an empty one,
        // so the head can never claim a value the records do not have.
        const setMeta = (attr, key, value) => {
            let el = head.querySelector(`meta[${ attr }="${ key }"]`);
            if (value == null || value === '') {
                if (el)
                    el.remove();
                return;
            }
            if (!el) {
                el = doc.createElement('meta');
                el.setAttribute(attr, key);
                head.appendChild(el);
            }
            el.setAttribute('content', String(value));
        };
        const t = title == null ? null : String(title).trim();
        if (t) {
            let el = head.querySelector('title');
            if (!el) {
                el = doc.createElement('title');
                head.appendChild(el);
            }
            el.textContent = t;
        }
        setMeta('property', 'og:title', t);
        setMeta('name', 'description', description);
        setMeta('property', 'og:description', description);
        setMeta('property', 'og:image', coverSrc);
        setMeta('property', 'og:video', videoSrc);
        setMeta('property', 'og:video:type', videoSrc ? videoType || 'video/mp4' : null);
        return doc;
    },
    // Parse, patch, serialise — the dropped/forked-file half of write().
    patchHtml(html, values) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        this.write(doc, values);
        return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
    }
})
};
const _mprxy = function _mediaProxy() {return(
{
    // The media proxy renders com.lopecode.media records as plain URLs, which is
    // what og:image and og:video hold. The rkey IS the poster blob's CID, so one
    // of these URLs is a serialised blob ref: parse it, getRecord, and the blob
    // objects come back for verbatim reuse — no re-upload, no CORS fetch.
    origin: 'https://images.lopecode.com',
    posterUrl(did, rkey) {
        return `${ this.origin }/${ did }/${ rkey }`;
    },
    videoUrl(did, rkey) {
        return `${ this.origin }/${ did }/${ rkey }/video`;
    },
    parse(url) {
        const m = String(url || '').trim().match(/^https?:\/\/images\.lopecode\.com\/([^/?#]+)\/([^/?#]+)(?:\/(video))?\/?(?:[?#].*)?$/);
        if (!m)
            return null;
        const did = decodeURIComponent(m[1]);
        if (!/^did:[a-z]+:.+$/.test(did))
            return null;
        return {
            did,
            rkey: m[2],
            video: m[3] === 'video'
        };
    }
})
};
const _pubmed = function _publishMedia(utils,mediaProxy,knownCidsFromPds) {return(
async ({session, xrpc, poster, video = null, alt = null, sourceId = null, createdAt = null, knownCids = null, ensureScopes = null} = {}) => {
    // Write one com.lopecode.media record: a required poster blob and an
    // optional video blob. rkey = the poster blob's CID, so the proxy URL is
    // known as soon as the bytes are — before, and independently of, any bundle
    // publish. That decoupling is the point: it is what lets the URL be written
    // into the notebook <head> at export time.
    //
    // `poster` is {bytes, mime, width?, height?} to upload, or {blob} to reuse a
    // blob object already in the repo (e.g. read back off an existing record).
    // Blobs whose CID is already in the repo's blob set are not re-uploaded.
    const MAX_POSTER_BYTES = 1000000;
    const MAX_VIDEO_BYTES = 5000000;
    if (!session || typeof xrpc !== 'function')
        throw new Error('publishMedia requires { session, xrpc } from @tomlarkworthy/at-login');
    if (!poster || !poster.blob && !poster.bytes?.length)
        throw new Error('publishMedia requires { poster: { bytes, mime } } or { poster: { blob } }');
    if (poster.bytes) {
        if (!/^image\//.test(poster.mime || ''))
            throw new Error(`publishMedia poster must be image/*, got ${ JSON.stringify(poster.mime) }`);
        if (poster.bytes.length > MAX_POSTER_BYTES)
            throw new Error(`poster is ${ poster.bytes.length } bytes — the lexicon caps it at ${ MAX_POSTER_BYTES }`);
    }
    if (video?.bytes) {
        if (!/^video\//.test(video.mime || ''))
            throw new Error(`publishMedia video must be video/*, got ${ JSON.stringify(video.mime) }`);
        if (video.bytes.length > MAX_VIDEO_BYTES)
            throw new Error(`video is ${ video.bytes.length } bytes — the lexicon caps it at ${ MAX_VIDEO_BYTES }`);
    }
    if (typeof ensureScopes === 'function') {
        const fresh = await ensureScopes(['repo:com.lopecode.media']);
        if (fresh)
            session = fresh;
    }
    // com.atproto.sync.listBlobs is the authoritative set; the localStorage
    // cache is only a per-device shortcut, so a caller mid-publish passes its
    // own Set and a standalone call asks the PDS.
    const known = knownCids || await knownCidsFromPds({ pds: session.pds, did: session.did });
    const put = async ({bytes, mime, blob}) => {
        if (blob)
            return blob;
        const cid = await utils.computeCid(bytes);
        if (known.has(cid))
            return {
                $type: 'blob',
                ref: { $link: cid },
                mimeType: mime,
                size: bytes.length
            };
        const r = await xrpc(session, 'com.atproto.repo.uploadBlob', {
            method: 'POST',
            headers: { 'content-type': mime },
            body: bytes
        });
        if (!r.ok)
            throw new Error(`uploadBlob ${ mime } ${ r.status }: ${ await r.text() }`);
        known.add(cid);
        return (await r.json()).blob;
    };
    const posterBlob = await put(poster);
    const videoBlob = video ? await put(video) : null;
    const rkey = posterBlob?.ref?.$link;
    if (!rkey)
        throw new Error('publishMedia: poster blob has no ref.$link to key the record by');
    const record = {
        $type: 'com.lopecode.media',
        poster: posterBlob,
        ...videoBlob ? { video: videoBlob } : {},
        ...alt ? { alt: String(alt).slice(0, 2000) } : {},
        ...Number.isFinite(poster.width) ? { width: Math.round(poster.width) } : {},
        ...Number.isFinite(poster.height) ? { height: Math.round(poster.height) } : {},
        ...sourceId ? { sourceId: String(sourceId) } : {},
        createdAt: createdAt || new Date().toISOString()
    };
    const r = await xrpc(session, 'com.atproto.repo.putRecord', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            repo: session.did,
            collection: 'com.lopecode.media',
            rkey,
            record
        })
    });
    if (!r.ok)
        throw new Error(`putRecord com.lopecode.media/${ rkey } ${ r.status }: ${ await r.text() }`);
    utils.saveKnownCids(session.did, known);
    return {
        did: session.did,
        rkey,
        uri: `at://${ session.did }/com.lopecode.media/${ rkey }`,
        posterUrl: mediaProxy.posterUrl(session.did, rkey),
        videoUrl: videoBlob ? mediaProxy.videoUrl(session.did, rkey) : null,
        poster: posterBlob,
        video: videoBlob,
        value: record
    };
})
};
const _getmed = function _getMedia(mediaProxy) {return(
async ({session, xrpc, url} = {}) => {
    // Read a com.lopecode.media record back from one of its proxy URLs. Returns
    // null when the URL is not a proxy URL or the record is unreadable (a repo
    // this PDS does not host, say) — the caller then falls back to fetching the
    // image bytes and uploading them.
    const loc = mediaProxy.parse(url);
    if (!loc || typeof xrpc !== 'function' || !session)
        return null;
    const r = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(loc.did) }&collection=com.lopecode.media&rkey=${ encodeURIComponent(loc.rkey) }`, { method: 'GET' });
    if (!r.ok)
        return null;
    const value = (await r.json()).value;
    if (!value?.poster)
        return null;
    return {
        did: loc.did,
        rkey: loc.rkey,
        uri: `at://${ loc.did }/com.lopecode.media/${ loc.rkey }`,
        posterUrl: mediaProxy.posterUrl(loc.did, loc.rkey),
        videoUrl: value.video ? mediaProxy.videoUrl(loc.did, loc.rkey) : null,
        poster: value.poster,
        video: value.video || null,
        value
    };
})
};
const _kcidpds = function _knownCidsFromPds(fetch,URLSearchParams) {return(
async ({ pds, did, maxPages = 50 } = {}) => {
    // The authoritative CID set: com.atproto.sync.listBlobs is public and fast
    // (~600 CIDs in under a second). The localStorage cache is a per-device
    // optimization; a fresh device or CI seeds from this instead.
    const known = new Set();
    let cursor = null;
    for (let page = 0; page < maxPages; page++) {
        const q = new URLSearchParams({ did, limit: '1000', ...cursor ? { cursor } : {} });
        const r = await fetch(`${ pds }/xrpc/com.atproto.sync.listBlobs?${ q }`);
        if (!r.ok)
            break;
        const data = await r.json();
        for (const c of data.cids || [])
            known.add(String(c));
        cursor = data.cursor;
        if (!cursor || !(data.cids || []).length)
            break;
    }
    return known;
})
};
const _ntfyupd = function _notifyOfUpdate(fetch) {return(
async uri => {
    // Contrail indexes within seconds instead of waiting for the 60s jetstream
    // cron. Best-effort — never blocks or fails a publish.
    try {
        const r = await fetch('https://contrail.lopecode.com/xrpc/com.lopecode.notifyOfUpdate', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ uri })
        });
        return r.status;
    } catch {
        return null;
    }
})
};
const _pubbndl = function _publishBundle(utils,publishBundleVersion) {return(
async ({
    session,
    xrpc,
    ensureScopes = null,
    files,
    title,
    rkey = utils.slugifyTitle(title),
    prior = undefined,
    knownCids = null,
    createdAt = null,
    description = null,
    coverImage = null,
    bskyPostUri = null,
    stdDocUri = null,
    onProgress = () => {
    }
} = {}) => {
    // The headless publish entry point: uploads the file table and writes the
    // bundle record (+ version snapshot when a prior exists). The widget's
    // onPublish and CI's atproto-publish.ts both call this; sidecar records
    // (standard.site, bsky post) remain the caller's job.
    if (!session || typeof xrpc !== 'function')
        throw new Error('publishBundle requires { session, xrpc }');
    if (!Array.isArray(files) || files.length === 0)
        throw new Error('publishBundle requires files from extractFiles(html)');
    // prior === undefined → look it up; null → caller knows there is none.
    if (prior === undefined) {
        const gr = await xrpc(session, `com.atproto.repo.getRecord?repo=${ encodeURIComponent(session.did) }&collection=com.lopecode.bundle&rkey=${ encodeURIComponent(rkey) }`, { method: 'GET' });
        if (gr.ok) {
            const got = await gr.json();
            prior = { cid: got.cid, value: got.value };
        } else {
            prior = null;
        }
    }
    const known = knownCids || utils.knownCids(session.did);
    // Sidecar bindings persist across republishes that don't rewrite them.
    const finalBskyPostUri = bskyPostUri || prior?.value?.bskyPostUri || null;
    const finalStdDocUri = stdDocUri || prior?.value?.stdDocUri || null;
    // The CID cache is best-effort: a cached blob can be GC'd by the PDS.
    // Trust it once; on BlobNotFound force-reupload everything and retry.
    const force = new Set();
    for (let attempt = 0; attempt < 2; attempt++) {
        let uploaded = 0, skipped = 0, done = 0;
        const blobRefs = new Array(files.length);
        const pending = [];
        files.forEach((f, i) => {
            if (!force.has(f.cid) && known.has(f.cid)) {
                blobRefs[i] = {
                    $type: 'blob',
                    ref: { $link: f.cid },
                    mimeType: f.mime,
                    size: f.size
                };
                skipped++;
            } else
                pending.push(i);
        });
        // A 429, 5xx or dropped connection pauses every worker until resumeAt, then retries.
        // The wait is the PDS's Retry-After / ratelimit-reset when given, else ~1,2,4,8,16s with jitter.
        let resumeAt = 0;
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const upload = async i => {
            const f = files[i];
            let r;
            for (let attempt = 1;; attempt++) {
                const wait = resumeAt - Date.now();
                if (wait > 0)
                    await sleep(wait);
                let err = null;
                r = null;
                try {
                    r = await xrpc(session, 'com.atproto.repo.uploadBlob', {
                        method: 'POST',
                        headers: { 'content-type': f.mime },
                        body: f.bytes
                    });
                } catch (e) {
                    err = e;
                }
                const transient = err || r.status === 429 || r.status >= 500;
                if (!transient || attempt >= 6)
                    break;
                const after = r?.headers?.get('retry-after');
                const reset = r?.headers?.get('ratelimit-reset');
                const ms = after && isFinite(after) ? after * 1000 : reset && isFinite(reset) ? reset * 1000 - Date.now() : 1000 * 2 ** (attempt - 1) * (0.75 + Math.random() / 2);
                resumeAt = Math.max(resumeAt, Date.now() + Math.min(Math.max(ms, 500), 60000));
                onProgress(`${ err ? 'connection dropped' : `PDS busy (${ r.status })` } \u00b7 retrying in ${ Math.ceil((resumeAt - Date.now()) / 1000) }s\u2026`);
            }
            if (!r)
                throw new Error(`uploadBlob ${ f.id } \u2192 connection failed`);
            if (!r.ok)
                throw new Error(`uploadBlob ${ f.id } \u2192 ${ r.status }: ${ await r.text() }`);
            blobRefs[i] = (await r.json()).blob;
            known.add(f.cid);
            uploaded++;
            onProgress(`uploading ${ ++done }/${ pending.length } \u00b7 ${ f.id }`);
        };
        // Uploads are latency-bound, so run UPLOAD_CONCURRENCY at once. The first goes alone:
        // xrpc refreshes an expired token per request, and parallel refreshes would race.
        const UPLOAD_CONCURRENCY = 6;
        if (pending.length)
            await upload(pending[0]);
        let next = 1;
        await Promise.all(Array.from({ length: Math.min(UPLOAD_CONCURRENCY, pending.length - 1) }, async () => {
            while (next < pending.length)
                await upload(pending[next++]);
        }));
        const filesTable = files.map((f, i) => ({
            id: f.id,
            encoding: f.encoding,
            blob: blobRefs[i]
        }));
        onProgress(prior ? 'snapshot + update\u2026' : 'writing record\u2026');
        const record = {
            $type: 'com.lopecode.bundle',
            title,
            files: filesTable,
            createdAt: createdAt || new Date().toISOString(),
            ...description ? { description } : {},
            ...coverImage ? { coverImage } : {},
            ...finalBskyPostUri ? { bskyPostUri: finalBskyPostUri } : {},
            ...finalStdDocUri ? { stdDocUri: finalStdDocUri } : {}
        };
        try {
            const result = await publishBundleVersion({
                session,
                xrpc,
                rkey,
                newRecord: record,
                prior,
                ensureScopes
            });
            return {
                ...result,
                rkey,
                uploaded,
                skipped,
                record,
                prior,
                knownCids: known
            };
        } catch (e) {
            if (attempt === 0 && /BlobNotFound|Could not find blob/i.test(e.message || String(e))) {
                onProgress('PDS lost a blob \u2014 re-uploading\u2026');
                for (const f of files) {
                    known.delete(f.cid);
                    force.add(f.cid);
                }
                continue;
            }
            throw e;
        }
    }
})
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/at-login", async () => runtime.module((await import("/@tomlarkworthy/at-login.js?v=4")).default));  
  main.define("module @tomlarkworthy/atproto", async () => runtime.module((await import("/@tomlarkworthy/atproto.js?v=4")).default));  
  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));  
  main.define("module @mbostock/safe-local-storage", async () => runtime.module((await import("/@mbostock/safe-local-storage.js?v=4")).default));  
  $def("_mhr6o6", "publishWidget", ["publisher","currentSession","xrpc","notebook_title","loginWidget"], _mhr6o6);  
  $def("_11omwb6", null, ["md"], _11omwb6);  
  $def("_1iduepw", "publisher", ["lopeTokens","notebook_title","exportToHTML","globalThis","utils","extractFiles","extractCard","resolveImageBytes","publishBundle","ensureScopes","currentSession","xrpc","loginWidget","publishToStdSite","publishStdPub","publishStdDoc","notifyOfUpdate","didHost","headMeta","mediaProxy","publishMedia","getMedia","mutable currentSession"], _1iduepw);
  $def("_rsiblob", "resolveImageBytes", ["fetch","atob","Blob","Uint8Array"], _rsiblob);
  $def("_atwfix", "tinyPublish", ["publisher"], _atwfix);  
  $def("_atwtst1", "test_publisher_writes_nothing_when_the_permission_is_refused", ["tinyPublish"], _atwtst1);  
  $def("_atwtst2", "test_publisher_writes_with_the_permission_and_ends_it", ["tinyPublish"], _atwtst2);  
  $def("_atwtst3", "test_publisher_can_stop_waiting_for_the_permission", ["tinyPublish"], _atwtst3);  
  $def("_1hpecn1", null, ["md"], _1hpecn1);  
  $def("_1is17n9", "deleteBundle", [], _1is17n9);  
  $def("_delcasc", "deleteBundleCascade", ["URLSearchParams"], _delcasc);
  $def("_adoptxr", "adoptLegacyCrossRefs", ["URLSearchParams"], _adoptxr);
  $def("_3i591w", "getStdPub", [], _3i591w);  
  $def("_17z95h0", "publishStdPub", [], _17z95h0);  
  $def("_1wmzsvv", "getStdDoc", [], _1wmzsvv);  
  $def("_1erepsl", "publishStdDoc", [], _1erepsl);  
  $def("_87a353", "unpublishStdDoc", [], _87a353);  
  $def("_a509v3", "publishToStdSite", [], _a509v3);  
  $def("_5b8msq", "utils", ["safeStorage"], _5b8msq);  
  $def("_oivp5h", "publishBundleVersion", ["URLSearchParams","utils"], _oivp5h);  
  $def("_atwswp0", "movingRepo", ["publishBundleVersion"], _atwswp0);  
  $def("_atwswp1", "test_publishBundleVersion_retries_over_an_unrelated_write", ["movingRepo"], _atwswp1);  
  $def("_atwswp2", "test_publishBundleVersion_stops_when_the_bundle_moved", ["movingRepo"], _atwswp2);  
  $def("_1d3t3j", "listBundleVersions", ["URLSearchParams"], _1d3t3j);  
  $def("_1ajlyxt", "extractFiles", ["DOMParser","decodeBase64","textBytes","utils"], _1ajlyxt);
  $def("_prtst2", "test_extractFiles_carries_prerender_raw_source_bytes", ["extractFiles"], _prtst2);
  $def("_xtcard2", "extractCard", ["DOMParser","headMeta"], _xtcard2);
  $def("_hdmeta", "headMeta", ["DOMParser"], _hdmeta);
  $def("_mprxy", "mediaProxy", [], _mprxy);
  $def("_pubmed", "publishMedia", ["utils","mediaProxy","knownCidsFromPds"], _pubmed);
  $def("_getmed", "getMedia", ["mediaProxy"], _getmed);
  $def("_kcidpds", "knownCidsFromPds", ["fetch","URLSearchParams"], _kcidpds);
  $def("_pubbndl", "publishBundle", ["utils","publishBundleVersion"], _pubbndl);
  $def("_ntfyupd", "notifyOfUpdate", ["fetch"], _ntfyupd);  
  $def("_didhost", "didHost", [], _didhost);
  $def("_11hp8p6", "lopeTokens", [], _11hp8p6);  
  main.define("loginWidget", ["module @tomlarkworthy/at-login", "@variable"], (_, v) => v.import("loginWidget", _));  
  main.define("currentSession", ["module @tomlarkworthy/at-login", "@variable"], (_, v) => v.import("currentSession", _));
  main.define("mutable currentSession", ["module @tomlarkworthy/at-login", "@variable"], (_, v) => v.import("mutable currentSession", _));
  main.define("xrpc", ["module @tomlarkworthy/at-login", "@variable"], (_, v) => v.import("xrpc", _));  
  main.define("ensureScopes", ["module @tomlarkworthy/at-login", "@variable"], (_, v) => v.import("ensureScopes", _));  
  main.define("decodeBase64", ["module @tomlarkworthy/atproto", "@variable"], (_, v) => v.import("decodeBase64", _));  
  main.define("textBytes", ["module @tomlarkworthy/atproto", "@variable"], (_, v) => v.import("textBytes", _));  
  main.define("exportToHTML", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("exportToHTML", _));  
  main.define("notebook_title", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("notebook_title", _));  
  main.define("safeStorage", ["module @mbostock/safe-local-storage", "@variable"], (_, v) => v.import("localStorage", "safeStorage", _));
  return main;
}
