const _1bqkaa9 = function _cc_chat(cc_ws,cc_messages,Event,$0,cc_activity,md,Node,cc_status,cc_switchboardListener)
{
    // Referenced so the switchboard listener runs wherever the chat does: lopepage-2's background jobs observe
    // cc_chat, and pairing is a main in 17 of 252 notebooks (2026-09-29).
    void cc_switchboardListener;
    var statusColors = {
        connected: '#22c55e',
        connecting: '#f59e0b',
        pairing: '#f59e0b',
        disconnected: '#ef4444'
    };
    function renderConnect() {
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;justify-content:center;align-items:center;padding:16px;';
        var tokenInput = document.createElement('input');
        tokenInput.type = 'text';
        tokenInput.placeholder = 'LOPE-XXXX';
        tokenInput.style.cssText = 'font-family:var(--monospace, monospace);font-size:16px;padding:8px 12px;border:2px solid var(--theme-foreground-faint);border-radius:6px;width:140px;text-transform:uppercase;letter-spacing:2px;background:var(--theme-background-a);color:var(--theme-foreground);';
        var connectBtn = document.createElement('button');
        connectBtn.textContent = 'Connect';
        connectBtn.style.cssText = 'padding:8px 20px;background:var(--theme-foreground);color:var(--theme-background-a);border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:500;';
        connectBtn.onclick = function () {
            var token = tokenInput.value.trim();
            if (token)
                cc_ws.connect(token);
        };
        tokenInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter')
                connectBtn.click();
        });
        row.append(tokenInput, connectBtn);
        var guide = document.createElement('details');
        guide.style.cssText = 'padding:0 16px 16px;font-size:13px;color:var(--theme-foreground);';
        guide.innerHTML = '<summary style="cursor:pointer;font-weight:600;font-size:14px;">Setup guide</summary>' + '<ol style="margin:8px 0 0;padding-left:20px;line-height:1.8;">' + '<li>In Claude Code, install the plugin:<br>' + '<code style=\"background:var(--theme-background-alt);padding:2px 6px;border-radius:3px;font-size:12px;overflow-wrap:anywhere;\">/plugin marketplace add tomlarkworthy/lopecode-plugin</code><br>' + '<code style=\"background:var(--theme-background-alt);padding:2px 6px;border-radius:3px;font-size:12px;overflow-wrap:anywhere;\">/plugin install lopecode-channel@lopecode-plugins</code></li>' + '<li>Restart Claude Code with the channel enabled:<br>' + '<code style=\"background:var(--theme-background-alt);padding:2px 6px;border-radius:3px;font-size:12px;overflow-wrap:anywhere;\">claude --dangerously-load-development-channels plugin:lopecode-channel@lopecode-plugins</code><br>' + '<span style="opacity:0.75;">Without this flag Claude can still drive the notebook, but this chat box reaches nobody.</span></li>' + '<li>Ask Claude for a pairing token, then paste it above</li>' + '</ol>' + '<div style="margin-top:10px;opacity:0.75;">From npm instead of the plugin: ' + '<code style=\"background:var(--theme-background-alt);padding:2px 6px;border-radius:3px;font-size:12px;overflow-wrap:anywhere;\">claude mcp add lopecode -- npx -y @lopecode/channel</code>, then start with ' + '<code style=\"background:var(--theme-background-alt);padding:2px 6px;border-radius:3px;font-size:12px;overflow-wrap:anywhere;\">--dangerously-load-development-channels server:lopecode</code>.</div>';
        var container = document.createElement('div');
        container.append(row, guide);
        return container;
    }
    function renderChat() {
        var messagesDiv = document.createElement('div');
        messagesDiv.className = 'cc-messages';
        messagesDiv.style.cssText = 'flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;';
        var pendingAttachments = [];
        var attachmentsDiv = document.createElement('div');
        attachmentsDiv.className = 'cc-attachments';
        attachmentsDiv.style.cssText = 'display:none;padding:4px 12px;gap:6px;flex-wrap:wrap;border-top:1px solid var(--theme-foreground-faint);';
        function updateAttachmentsUI() {
            attachmentsDiv.innerHTML = '';
            if (pendingAttachments.length === 0) {
                attachmentsDiv.style.display = 'none';
                return;
            }
            attachmentsDiv.style.display = 'flex';
            for (var i = 0; i < pendingAttachments.length; i++) {
                (function (idx) {
                    var att = pendingAttachments[idx];
                    var thumb = document.createElement('div');
                    thumb.style.cssText = 'position:relative;display:inline-block;';
                    var img = document.createElement('img');
                    img.src = att.dataUrl;
                    img.style.cssText = 'height:48px;border-radius:6px;border:1px solid var(--theme-foreground-faint);';
                    var removeBtn = document.createElement('button');
                    removeBtn.textContent = '\xD7';
                    removeBtn.style.cssText = 'position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;border:none;background:#ef4444;color:white;font-size:11px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;';
                    removeBtn.onclick = function () {
                        pendingAttachments.splice(idx, 1);
                        updateAttachmentsUI();
                    };
                    thumb.append(img, removeBtn);
                    attachmentsDiv.appendChild(thumb);
                }(i));
            }
        }
        var textarea = document.createElement('textarea');
        textarea.className = 'cc-input';
        textarea.placeholder = 'Message Claude... (paste screenshots here)';
        textarea.rows = 2;
        textarea.style.cssText = 'width:100%;box-sizing:border-box;resize:none;border:1px solid var(--theme-foreground-faint);border-radius:8px;padding:10px 12px;font-family:inherit;font-size:14px;outline:none;background:var(--theme-background-a);color:var(--theme-foreground);';
        textarea.addEventListener('paste', function (e) {
            var items = e.clipboardData && e.clipboardData.items;
            if (!items)
                return;
            for (var i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image/') === 0) {
                    e.preventDefault();
                    var file = items[i].getAsFile();
                    if (!file)
                        continue;
                    var reader = new FileReader();
                    reader.onload = function (ev) {
                        pendingAttachments.push({
                            dataUrl: ev.target.result,
                            name: 'screenshot-' + Date.now() + '.png',
                            type: file.type
                        });
                        updateAttachmentsUI();
                    };
                    reader.readAsDataURL(file);
                    break;
                }
            }
        });
        var sendBtn = document.createElement('button');
        sendBtn.textContent = 'Send';
        sendBtn.style.cssText = 'padding:8px 16px;background:var(--theme-foreground);color:var(--theme-background-a);border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;margin-left:auto;';
        function sendMessage() {
            var text = textarea.value.trim();
            if (!text && pendingAttachments.length === 0 || !cc_ws.ws)
                return;
            var attachments = pendingAttachments.slice();
            var msgContent = text || (attachments.length > 0 ? '(screenshot)' : '');
            var msgs = cc_messages.value.concat([{
                    role: 'user',
                    content: msgContent,
                    attachments: attachments.length > 0 ? attachments : undefined,
                    timestamp: Date.now()
                }]);
            cc_messages.value = msgs;
            cc_messages.dispatchEvent(new Event('input'));
            var payload = {
                type: 'message',
                content: text || ''
            };
            if (attachments.length > 0) {
                payload.attachments = attachments.map(function (a) {
                    return {
                        dataUrl: a.dataUrl,
                        name: a.name,
                        type: a.type
                    };
                });
            }
            cc_ws.ws.send(JSON.stringify(payload));
            textarea.value = '';
            pendingAttachments = [];
            updateAttachmentsUI();
        }
        sendBtn.onclick = sendMessage;
        textarea.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
        var inputRow = document.createElement('div');
        inputRow.style.cssText = 'display:flex;gap:8px;padding:12px;align-items:flex-end;border-top:1px solid var(--theme-foreground-faint);';
        inputRow.append(textarea, $0, sendBtn);
        // Activity status bar — shows latest Claude activity
        var activityBar = document.createElement('div');
        activityBar.className = 'cc-activity-bar';
        activityBar.style.cssText = 'padding:4px 12px;font-size:11px;font-family:var(--monospace, monospace);color:var(--theme-foreground-muted, #888);background:var(--theme-background-alt, #f8f8f8);border-bottom:1px solid var(--theme-foreground-faint, #eee);min-height:20px;display:flex;align-items:center;gap:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;';
        activityBar.title = 'Click to expand activity log';
        var activityIcon = document.createElement('span');
        activityIcon.textContent = '\u23F3';
        // hourglass
        activityIcon.style.cssText = 'flex-shrink:0;';
        var activityText = document.createElement('span');
        activityText.style.cssText = 'overflow:hidden;text-overflow:ellipsis;flex:1;';
        activityText.textContent = 'Waiting for activity\u2026';
        activityBar.append(activityIcon, activityText);
        // Expandable activity log
        var activityLog = document.createElement('div');
        activityLog.className = 'cc-activity-log';
        activityLog.style.cssText = 'display:none;max-height:120px;overflow-y:auto;padding:4px 12px;font-size:11px;font-family:var(--monospace, monospace);color:var(--theme-foreground-muted, #888);background:var(--theme-background-alt, #f8f8f8);border-bottom:1px solid var(--theme-foreground-faint, #eee);line-height:1.6;';
        activityBar.addEventListener('click', function () {
            activityLog.style.display = activityLog.style.display === 'none' ? 'block' : 'none';
        });
        function updateActivity() {
            var items = cc_activity.value;
            if (items.length === 0)
                return;
            var latest = items[items.length - 1];
            // Update icon based on activity type
            if (latest.tool_name === 'thinking') {
                activityIcon.textContent = '\uD83E\uDDE0';    // brain
            } else if (latest.tool_name === 'text') {
                activityIcon.textContent = '\uD83D\uDCAC';    // speech bubble
            } else {
                activityIcon.textContent = '\uD83D\uDD27';    // wrench
            }
            activityText.textContent = latest.content;
            // Update the log
            activityLog.innerHTML = '';
            for (var a = 0; a < items.length; a++) {
                var logLine = document.createElement('div');
                var ts = new Date(items[a].timestamp);
                var timeStr = ts.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                });
                logLine.textContent = timeStr + ' ' + items[a].content;
                logLine.style.opacity = String(0.5 + 0.5 * (a / items.length));
                activityLog.appendChild(logLine);
            }
            activityLog.scrollTop = activityLog.scrollHeight;
        }
        var container = document.createElement('div');
        container.className = 'cc-chat-view';
        container.style.cssText = 'display:flex;flex-direction:column;height:100%;';
        container.append(activityBar, activityLog, messagesDiv, attachmentsDiv, inputRow);
        function updateMessages() {
            messagesDiv.innerHTML = '';
            var msgs = cc_messages.value;
            var i = 0;
            while (i < msgs.length) {
                var msg = msgs[i];
                if (msg.role === 'tool') {
                    // Skip tool messages in chat — they're shown in the activity bar
                    i++;
                    continue;
                }
                if (msg.role === 'side') {
                    // Side-comment: Claude's CLI text, shown as subtle italic bubble
                    var sideBubble = document.createElement('div');
                    sideBubble.className = 'cc-msg cc-msg-side';
                    sideBubble.style.cssText = 'max-width:85%;padding:8px 14px;border-radius:10px;font-size:13px;line-height:1.5;align-self:flex-start;background:transparent;color:var(--theme-foreground-muted, #888);font-style:italic;border-left:2px solid var(--theme-foreground-faint, #ccc);margin:3px 0;';
                    sideBubble.textContent = msg.content;
                    messagesDiv.appendChild(sideBubble);
                    i++;
                    continue;
                }
                var bubble = document.createElement('div');
                bubble.className = 'cc-msg cc-msg-' + msg.role;
                var isUser = msg.role === 'user';
                bubble.style.cssText = 'max-width:80%;padding:10px 14px;border-radius:12px;font-size:14px;line-height:1.5;' + (isUser ? 'align-self:flex-end;background:var(--theme-foreground);color:var(--theme-background-a);border-bottom-right-radius:4px;' : 'align-self:flex-start;background:var(--theme-background-b);color:var(--theme-foreground);border-bottom-left-radius:4px;');
                if (isUser) {
                    bubble.textContent = msg.content;
                    if (msg.attachments && msg.attachments.length > 0) {
                        var attRow = document.createElement('div');
                        attRow.style.cssText = 'display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;';
                        for (var k = 0; k < msg.attachments.length; k++) {
                            var attImg = document.createElement('img');
                            attImg.src = msg.attachments[k].dataUrl;
                            attImg.style.cssText = 'max-height:80px;border-radius:4px;border:1px solid rgba(255,255,255,0.3);';
                            attRow.appendChild(attImg);
                        }
                        bubble.appendChild(attRow);
                    }
                } else {
                    try {
                        var rendered = md([msg.content]);
                        if (rendered instanceof Node) {
                            bubble.appendChild(rendered);
                        } else {
                            bubble.textContent = msg.content;
                        }
                    } catch (e) {
                        bubble.textContent = msg.content;
                    }
                }
                messagesDiv.appendChild(bubble);
                i++;
            }
            messagesDiv.scrollTop = messagesDiv.scrollHeight;
        }
        updateMessages();
        updateActivity();
        container._updateMessages = updateMessages;
        container._updateActivity = updateActivity;
        return container;
    }
    var isConnected = cc_status.value === 'connected';
    var wrapper = document.createElement('div');
    wrapper.className = 'cc-chat';
    wrapper.style.cssText = 'border:1px solid var(--theme-foreground-faint);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;background:var(--theme-background-a);font-family:inherit;' + (isConnected ? 'height:400px;' : '');
    var statusBar = document.createElement('div');
    statusBar.className = 'cc-status-bar';
    statusBar.style.cssText = 'display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:1px solid var(--theme-foreground-faint);font-size:12px;color:var(--theme-foreground-faint);background:var(--theme-background-b);';
    var statusDot = document.createElement('span');
    statusDot.style.cssText = 'width:8px;height:8px;border-radius:50%;display:inline-block;';
    var statusText = document.createElement('span');
    statusText.className = 'cc-status-text';
    statusBar.append(statusDot, statusText);
    var body = document.createElement('div');
    body.className = 'cc-body';
    body.style.cssText = 'flex:1;overflow:hidden;display:flex;flex-direction:column;';
    wrapper.append(statusBar, body);
    var chatView = null;
    function render() {
        var status = cc_status.value || 'disconnected';
        var connected = status === 'connected';
        statusDot.style.background = statusColors[status] || '#ef4444';
        statusText.textContent = connected ? 'Connected to Claude Code' : status === 'connecting' || status === 'pairing' ? 'Connecting...' : 'Not connected';
        wrapper.style.height = connected ? '400px' : '';
        body.innerHTML = '';
        if (connected) {
            chatView = renderChat();
            body.appendChild(chatView);
        } else {
            chatView = null;
            body.appendChild(renderConnect());
        }
    }
    render();
    var lastStatus = cc_status.value;
    var lastMsgCount = cc_messages.value.length;
    var lastActivityCount = cc_activity.value.length;
    var pollInterval = setInterval(function () {
        if (cc_status.value !== lastStatus) {
            lastStatus = cc_status.value;
            render();
        }
        if (cc_messages.value.length !== lastMsgCount) {
            lastMsgCount = cc_messages.value.length;
            if (chatView && chatView._updateMessages)
                chatView._updateMessages();
        }
        if (cc_activity.value.length !== lastActivityCount) {
            lastActivityCount = cc_activity.value.length;
            if (chatView && chatView._updateActivity)
                chatView._updateActivity();
        }
    }, 200);
    var originalRemove = wrapper.remove.bind(wrapper);
    wrapper.remove = function () {
        clearInterval(pollInterval);
        originalRemove();
    };
    return wrapper;
};
const _3pyde8 = function _fileSyncPanel(htl,$0,$1,$2,syncStatus){return(
htl.html`<div style="display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid var(--theme-foreground-faint);border-radius:6px;font-size:13px;">
  <div style="font-weight:600;">File Sync</div>
  <div>${ $0 }</div>
  <div>${ $1 }</div>
  <div>${ $2 }</div>
  ${ syncStatus }
</div>`
)};
const _89yhhv = function _cc_doc_watches(md){return(
md`### Watched Variables
Live values of variables being observed by Claude Code.`
)};
const _1fzl8do = function _cc_watch_table(Inputs,cc_watches){return(
Inputs.table(cc_watches, {
    columns: [
        'name',
        'module',
        'value',
        'updated'
    ],
    header: {
        name: 'Variable',
        module: 'Module',
        value: 'Value',
        updated: 'Updated'
    },
    layout: 'auto'
})
)};
const _a2a9p5 = function _cc_doc_overview(md){return(
md`## Claude Code Pairing

Bridges a lopecode notebook to Claude Code via WebSocket.

\`\`\`
Claude Code CLI  ←MCP→  Channel Server  ←WS→  This Module (browser)
\`\`\`

**Cell groups** (in dependency order):
1. **UI** — \`cc_chat\` (main interface), \`cc_watch_table\` (variable inspector)
2. **State** — \`cc_config\`, \`cc_notebook_id\`, \`cc_activity\`, \`cc_status\`, \`cc_messages\`, \`cc_watches\`, \`cc_module\`, \`voiceEnabled\`
3. **Module lookup** — \`cc_find_module\` resolves module names via \`runtime.mains\`
4. **Serialization** — \`cc_serialize_value\` (safe value→string for transport)
5. **Variable watcher** — \`cc_watchers\` observes variables, debounces & sends updates
6. **Command handlers** — \`cc_handle_*\` (one per MCP tool)
7. **Command dispatch** — \`cc_command_handlers\` routes action→handler
8. **WebSocket** — \`cc_ws\` manages connect/pair/auto-reconnect and message dispatch
9. **Side effects** — \`cc_change_forwarder\` streams cell edits, \`cc_voice\` optional speech I/O
10. **Imports** — \`currentModules\`, \`exportToHTML\`, \`compile\`, \`history\`, runtime-sdk helpers`
)};
const _rq4lln = function _cc_doc_state(md){return(
md`---
### State cells
Reactive \`Inputs.input()\` cells holding connection state. These are the shared mutable atoms that UI and WebSocket cells read/write.`
)};
const _htme50 = function _cc_config(){return(
{
    port: 8787,
    host: '127.0.0.1'
}
)};
const _3ktj0x = function _cc_notebook_id(location){return(
location.href
)};
const _3d7rcd = function _cc_activity(Inputs){return(
Inputs.input([])
)};
const _1kt3w30 = function _cc_status(Inputs){return(
Inputs.input('disconnected')
)};
const _vs7fhb = function _cc_messages(Inputs){return(
Inputs.input([])
)};
const _15zy1v1 = function _cc_doc_lookup(md){return(
md`---
### Module lookup & serialization
\`cc_find_module\` resolves a module name (e.g. \`"@tomlarkworthy/exporter-3"\`) to a runtime Module object at call time (not reactively): \`runtime.mains\` first, then \`viewof currentModules.value\`, skipping a module outside mains that module-map labels "main". With no name it returns the first main that is not frame chrome. \`cc_serialize_value\` safely converts any runtime value to a truncated string for transport.`
)};
const _1mfsvnj = function _cc_find_module($0){return(
function () {
    var FRAMEWORK_MODULES = new Set([
        'bootloader',
        'builtin',
        '@tomlarkworthy/lopepage',
        '@tomlarkworthy/claude-code-pairing',
        '@tomlarkworthy/module-selection'
    ]);
    var framework = function (name) {
        return FRAMEWORK_MODULES.has(name) || /^@tomlarkworthy\/(lopepage|save-in-place$|inputs-reference$)/.test(name);
    };
    // runtime.mains first: module-map labels a module outside mains that no loader names (an unsaved
    // robocoop-5 chat session) "main", which is not the notebook's main
    function findModule(runtime, moduleName) {
        var mains = runtime && runtime.mains;
        if (mains) {
            if (moduleName && mains.has(moduleName))
                return mains.get(moduleName);
            if (!moduleName)
                for (var [name, m] of mains)
                    if (!framework(name))
                        return m;
        }
        var inMains = new Set(mains ? mains.values() : []);
        var modules = $0.value;
        for (var [key, entry] of modules) {
            if (entry.name === 'main' && !inMains.has(entry.module))
                continue;
            if (moduleName ? entry.name === moduleName : !framework(entry.name))
                return entry.module;
        }
        return null;
    }
    findModule.nameOf = function (runtime, module) {
        var mains = runtime && runtime.mains;
        if (mains)
            for (var [name, m] of mains)
                if (m === module)
                    return name;
        for (var [key, entry] of $0.value)
            if (entry.module === module && entry.name !== 'main')
                return entry.name;
        return null;
    };
    return findModule;
}()
)};
const _1cw0xck = function _cc_serialize_value(summarizeJS){return(
function serializeValue(value, maxLen) {
    maxLen = maxLen || 500;
    try {
        return String(summarizeJS(value)).slice(0, maxLen);
    } catch (e) {
        return String(value).slice(0, maxLen);
    }
}
)};
const _em1684 = function _cc_doc_watchers(md){return(
md`---
### Variable watcher
Subscribes to Observable variables via \`observe()\`, debounces updates (1s), and forwards changes to Claude Code over the WebSocket. A value whose serialization did not change is not sent. An array that only grew since the last send is sent as its appended tail with a \`delta: {from, length}\` field; the first send after a (re)connect is always the whole value. Also maintains the \`cc_watches\` table UI.`
)};
const _aaoorg = function _cc_watchers(cc_find_module,cc_module,lookupVariable,cc_serialize_value,$0,Event,observe,invalidation){return(
function () {
    var watchers = new Map();
    var sendFn = null;
    function setSend(fn) {
        sendFn = fn;
        if (fn)
            watchers.forEach(function (w) {
                w.reset();
            });
    }
    function watchVariable(runtime, name, moduleName) {
        var key = (moduleName || 'main') + ':' + name;
        if (watchers.has(key))
            return {
                ok: true,
                result: {
                    already_watching: true,
                    key: key
                }
            };
        var targetModule = moduleName ? cc_find_module(runtime, moduleName) : cc_module;
        if (!targetModule)
            return Promise.resolve({
                ok: false,
                error: 'Module not found: ' + (moduleName || 'default')
            });
        return lookupVariable(name, targetModule).then(function (targetVar) {
            if (!targetVar)
                return {
                    ok: false,
                    error: 'Variable not found: ' + name
                };
            var resolvedModule = targetVar._module && targetVar._module._name || 'main';
            var debounceTimer = null;
            var latestValue = undefined;
            var latestError = undefined;
            var received = false;
            var lastSent = null;
            function arrayDelta(value) {
                if (!Array.isArray(value) || !lastSent || !lastSent.items)
                    return null;
                var prev = lastSent.items;
                if (prev.length > value.length)
                    return null;
                for (var i = 0; i < prev.length; i++)
                    if (prev[i] !== value[i])
                        return null;
                return {
                    from: prev.length,
                    length: value.length
                };
            }
            function flush() {
                debounceTimer = null;
                var delta = latestError ? null : arrayDelta(latestValue);
                var serialized = latestError ? 'Error: ' + (latestError.message || String(latestError)) : cc_serialize_value(delta ? latestValue.slice(delta.from) : latestValue, 2000);
                if (lastSent && (delta ? delta.from === delta.length : lastSent.serialized === serialized))
                    return;
                lastSent = {
                    serialized: delta ? null : serialized,
                    items: !latestError && Array.isArray(latestValue) ? latestValue.slice() : null
                };
                var shown = (delta ? '[+' + (delta.length - delta.from) + ' @' + delta.from + '] ' : '') + serialized;
                var now = new Date().toLocaleTimeString();
                var watches = $0.value.slice();
                var found = false;
                for (var i = 0; i < watches.length; i++) {
                    if (watches[i].name === name && (watches[i].module === resolvedModule || watches[i].module == null)) {
                        watches[i] = {
                            name: name,
                            module: resolvedModule,
                            value: shown.slice(0, 200),
                            updated: now
                        };
                        found = true;
                        break;
                    }
                }
                if (!found)
                    watches.push({
                        name: name,
                        module: resolvedModule,
                        value: shown.slice(0, 200),
                        updated: now
                    });
                $0.value = watches;
                $0.dispatchEvent(new Event('input'));
                if (sendFn) {
                    var msg = {
                        type: 'variable-update',
                        name: name,
                        module: resolvedModule
                    };
                    if (latestError) {
                        msg.error = latestError.message || String(latestError);
                    } else {
                        msg.value = serialized;
                        if (delta)
                            msg.delta = delta;
                    }
                    sendFn(msg);
                }
            }
            function scheduleUpdate(value, error) {
                received = true;
                latestValue = value;
                latestError = error;
                if (!debounceTimer) {
                    flush();
                } else {
                    clearTimeout(debounceTimer);
                }
                debounceTimer = setTimeout(flush, 1000);
            }
            var cancel = observe(targetVar, {
                fulfilled: function (value) {
                    scheduleUpdate(value, null);
                },
                rejected: function (error) {
                    scheduleUpdate(null, error);
                }
            }, { invalidation: invalidation });
            watchers.set(key, {
                reset: function () {
                    lastSent = null;
                    if (received)
                        scheduleUpdate(latestValue, latestError);
                },
                dispose: function () {
                    if (debounceTimer)
                        clearTimeout(debounceTimer);
                    cancel();
                    var watches = $0.value.filter(function (w) {
                        return !(w.name === name && w.module === resolvedModule);
                    });
                    $0.value = watches;
                    $0.dispatchEvent(new Event('input'));
                    watchers.delete(key);
                }
            });
            return {
                ok: true,
                result: {
                    watching: true,
                    key: key
                }
            };
        });
    }
    function unwatchVariable(name, moduleName) {
        var key = (moduleName || 'main') + ':' + name;
        var watcher = watchers.get(key);
        if (!watcher)
            return {
                ok: false,
                error: 'Not watching: ' + key
            };
        watcher.dispose();
        return {
            ok: true,
            result: {
                unwatched: true,
                key: key
            }
        };
    }
    function unwatchAll() {
        var keys = Array.from(watchers.keys());
        for (var i = 0; i < keys.length; i++) {
            watchers.get(keys[i]).dispose();
        }
        return {
            ok: true,
            result: {
                unwatched_all: true,
                count: keys.length
            }
        };
    }
    return {
        watchVariable: watchVariable,
        unwatchVariable: unwatchVariable,
        unwatchAll: unwatchAll,
        setSend: setSend
    };
}()
)};
const _18tgyaa = function _cc_doc_handlers(md){return(
md`---
### Command handlers
One handler per MCP tool. Each receives a \`cmd\` object and the Observable \`runtime\`, returns \`{ok, result}\` or \`{ok:false, error}\`. Handlers: get-variable, define-variable, define-cell, delete-variable, list-variables, list-cells, run-tests, create-module, delete-module, eval, fork, watch, unwatch.`
)};
const _wsgvw8 = function _cc_handle_get_variable(cc_find_module,lookupVariable,cc_serialize_value){return(
function handleGetVariable(cmd, runtime) {
    var name = cmd.params.name;
    var moduleName = cmd.params.module;
    var targetModule = cc_find_module(runtime, moduleName);
    if (!targetModule)
        return {
            ok: false,
            error: 'Module not found: ' + (moduleName || 'default')
        };
    return lookupVariable(name, targetModule).then(function (v) {
        if (!v)
            return {
                ok: false,
                error: 'Variable not found: ' + name
            };
        return {
            ok: true,
            result: {
                name: v._name,
                hasValue: v._value !== undefined,
                hasError: v._error !== undefined,
                value: cc_serialize_value(v._value),
                error: v._error ? v._error.message : undefined,
                reachable: v._reachable
            }
        };
    });
}
)};
const _os9fet = function _cc_handle_define_variable(cc_find_module,realize,cc_watchers){return(
function handleDefineVariable(cmd, runtime) {
    var name = cmd.params.name;
    var definition = cmd.params.definition;
    var inputs = cmd.params.inputs || [];
    var moduleName = cmd.params.module;
    var mod = cc_find_module(runtime, moduleName);
    if (!mod)
        return {
            ok: false,
            error: 'Module not found: ' + (moduleName || 'default')
        };
    var ojs_observer = window.__ojs_observer || null;
    return realize([definition], runtime).then(function (results) {
        var fn = results[0];
        if (typeof fn !== 'function')
            return {
                ok: false,
                error: 'Definition must evaluate to a function'
            };
        var existingVar = mod._scope.get(name);
        // a variable created by a reference (_type 2) keeps that type when redefined, and exporter-3 skips it; a fresh variable takes over its references
        if (existingVar && existingVar._type === 1) {
            existingVar.define(name, inputs, fn);
        } else {
            mod.variable(ojs_observer ? ojs_observer(name) : {}).define(name, inputs, fn);
        }
        cc_watchers.watchVariable(runtime, name, moduleName || null);
        return {
            ok: true,
            result: {
                success: true,
                name: name,
                module: moduleName || 'default'
            }
        };
    }).catch(function (e) {
        return {
            ok: false,
            error: 'define failed: ' + e.message
        };
    });
}
)};
const _1gvixop = function _cc_handle_define_cell(cc_find_module,compile,realize,cc_watchers){return(
function handleDefineCell(cmd, runtime) {
    var source = cmd.params.source;
    var moduleName = cmd.params.module;
    var mod = cc_find_module(runtime, moduleName);
    if (!mod)
        return {
            ok: false,
            error: 'Module not found: ' + (moduleName || 'default')
        };
    var ojs_observer = window.__ojs_observer || null;
    try {
        var compiled = compile(source);
        if (!compiled || compiled.length === 0)
            return {
                ok: false,
                error: 'Compilation returned no definitions'
            };
        var definitions = [];
        for (var ci = 0; ci < compiled.length; ci++) {
            definitions.push(compiled[ci]._definition);
        }
        return realize(definitions, runtime).then(function (fns) {
            var defined = [];
            for (var di = 0; di < compiled.length; di++) {
                var cellDef = compiled[di];
                var fn = fns[di];
                var cellName = cellDef._name;
                var cellInputs = cellDef._inputs || [];
                var existingVar = mod._scope.get(cellName);
                // a variable created by a reference (_type 2) keeps that type when redefined, and exporter-3 skips it; a fresh variable takes over its references
                if (existingVar && existingVar._type === 1) {
                    existingVar.define(cellName, cellInputs, fn);
                } else {
                    mod.variable(ojs_observer ? ojs_observer(cellName) : {}).define(cellName, cellInputs, fn);
                }
                defined.push(cellName);
                if (cellName && !cellName.startsWith('module ')) {
                    cc_watchers.watchVariable(runtime, cellName, moduleName || null);
                }
            }
            return {
                ok: true,
                result: {
                    success: true,
                    defined: defined,
                    module: moduleName || 'default'
                }
            };
        }).catch(function (e) {
            return {
                ok: false,
                error: 'define-cell realize failed: ' + e.message
            };
        });
    } catch (e) {
        return {
            ok: false,
            error: 'define-cell compile failed: ' + e.message
        };
    }
}
)};
const _15tmvtb = async function _test_define_cell_over_an_implicit_reference(createModule,runtime,cc_find_module,cc_handle_define_cell,deleteModule) {
  // a reference to an undefined name creates an implicit variable (_type 2); defining the name over it kept that type, and exporter-3 dropped the cell
  const name = "test-implicit-" + Math.random().toString(36).slice(2);
  const mod = createModule(name, runtime);
  try {
    mod.variable().define("y", ["x"], (x) => x + 1);
    if (mod._scope.get("x")._type !== 2) throw new Error("expected an implicit x");
    for (let i = 0; i < 100 && !cc_find_module(runtime, name); i++) await new Promise((r) => setTimeout(r, 50));
    const res = await cc_handle_define_cell({ params: { module: name, source: "x = 41" } }, runtime);
    if (!res.ok) throw new Error(res.error);
    const x = mod._scope.get("x");
    if (x._type !== 1) throw new Error("x is still _type " + x._type);
    if ((await mod.value("y")) !== 42) throw new Error("y did not follow the new x");
    return "ok";
  } finally {
    deleteModule(name, runtime);
  }
};
const _rtnm01 = async function _test_run_tests_names_the_module_that_holds_the_test(createModule,runtime,cc_find_module,cc_handle_run_tests,deleteModule) {
  // an imported module is a variable "module NAME" of the importer, which must not become the importer's name
  const id = Math.random().toString(36).slice(2);
  const imported = "test-imported-" + id, holder = "test-holder-" + id;
  const a = createModule(imported, runtime), b = createModule(holder, runtime);
  try {
    delete b._name; // a module the notebook boots has no _name, only its entry in runtime.mains
    b.define("module " + imported, [], () => a);
    b.define("test_held_" + id, [], () => "ok");
    for (let i = 0; i < 100 && !cc_find_module.nameOf(runtime, b); i++) await new Promise((r) => setTimeout(r, 50));
    const res = await cc_handle_run_tests({ params: { filter: holder } }, runtime);
    if (!res.ok) throw new Error(res.error);
    const names = res.result.tests.map((t) => t.module + "#" + t.name);
    if (names.join() !== holder + "#test_held_" + id) throw new Error("got " + names);
    return "ok";
  } finally {
    deleteModule(holder, runtime);
    deleteModule(imported, runtime);
  }
};
const _1xkaywh = function _cc_handle_delete_variable(cc_find_module,lookupVariable){return(
function handleDeleteVariable(cmd, runtime) {
    var name = cmd.params.name;
    var moduleName = cmd.params.module;
    var targetModule = cc_find_module(runtime, moduleName);
    if (!targetModule)
        return {
            ok: false,
            error: 'Module not found: ' + (moduleName || 'main')
        };
    return lookupVariable(name, targetModule).then(function (v) {
        if (!v)
            return {
                ok: false,
                error: 'Variable not found: ' + name + ' in module ' + (moduleName || 'main')
            };
        v.delete();
        return {
            ok: true,
            result: {
                success: true,
                name: name,
                module: targetModule._name || 'main'
            }
        };
    });
}
)};
const _1c0824h = function _cc_handle_list_variables(cc_find_module){return(
function handleListVariables(cmd, runtime) {
    var moduleName = cmd.params.module;
    var targetModule = cc_find_module(runtime, moduleName);
    if (!targetModule)
        return {
            ok: false,
            error: 'Module not found: ' + (moduleName || 'default')
        };
    var variables = [];
    for (var entry of targetModule._scope) {
        var v = entry[1];
        variables.push({
            name: entry[0],
            module: v._module && v._module._name || 'main',
            hasValue: v._value !== undefined,
            hasError: v._error !== undefined,
            reachable: v._reachable
        });
    }
    variables.sort(function (a, b) {
        return a.name.localeCompare(b.name);
    });
    return {
        ok: true,
        result: variables
    };
}
)};
const _1fw44m5 = function _cc_handle_list_cells(cc_find_module)
{
    return function handleListCells(cmd, runtime) {
        var moduleName = cmd.params.module;
        var maxLen = cmd.params.maxDefinitionLength;
        var targetModule = cc_find_module(runtime, moduleName);
        if (!targetModule) {
            return {
                ok: false,
                error: 'Module not found: ' + (moduleName || 'default')
            };
        }
        var cells = [];
        // Iterate the runtime's full variable Set so anonymous cells (markdown,
        // tests, broken cells) are visible. Display order matches runtime._variables
        // iteration order — preserve it (no sort).
        for (var v of runtime._variables) {
            if (v._module !== targetModule)
                continue;
            var defStr = '';
            try {
                var raw = String(v._definition);
                defStr = maxLen === 0 ? raw : raw.slice(0, maxLen || 2000);
            } catch (e) {
            }
            cells.push({
                pid: v.pid || null,
                name: v._name || null,
                inputs: (v._inputs || []).map(function (inp) {
                    return inp._name || '?';
                }),
                definition: defStr,
                hasValue: v._value !== undefined,
                hasError: v._error !== undefined,
                error: v._error ? v._error.message || String(v._error) : undefined
            });
        }
        return {
            ok: true,
            result: cells
        };
    };
};
const _ivi416 = function _cc_handle_run_tests(cc_find_module)
{
    return function handleRunTests(cmd, runtime) {
        var filter = cmd.params.filter;
        var timeout = cmd.params.timeout || 30000;
        return new Promise(function (outerResolve) {
            // Find actual runtime with _computeNow
            var actualRuntime = null;
            for (var v of runtime._variables) {
                if (v._module && v._module._runtime && v._module._runtime._computeNow) {
                    actualRuntime = v._module._runtime;
                    break;
                }
            }
            if (!actualRuntime) {
                outerResolve({
                    ok: false,
                    error: 'Could not find actual runtime'
                });
                return;
            }
            var testVars = [];
            for (var variable of runtime._variables) {
                var name = variable._name;
                if (typeof name === 'string' && name.startsWith('test_')) {
                    if (filter) {
                        var moduleName = cc_find_module.nameOf(runtime, variable._module) || 'main';
                        if (!name.includes(filter) && !moduleName.includes(filter))
                            continue;
                    }
                    testVars.push(variable);
                }
            }
            if (testVars.length === 0) {
                outerResolve({
                    ok: false,
                    error: 'No test variables found'
                });
                return;
            }
            var results = new Map();
            var pendingPromises = [];
            for (var vi = 0; vi < testVars.length; vi++) {
                (function (v3) {
                    var tName = v3._name;
                    var tModuleName = cc_find_module.nameOf(runtime, v3._module) || 'main';
                    var fullName = tModuleName + '#' + tName;
                    var p = new Promise(function (resolve) {
                        var timeoutId = setTimeout(function () {
                            results.set(fullName, {
                                state: 'timeout',
                                name: tName,
                                module: tModuleName
                            });
                            resolve();
                        }, timeout);
                        if (v3._value !== undefined) {
                            clearTimeout(timeoutId);
                            results.set(fullName, {
                                state: 'passed',
                                name: tName,
                                module: tModuleName,
                                value: String(v3._value).slice(0, 200)
                            });
                            resolve();
                            return;
                        }
                        if (v3._error !== undefined) {
                            clearTimeout(timeoutId);
                            results.set(fullName, {
                                state: 'failed',
                                name: tName,
                                module: tModuleName,
                                error: v3._error && v3._error.message || String(v3._error)
                            });
                            resolve();
                            return;
                        }
                        if (!v3._reachable) {
                            v3._reachable = true;
                            actualRuntime._dirty.add(v3);
                        }
                        var oldObserver = v3._observer;
                        v3._observer = {
                            fulfilled: function (value) {
                                clearTimeout(timeoutId);
                                results.set(fullName, {
                                    state: 'passed',
                                    name: tName,
                                    module: tModuleName,
                                    value: value === undefined ? 'undefined' : String(value).slice(0, 200)
                                });
                                resolve();
                                if (oldObserver && oldObserver.fulfilled)
                                    oldObserver.fulfilled(value);
                            },
                            rejected: function (error) {
                                clearTimeout(timeoutId);
                                results.set(fullName, {
                                    state: 'failed',
                                    name: tName,
                                    module: tModuleName,
                                    error: error && error.message || String(error)
                                });
                                resolve();
                                if (oldObserver && oldObserver.rejected)
                                    oldObserver.rejected(error);
                            },
                            pending: function () {
                                if (oldObserver && oldObserver.pending)
                                    oldObserver.pending();
                            }
                        };
                    });
                    pendingPromises.push(p);
                }(testVars[vi]));
            }
            actualRuntime._computeNow();
            Promise.race([
                Promise.all(pendingPromises),
                new Promise(function (r) {
                    setTimeout(r, timeout + 5000);
                })
            ]).then(function () {
                var tests = Array.from(results.values());
                var passed = tests.filter(function (t) {
                    return t.state === 'passed';
                }).length;
                var failed = tests.filter(function (t) {
                    return t.state === 'failed';
                }).length;
                var timeoutCount = tests.filter(function (t) {
                    return t.state === 'timeout';
                }).length;
                outerResolve({
                    ok: true,
                    result: {
                        tests: tests,
                        summary: {
                            total: tests.length,
                            passed: passed,
                            failed: failed,
                            timeout: timeoutCount
                        }
                    }
                });
            });
        });
    };
};
const _ekri0k = function _cc_handle_create_module(createModule){return(
function handleCreateModule(cmd, runtime) {
    var moduleName = cmd.params.name;
    if (!moduleName)
        return {
            ok: false,
            error: 'Module name is required'
        };
    try {
        createModule(moduleName, runtime);
        return {
            ok: true,
            result: {
                success: true,
                name: moduleName
            }
        };
    } catch (e) {
        return {
            ok: false,
            error: e.message
        };
    }
}
)};
const _vky6eh = function _cc_handle_delete_module(deleteModule){return(
function handleDeleteModule(cmd, runtime) {
    var moduleName = cmd.params.name;
    if (!moduleName)
        return {
            ok: false,
            error: 'Module name is required'
        };
    try {
        deleteModule(moduleName, runtime);
        return {
            ok: true,
            result: {
                success: true,
                name: moduleName
            }
        };
    } catch (e) {
        return {
            ok: false,
            error: e.message
        };
    }
}
)};
const _opk97n = function _cc_handle_eval(cc_serialize_value){return(
function handleEval(cmd, runtime) {
    var code = cmd.params.code;
    try {
        return Promise.resolve(eval(code)).then(function (result) {
            return {
                ok: true,
                result: cc_serialize_value(result)
            };
        }).catch(function (e) {
            return {
                ok: false,
                error: e.message
            };
        });
    } catch (e) {
        return {
            ok: false,
            error: e.message
        };
    }
}
)};
const _vi5hlb = function _cc_handle_fork(exportToHTML,runtime){return(
function handleFork(cmd, runtimeArg) {
    if (typeof exportToHTML !== 'function') {
        return {
            ok: false,
            error: 'exportToHTML not available. Does this notebook include @tomlarkworthy/exporter-3?'
        };
    }
    return Promise.resolve(exportToHTML({ mains: runtime.mains })).then(function (result) {
        var html = typeof result === 'string' ? result : result.source;
        if (!html || typeof html !== 'string') {
            return {
                ok: false,
                error: 'Export returned no HTML source'
            };
        }
        return {
            ok: true,
            result: { html: html }
        };
    }).catch(function (e) {
        return {
            ok: false,
            error: 'Export failed: ' + e.message
        };
    });
}
)};
const _pw9yec = function _cc_handle_watch(cc_watchers){return(
function handleWatch(cmd, runtime) {
    return cc_watchers.watchVariable(runtime, cmd.params.name, cmd.params.module);
}
)};
const _1it7xms = function _cc_handle_unwatch(cc_watchers){return(
function handleUnwatch(cmd, runtime) {
    return cc_watchers.unwatchVariable(cmd.params.name, cmd.params.module);
}
)};
const _1x4zt14 = function _cc_doc_dispatch(md){return(
md`---
### Command dispatch & WebSocket
\`cc_command_handlers\` maps action strings to handler functions. \`cc_ws\` manages the WebSocket lifecycle: connect, pair with token, dispatch incoming messages (commands, replies, tool-activity), and auto-reconnect from the URL hash \`cc=\` param or sessionStorage.`
)};
const _40i496 = function _mcpTools(Inputs){return(
Inputs.input(new Map())
)};
const _1mh3bpb = (G, _) => G.input(_);
const _mcpprov = function _mcpToolProviders(plugins){return(
plugins.get("mcp-tools")
)};
const _bzq7u5 = function _33($0,mcpToolProviders,Event)
{
    const next = new Map((mcpToolProviders || []).filter(Boolean));
    // A provider re-running clears then re-adds, so the registry reads empty in between.
    // Publishing that would wipe the tool list; keep the last non-empty set instead.
    if (next.size === 0 && $0.value && $0.value.size > 0)
        return;
    $0.value = next;
    $0.dispatchEvent(new Event('input'));
};
const _mcpfsync = function _fileSyncToolProvider(plugins,directory,syncStatus,invalidation){return(
plugins.add("mcp-tools", ["setup_file_sync", {
    description: "Enable file sync to edit notebook modules as .js files on disk. File-sync works at the define_variable level (compiled JS functions) — you get full LSP support, easy cell reordering, and standard file editing tools. Use get_variable/watch_variable to read runtime state. Once active, edit .js files in the returned sync path and changes appear in the notebook within 1 second. Requires the user to click the directory picker if not already active.",
    inputSchema: { type: "object", properties: {} },
    handler: async () => {
        if (!directory)
            return {
                content: [{
                    type: "text",
                    text: "File sync is not active. Ask the user to click 'Pick sync directory' in the notebook, then call this tool again."
                }]
            };
        return {
            content: [{
                type: "text",
                text: "File sync active." + String(syncStatus && syncStatus.textContent || syncStatus || "\n  Directory: " + (directory.name || "(unnamed)") + "\n") + "Watching syncStatus; edits to the .js files apply to the live notebook."
            }],
            watches: [{ name: "syncStatus", module: "@tomlarkworthy/file-sync" }]
        };
    }
}], { invalidation })
)};
const _npplqm = function _cc_handle_call_tool($0,cc_watchers,runtime)
{
    return async function cc_handle_call_tool(cmd) {
        var name = cmd.params && cmd.params.name;
        var args = cmd.params && cmd.params.arguments || {};
        if (!name)
            return {
                ok: false,
                error: 'Missing tool name'
            };
        var tools = $0 && $0.value;
        if (!tools)
            return {
                ok: false,
                error: 'No dynamic tools registered'
            };
        var tool = tools.get(name);
        if (!tool)
            return {
                ok: false,
                error: 'Unknown dynamic tool: ' + name
            };
        try {
            var result = await tool.handler(args);
            // Process auto-watch side-channel: handlers can return {watches: [{name, module}]}
            if (result && result.watches && cc_watchers) {
                var rt = window.__ojs_runtime || runtime;
                result.watches.forEach(function (w) {
                    cc_watchers.watchVariable(rt, w.name, w.module || null);
                });
                delete result.watches;
            }
            return {
                ok: true,
                result: result
            };
        } catch (e) {
            return {
                ok: false,
                error: e.message || String(e)
            };
        }
    };
};
const _ptgn2x = function _cc_command_handlers(runtime,cc_handle_get_variable,cc_handle_define_variable,cc_handle_define_cell,cc_handle_delete_variable,cc_handle_delete_cell,cc_handle_update_cell,cc_handle_list_variables,cc_handle_list_cells,cc_handle_run_tests,cc_handle_create_module,cc_handle_delete_module,cc_handle_eval,cc_handle_fork,cc_handle_export_module,cc_handle_watch,cc_handle_unwatch,cc_handle_call_tool){return(
function handleCommand(cmd) {
    var rt = window.__ojs_runtime || runtime;
    if (!rt)
        return {
            ok: false,
            error: 'Runtime not found'
        };
    var handlers = {
        'get-variable': cc_handle_get_variable,
        'define-variable': cc_handle_define_variable,
        'define-cell': cc_handle_define_cell,
        'delete-variable': cc_handle_delete_variable,
        'delete-cell': cc_handle_delete_cell,
        'update-cell': cc_handle_update_cell,
        'list-variables': cc_handle_list_variables,
        'list-cells': cc_handle_list_cells,
        'run-tests': cc_handle_run_tests,
        'create-module': cc_handle_create_module,
        'delete-module': cc_handle_delete_module,
        'eval': cc_handle_eval,
        'fork': cc_handle_fork,
        'export-module': cc_handle_export_module,
        'watch': cc_handle_watch,
        'unwatch': cc_handle_unwatch,
        'call-tool': cc_handle_call_tool,
        'unwatch-all': function () {
            return cc_handle_unwatch.__watchers_ref ? cc_handle_unwatch.__watchers_ref.unwatchAll() : {
                ok: false,
                error: 'unwatchAll not available'
            };
        }
    };
    var handler = handlers[cmd.action];
    if (!handler)
        return {
            ok: false,
            error: 'Unknown action: ' + cmd.action
        };
    return handler(cmd, rt);
}
)};
const _1g08tci = function _cc_ws(cc_config,location,cc_status,Event,$0,cc_notebook_id,cc_watchers,$1,cc_messages,cc_activity,cc_command_handlers,invalidation){return(
function () {
        var port = cc_config.port, host = cc_config.host;
        var ws = null;
        var paired = false;
        function connect(token) {
            if (ws) {
                ws.close();
                ws = null;
            }
            if (token) {
                try {
                    window.sessionStorage.setItem('lopecode_cc_token', token);
                } catch (e) {
                }
                var hash = location.hash || '#';
                if (/[&?]cc=/.test(hash)) {
                    hash = hash.replace(/([&?])cc=[^&]*/, '$1cc=' + token);
                } else {
                    hash += (hash.length > 1 ? '&' : '') + 'cc=' + token;
                }
                try {
                    window.history.replaceState(null, '', hash);
                } catch (e) {
                }
            }
            var connectPort = port;
            if (token) {
                var parts = token.match(/^LOPE-(\d+)-[A-Z0-9]+$/);
                if (parts)
                    connectPort = parseInt(parts[1], 10);
            }
            cc_status.value = 'connecting';
            cc_status.dispatchEvent(new Event('input'));
            ws = new WebSocket('ws://' + host + ':' + connectPort + '/ws');
            ws.onopen = function () {
                if (token) {
                    cc_status.value = 'pairing';
                    cc_status.dispatchEvent(new Event('input'));
                    var toolDescriptors = [];
                    var _mcpToolsVal = $0 && $0.value;
                    if (_mcpToolsVal && _mcpToolsVal.size > 0) {
                        _mcpToolsVal.forEach(function (t, name) {
                            toolDescriptors.push({
                                name: name,
                                description: t.description,
                                inputSchema: t.inputSchema
                            });
                        });
                    }
                    ws.send(JSON.stringify({
                        type: 'pair',
                        token: token,
                        url: cc_notebook_id,
                        title: document.title || 'Untitled',
                        tools: toolDescriptors
                    }));
                }
            };
            ws.onmessage = function (event) {
                var msg;
                try {
                    msg = JSON.parse(event.data);
                } catch (e) {
                    return;
                }
                switch (msg.type) {
                case 'paired':
                    paired = true;
                    cc_status.value = 'connected';
                    cc_status.dispatchEvent(new Event('input'));
                    // Provide send callback to watchers
                    cc_watchers.setSend(function (m) {
                        if (paired && ws)
                            ws.send(JSON.stringify(m));
                    });
                    var modules = [];
                    var rt = window.__ojs_runtime;
                    if (rt) {
                        var seen = new Set();
                        for (var v of rt._variables) {
                            var name = v._module && v._module._name;
                            if (name && !seen.has(name)) {
                                seen.add(name);
                                modules.push(name);
                            }
                        }
                    }
                    ws.send(JSON.stringify({
                        type: 'notebook-info',
                        url: cc_notebook_id,
                        title: document.title,
                        modules: modules,
                        hash: location.hash
                    }));
                    // Set up watches from cc_watches
                    var rt2 = window.__ojs_runtime;
                    if (rt2) {
                        var initialWatches = $1.value || [];
                        for (var i = 0; i < initialWatches.length; i++) {
                            cc_watchers.watchVariable(rt2, initialWatches[i].name, initialWatches[i].module);
                        }
                    }
                    break;
                case 'pair-failed':
                    paired = false;
                    cc_status.value = 'disconnected';
                    cc_status.dispatchEvent(new Event('input'));
                    break;
                case 'reply':
                    var msgs = cc_messages.value.concat([{
                            role: 'assistant',
                            content: msg.markdown,
                            thread: msg.thread,
                            timestamp: Date.now()
                        }]);
                    cc_messages.value = msgs;
                    cc_messages.dispatchEvent(new Event('input'));
                    break;
                case 'tool-activity':
                    // Update the activity status bar (not the chat messages)
                    var activityEntry = {
                        tool_name: msg.tool_name,
                        content: msg.summary,
                        timestamp: msg.timestamp || Date.now()
                    };
                    cc_activity.value = cc_activity.value.concat([activityEntry]).slice(-20);
                    cc_activity.dispatchEvent(new Event('input'));
                    break;
                case 'command':
                    Promise.resolve(cc_command_handlers(msg)).then(function (result) {
                        ws.send(JSON.stringify({
                            type: 'command-result',
                            id: msg.id,
                            ok: result.ok,
                            result: result.result,
                            error: result.error
                        }));
                    }).catch(function (e) {
                        ws.send(JSON.stringify({
                            type: 'command-result',
                            id: msg.id,
                            ok: false,
                            error: e.message
                        }));
                    });
                    break;
                case 'assistant-text':
                    // Side-comment: Claude's CLI text output from session log
                    var sideMsg = cc_messages.value.concat([{
                            role: 'side',
                            content: msg.text,
                            timestamp: msg.timestamp || Date.now()
                        }]);
                    cc_messages.value = sideMsg;
                    cc_messages.dispatchEvent(new Event('input'));
                    break;
                }
            };
            ws.onclose = function () {
                paired = false;
                cc_watchers.setSend(null);
                cc_status.value = 'disconnected';
                cc_status.dispatchEvent(new Event('input'));
                ws = null;
            };
            ws.onerror = function () {
            };
        }
        // Auto-connect: check hash param first, then sessionStorage fallback
        (function autoConnect() {
            var token = null;
            var hash = location.hash || '';
            var match = hash.match(/[&?]cc=(LOPE-[A-Z0-9-]+)/);
            if (match) {
                token = match[1];
            }
            if (!token) {
                try {
                    token = window.sessionStorage.getItem('lopecode_cc_token');
                } catch (e) {
                }
            }
            if (token) {
                setTimeout(function () {
                    connect(token);
                }, 500);
            }
        }());
        invalidation.then(function () {
            cc_watchers.setSend(null);
            if (ws) {
                ws.close();
                ws = null;
            }
        });
        return {
            connect: connect,
            get paired() {
                return paired;
            },
            get ws() {
                return ws;
            }
        };
    }()
)};
const _mcpsend = function _cc_tools_sync(cc_ws,$0,invalidation){return(
function () {
    // Tools registered after the pair handshake (a provider cell settling, file-sync arriving)
    // are pushed with register-tools, which replaces the notebook's whole set server-side.
    // Depends on `viewof mcpTools`, not `mcpTools`, so a tool change never re-runs cc_ws.
    var lastSent = null;
    var interval = setInterval(function () {
        if (!cc_ws.paired || !cc_ws.ws)
            return;
        var tools = [];
        var val = $0.value;
        if (val)
            val.forEach(function (t, name) {
                tools.push({
                    name: name,
                    description: t.description,
                    inputSchema: t.inputSchema
                });
            });
        var sig = JSON.stringify(tools.map(function (t) {
            return t.name;
        }).sort());
        if (sig === lastSent)
            return;
        if (tools.length === 0 && lastSent !== null)
            return;  // never replace a live set with an empty one
        lastSent = sig;
        cc_ws.ws.send(JSON.stringify({
            type: 'register-tools',
            tools: tools
        }));
    }, 1000);
    invalidation.then(function () {
        clearInterval(interval);
    });
    return {
        get lastSent() {
            return lastSent;
        }
    };
}()
)};
const _agu8h7 = function _cc_doc_side_effects(md){return(
md`---
### Side effects
\`cc_change_forwarder\` listens to the local-change-history input and streams new cell edits to Claude Code (1s debounce). \`cc_voice\` provides optional speech recognition input and TTS output for hands-free pairing.`
)};
const _d9cyj2 = function _cc_change_forwarder(cc_ws,$0,cc_status,invalidation,cc_find_module,runtime){return(
function () {
    // depends on the viewof element, not the value: history is mutated in
    // place and re-dispatched, so a value dependency re-runs this cell on
    // every edit and the high-water mark never advances past "initial"
    var highWaterMark = ($0.value || []).length;
    var timer = null;
    // local-change-history names a module through module-map, which says "unknown" or "main" for a module
    // it has not caught up with; the change's pid finds the variable, and cc_find_module names its module
    function moduleOf(e) {
        if (e.module && e.module !== 'unknown' && e.module !== 'main')
            return e.module;
        try {
            for (var v of runtime._variables)
                if (v.pid === e.pid)
                    return cc_find_module.nameOf(runtime, v._module) || e.module;
        } catch (err) {
        }
        return e.module;
    }
    function flush() {
        timer = null;
        var history = $0.value;
        if (!Array.isArray(history))
            return;
        if (!cc_ws.paired || !cc_ws.ws || history.length <= highWaterMark) {
            highWaterMark = history.length;
            return;
        }
        var newEntries = history.slice(highWaterMark).map(function (e) {
            return {
                t: e.t,
                op: e.op,
                module: moduleOf(e),
                _name: e._name,
                _inputs: e._inputs,
                _definition: typeof e._definition === 'function' ? e._definition.toString().slice(0, 500) : String(e._definition || '').slice(0, 500)
            };
        });
        highWaterMark = history.length;
        cc_ws.ws.send(JSON.stringify({
            type: 'cell-change',
            changes: newEntries
        }));
    }
    function onInput() {
        if (timer)
            clearTimeout(timer);
        timer = setTimeout(flush, 1000);
    }
    function onStatus() {
        // a new consumer starts from now; boot-time entries are not edits
        if (cc_status.value === 'connected')
            highWaterMark = ($0.value || []).length;
    }
    $0.addEventListener('input', onInput);
    cc_status.addEventListener('input', onStatus);
    invalidation.then(function () {
        $0.removeEventListener('input', onInput);
        cc_status.removeEventListener('input', onStatus);
        if (timer)
            clearTimeout(timer);
    });
    return 'change forwarder active';
}()
)};
const _56tjlo = function _cc_voice(voiceEnabled,KeyboardEvent,SpeechSynthesisUtterance,invalidation)
{
    return function () {
        if (!voiceEnabled)
            return 'voice: disabled';
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        var recognition = null;
        var synth = window.speechSynthesis;
        var active = true;
        var muteUntil = 0;
        var lastUnmuteTime = 0;
        var lastSpokenCount = 0;
        var pendingUtterances = 0;
        function isMuted() {
            return Date.now() < muteUntil;
        }
        function getTextarea() {
            var chatEl = document.querySelector('.cc-chat');
            return chatEl ? chatEl.querySelector('.cc-input') : null;
        }
        function getMessagesDiv() {
            var chatEl = document.querySelector('.cc-chat');
            return chatEl ? chatEl.querySelector('.cc-messages') : null;
        }
        function startRecognition() {
            if (!SR || recognition)
                return;
            var rec = new SR();
            recognition = rec;
            rec.continuous = true;
            rec.interimResults = true;
            rec.lang = 'en-US';
            rec.onresult = function (e) {
                var textarea = getTextarea();
                if (!textarea || isMuted()) {
                    if (textarea)
                        textarea.value = '';
                    return;
                }
                var transcript = '';
                var isFinal = false;
                for (var i = e.resultIndex; i < e.results.length; i++) {
                    transcript += e.results[i][0].transcript;
                    if (e.results[i].isFinal)
                        isFinal = true;
                }
                if (isFinal && Date.now() - lastUnmuteTime < 2000) {
                    textarea.value = '';
                    return;
                }
                textarea.value = transcript;
                if (isFinal && transcript.trim()) {
                    textarea.value = '\uD83C\uDFA4 ' + transcript.trim();
                    textarea.dispatchEvent(new KeyboardEvent('keydown', {
                        key: 'Enter',
                        bubbles: true
                    }));
                    textarea.value = '';
                }
            };
            rec.onend = function () {
                if (rec !== recognition)
                    return;
                recognition = null;
                if (active)
                    setTimeout(function () {
                        if (active)
                            startRecognition();
                    }, 100);
            };
            rec.onerror = function (e) {
                if (e.error === 'not-allowed') {
                    active = false;
                }
            };
            try {
                rec.start();
            } catch (e) {
                recognition = null;
            }
        }
        function speakText(text) {
            pendingUtterances++;
            muteUntil = Date.now() + 600000;
            var textarea = getTextarea();
            if (textarea)
                textarea.value = '';
            var utter = new SpeechSynthesisUtterance(text);
            utter.rate = 1.1;
            utter.onend = function () {
                pendingUtterances--;
                if (pendingUtterances <= 0) {
                    pendingUtterances = 0;
                    muteUntil = Date.now() + 2000;
                    lastUnmuteTime = Date.now() + 2000;
                }
                var textarea = getTextarea();
                if (textarea)
                    textarea.value = '';
            };
            utter.onerror = function () {
                pendingUtterances--;
                if (pendingUtterances <= 0) {
                    pendingUtterances = 0;
                    muteUntil = Date.now() + 2000;
                    lastUnmuteTime = Date.now() + 2000;
                }
            };
            synth.speak(utter);
        }
        function stopAll() {
            active = false;
            pendingUtterances = 0;
            muteUntil = 0;
            if (recognition) {
                try {
                    recognition.abort();
                } catch (e) {
                }
                recognition = null;
            }
            synth.cancel();
        }
        // Initialize: count existing messages so we don't speak old ones
        var messagesDiv = getMessagesDiv();
        lastSpokenCount = messagesDiv ? messagesDiv.querySelectorAll('.cc-msg-assistant').length : 0;
        startRecognition();
        var pollId = setInterval(function () {
            if (!active)
                return;
            var messagesDiv = getMessagesDiv();
            if (!messagesDiv)
                return;
            var bubbles = messagesDiv.querySelectorAll('.cc-msg-assistant');
            if (bubbles.length > lastSpokenCount) {
                for (var i = lastSpokenCount; i < bubbles.length; i++) {
                    speakText(bubbles[i].textContent.replace(/\n{2,}/g, '. '));
                }
                lastSpokenCount = bubbles.length;
            }
        }, 500);
        invalidation.then(function () {
            stopAll();
            clearInterval(pollId);
        });
        return 'voice active';
    }();
};
const _jynll5 = function _cc_watches(Inputs){return(
Inputs.input([
    {
        name: 'hash',
        module: null
    },
    {
        name: 'currentModules',
        module: null
    }
])
)};
const _p3qul6 = (G, _) => G.input(_);
const _tt702v = function _cc_module(thisModule){return(
thisModule()
)};
const _1irnjnp = (G, _) => G.input(_);
const _1tgi7r0 = function _voiceEnabled(Event){return(
function () {
    var span = document.createElement('span');
    span.className = 'cc-voice-toggle';
    span.style.cssText = 'font-size:20px;opacity:0.4;transition:opacity 0.15s;line-height:1;cursor:pointer;flex-shrink:0;user-select:none;align-self:center;';
    span.textContent = '\uD83C\uDF99️';
    span.title = 'Toggle voice mode';
    span.value = false;
    span.onclick = function () {
        span.value = !span.value;
        span.style.opacity = span.value ? '1' : '0.4';
        span.dispatchEvent(new Event('input'));
    };
    return span;
}()
)};
const _1s1etz = (G, _) => G.input(_);
const _1to0771 = function _cc_handle_delete_cell(cc_find_module){return(
function handleDeleteCell(cmd, runtime) {
    var pid = cmd.params.pid;
    var name = cmd.params.name;
    var moduleName = cmd.params.module;
    if (!pid && !name) {
        return {
            ok: false,
            error: 'delete_cell: requires pid or name'
        };
    }
    var targetMod = null;
    if (moduleName) {
        targetMod = cc_find_module(runtime, moduleName);
        if (!targetMod)
            return {
                ok: false,
                error: 'Module not found: ' + moduleName
            };
    }
    var found = null;
    for (var v of runtime._variables) {
        if (targetMod && v._module !== targetMod)
            continue;
        var match = pid && v.pid === pid || name && v._name === name;
        if (match) {
            found = v;
            break;
        }
    }
    if (!found) {
        return {
            ok: false,
            error: 'Cell not found (pid: ' + (pid || '-') + ', name: ' + (name || '-') + ')'
        };
    }
    try {
        var info = {
            pid: found.pid || null,
            name: found._name || null
        };
        found.delete();
        return {
            ok: true,
            result: { deleted: info }
        };
    } catch (e) {
        return {
            ok: false,
            error: 'delete failed: ' + (e.message || String(e))
        };
    }
}
)};
const _oq4akv = function _cc_handle_update_cell(cc_find_module,compile,realize){return(
function handleUpdateCell(cmd, runtime) {
    var pid = cmd.params.pid;
    var name = cmd.params.name;
    var source = cmd.params.source;
    var moduleName = cmd.params.module;
    if (!pid && !name)
        return {
            ok: false,
            error: 'update_cell: requires pid or name'
        };
    if (!source)
        return {
            ok: false,
            error: 'update_cell: source required'
        };
    var targetMod = null;
    if (moduleName) {
        targetMod = cc_find_module(runtime, moduleName);
        if (!targetMod)
            return {
                ok: false,
                error: 'Module not found: ' + moduleName
            };
    }
    var found = null;
    for (var v of runtime._variables) {
        if (targetMod && v._module !== targetMod)
            continue;
        if (pid && v.pid === pid || name && v._name === name) {
            found = v;
            break;
        }
    }
    if (!found) {
        return {
            ok: false,
            error: 'Cell not found (pid: ' + (pid || '-') + ', name: ' + (name || '-') + ')'
        };
    }
    var foundMod = found._module;
    try {
        var compiled = compile(source);
        if (!compiled || compiled.length === 0) {
            return {
                ok: false,
                error: 'Compilation returned no definitions'
            };
        }
        if (compiled.length > 1) {
            return {
                ok: false,
                error: 'update_cell: source compiled to ' + compiled.length + ' variables; use define_cell for viewof/mutable or multi-cell source'
            };
        }
        var cellDef = compiled[0];
        var definitions = [cellDef._definition];
        return realize(definitions, runtime).then(function (fns) {
            var fn = fns[0];
            var newName = cellDef._name;
            var newInputs = cellDef._inputs || [];
            found.define(newName, newInputs, fn);
            return {
                ok: true,
                result: {
                    updated: {
                        pid: found.pid || null,
                        name: newName || null
                    },
                    module: foundMod && foundMod._name || 'main'
                }
            };
        }).catch(function (e) {
            return {
                ok: false,
                error: 'update-cell realize failed: ' + e.message
            };
        });
    } catch (e) {
        return {
            ok: false,
            error: 'update-cell compile failed: ' + e.message
        };
    }
}
)};
const _1cr62pr = function _cc_handle_export_module(exportToHTML){return(
function handleExportModule(cmd, runtime) {
    var moduleName = cmd.params.module;
    if (!moduleName)
        return {
            ok: false,
            error: 'export_module: module name required'
        };
    if (typeof exportToHTML !== 'function') {
        return {
            ok: false,
            error: 'exportToHTML not available. Does this notebook include @tomlarkworthy/exporter-3?'
        };
    }
    return Promise.resolve(exportToHTML({ mains: runtime.mains })).then(function (result) {
        var html = typeof result === 'string' ? result : result.source;
        if (!html || typeof html !== 'string') {
            return {
                ok: false,
                error: 'Export returned no HTML source'
            };
        }
        var escName = moduleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var re = new RegExp('<script[^>]*\\bid="' + escName + '"[^>]*>([\\s\\S]*?)</scr\ipt>');
        var m = html.match(re);
        if (!m) {
            return {
                ok: false,
                error: 'Module <script id="' + moduleName + '"> not found in export'
            };
        }
        var body = m[1].replace(/^\n+/, '').replace(/\n+$/, '');
        return {
            ok: true,
            result: {
                moduleName: moduleName,
                scriptBody: body
            }
        };
    }).catch(function (e) {
        return {
            ok: false,
            error: 'export_module failed: ' + e.message
        };
    });
}
)};

const _ccswitch = function _cc_switchboardListener(plugins,cc_ws,cc_status,cc_messages,invalidation)
{
  // Claude Code as a switchboard destination (@tomlarkworthy/switchboard, plan/switchboard.md §7). Registered
  // only while paired; on pairing it selects itself. A prompt goes out as a channel message tagged
  // [thread:<id>]; a reply whose markdown starts with that tag (or that carries `thread`) goes back to the thread.
  const TAG = /^\s*\[thread:([\w-]+)\]\s*/;
  const replies = new Map();
  const context = (c) => {
    const at = c?.kind === "prose" ? "typed as a prompt cell (" + c.after + ") in " + c.module
      : "an annotation" + (c?.cell ? " on cell `" + c.cell + "`" : "") + " in " + (c?.module ?? "?") + (c?.quote ? ', quoting "' + c.quote + '"' : "");
    return "(switchboard thread, " + at + ")\ncontext: " + JSON.stringify(c ?? {}).slice(0, 3000);
  };
  const listener = {
    id: "claude-code",
    label: "Claude",
    icon: "✳",
    order: 20,
    send: ({ thread, text, context: c, reply }) => {
      if (!cc_ws.ws || cc_status.value !== "connected") throw new Error("Claude Code is not paired");
      replies.set(thread, reply);
      const content = "[thread:" + thread + "] " + text + "\n\n" + context(c) +
        "\nReply with the reply tool and start the markdown with [thread:" + thread + "] so it lands in this thread.";
      cc_messages.value = cc_messages.value.concat([{ role: "user", content, thread, timestamp: Date.now() }]);
      cc_messages.dispatchEvent(new Event("input"));
      cc_ws.ws.send(JSON.stringify({ type: "message", content, thread }));
    }
  };
  let seen = cc_messages.value.length;
  const onMessages = () => {
    const all = cc_messages.value;
    for (const m of all.slice(seen)) {
      if (m.role !== "assistant") continue;
      const tagged = TAG.exec(String(m.content ?? ""));
      const id = m.thread ?? tagged?.[1];
      const reply = id && replies.get(id);
      if (reply) reply(tagged && tagged[1] === id ? String(m.content).slice(tagged[0].length) : m.content);
    }
    seen = all.length;
  };
  let remove = null;
  const takeOver = async () => {
    const g = plugins.get("switchboard_destination");
    try {
      const step = await g.next();
      const [input] = step.done ? [] : await step.value;
      if (input && input.value !== listener.id) { input.value = listener.id; input.dispatchEvent(new Event("input")); }
    } finally { g.return?.(); }
  };
  const onStatus = () => {
    if (cc_status.value === "connected") {
      if (!remove) { remove = plugins.add("switchboard_listeners", listener, { invalidation }); takeOver(); }
    } else if (remove) { remove(); remove = null; }
  };
  cc_messages.addEventListener("input", onMessages);
  cc_status.addEventListener("input", onStatus);
  invalidation.then(() => {
    cc_messages.removeEventListener("input", onMessages);
    cc_status.removeEventListener("input", onStatus);
    remove?.();
  });
  onStatus();
  return listener;
};
export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };

  main.define("module @tomlarkworthy/module-map", async () => runtime.module((await import("/@tomlarkworthy/module-map.js?v=4")).default));  
  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));  
  main.define("module @tomlarkworthy/observablejs-toolchain", async () => runtime.module((await import("/@tomlarkworthy/observablejs-toolchain.js?v=4")).default));  
  main.define("module @tomlarkworthy/local-change-history", async () => runtime.module((await import("/@tomlarkworthy/local-change-history.js?v=4")).default));  
  main.define("module @tomlarkworthy/runtime-sdk", async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));  
  main.define("module d/57d79353bac56631@44", async () => runtime.module((await import("/d/57d79353bac56631@44.js?v=4")).default));  
  main.define("module @tomlarkworthy/summarizejs", async () => runtime.module((await import("/@tomlarkworthy/summarizejs.js?v=4")).default));  
  main.define("module @tomlarkworthy/file-sync", async () => runtime.module((await import("/@tomlarkworthy/file-sync.js?v=4")).default));
  main.define("module @tomlarkworthy/plugin-registry", async () => runtime.module((await import("/@tomlarkworthy/plugin-registry.js?v=4")).default));
  $def("_1bqkaa9", "cc_chat", ["cc_ws","cc_messages","Event","viewof voiceEnabled","cc_activity","md","Node","cc_status","cc_switchboardListener"], _1bqkaa9);  
  $def("_3pyde8", "fileSyncPanel", ["htl","viewof directory","viewof syncEnabled","viewof disassemble","syncStatus"], _3pyde8);  
  $def("_89yhhv", "cc_doc_watches", ["md"], _89yhhv);  
  $def("_1fzl8do", "cc_watch_table", ["Inputs","cc_watches"], _1fzl8do);  
  $def("_a2a9p5", "cc_doc_overview", ["md"], _a2a9p5);  
  $def("_rq4lln", "cc_doc_state", ["md"], _rq4lln);  
  $def("_htme50", "cc_config", [], _htme50);  
  $def("_3ktj0x", "cc_notebook_id", ["location"], _3ktj0x);  
  $def("_3d7rcd", "cc_activity", ["Inputs"], _3d7rcd);  
  $def("_1kt3w30", "cc_status", ["Inputs"], _1kt3w30);  
  $def("_vs7fhb", "cc_messages", ["Inputs"], _vs7fhb);  
  $def("_15zy1v1", "cc_doc_lookup", ["md"], _15zy1v1);  
  $def("_1mfsvnj", "cc_find_module", ["viewof currentModules"], _1mfsvnj);  
  $def("_1cw0xck", "cc_serialize_value", ["summarizeJS"], _1cw0xck);  
  $def("_em1684", "cc_doc_watchers", ["md"], _em1684);  
  $def("_aaoorg", "cc_watchers", ["cc_find_module","cc_module","lookupVariable","cc_serialize_value","viewof cc_watches","Event","observe","invalidation"], _aaoorg);  
  $def("_18tgyaa", "cc_doc_handlers", ["md"], _18tgyaa);  
  $def("_wsgvw8", "cc_handle_get_variable", ["cc_find_module","lookupVariable","cc_serialize_value"], _wsgvw8);  
  $def("_os9fet", "cc_handle_define_variable", ["cc_find_module","realize","cc_watchers"], _os9fet);  
  $def("_1gvixop", "cc_handle_define_cell", ["cc_find_module","compile","realize","cc_watchers"], _1gvixop);  
  $def("_15tmvtb", "test_define_cell_over_an_implicit_reference", ["createModule","runtime","cc_find_module","cc_handle_define_cell","deleteModule"], _15tmvtb);  
  $def("_1xkaywh", "cc_handle_delete_variable", ["cc_find_module","lookupVariable"], _1xkaywh);  
  $def("_1c0824h", "cc_handle_list_variables", ["cc_find_module"], _1c0824h);  
  $def("_1fw44m5", "cc_handle_list_cells", ["cc_find_module"], _1fw44m5);  
  $def("_ivi416", "cc_handle_run_tests", ["cc_find_module"], _ivi416);  
  $def("_rtnm01", "test_run_tests_names_the_module_that_holds_the_test", ["createModule","runtime","cc_find_module","cc_handle_run_tests","deleteModule"], _rtnm01);  
  $def("_ekri0k", "cc_handle_create_module", ["createModule"], _ekri0k);  
  $def("_vky6eh", "cc_handle_delete_module", ["deleteModule"], _vky6eh);  
  $def("_opk97n", "cc_handle_eval", ["cc_serialize_value"], _opk97n);  
  $def("_vi5hlb", "cc_handle_fork", ["exportToHTML","runtime"], _vi5hlb);  
  $def("_pw9yec", "cc_handle_watch", ["cc_watchers"], _pw9yec);  
  $def("_1it7xms", "cc_handle_unwatch", ["cc_watchers"], _1it7xms);  
  $def("_1x4zt14", "cc_doc_dispatch", ["md"], _1x4zt14);  
  $def("_40i496", "viewof mcpTools", ["Inputs"], _40i496);  
  $def("_1mh3bpb", "mcpTools", ["Generators","viewof mcpTools"], _1mh3bpb);  
  $def("_mcpprov", "mcpToolProviders", ["plugins"], _mcpprov);
  $def("_bzq7u5", null, ["viewof mcpTools","mcpToolProviders","Event"], _bzq7u5);
  $def("_mcpfsync", "fileSyncToolProvider", ["plugins","directory","syncStatus","invalidation"], _mcpfsync);
  $def("_mcpsend", "cc_tools_sync", ["cc_ws","viewof mcpTools","invalidation"], _mcpsend);
  $def("_npplqm", "cc_handle_call_tool", ["viewof mcpTools","cc_watchers","runtime"], _npplqm);  
  $def("_ptgn2x", "cc_command_handlers", ["runtime","cc_handle_get_variable","cc_handle_define_variable","cc_handle_define_cell","cc_handle_delete_variable","cc_handle_delete_cell","cc_handle_update_cell","cc_handle_list_variables","cc_handle_list_cells","cc_handle_run_tests","cc_handle_create_module","cc_handle_delete_module","cc_handle_eval","cc_handle_fork","cc_handle_export_module","cc_handle_watch","cc_handle_unwatch","cc_handle_call_tool"], _ptgn2x);  
  $def("_1g08tci", "cc_ws", ["cc_config","location","cc_status","Event","viewof mcpTools","cc_notebook_id","cc_watchers","viewof cc_watches","cc_messages","cc_activity","cc_command_handlers","invalidation"], _1g08tci);  
  $def("_agu8h7", "cc_doc_side_effects", ["md"], _agu8h7);  
  $def("_d9cyj2", "cc_change_forwarder", ["cc_ws","viewof history","cc_status","invalidation","cc_find_module","runtime"], _d9cyj2);  
  $def("_56tjlo", "cc_voice", ["voiceEnabled","KeyboardEvent","SpeechSynthesisUtterance","invalidation"], _56tjlo);  
  $def("_jynll5", "viewof cc_watches", ["Inputs"], _jynll5);  
  $def("_p3qul6", "cc_watches", ["Generators","viewof cc_watches"], _p3qul6);  
  $def("_tt702v", "viewof cc_module", ["thisModule"], _tt702v);  
  $def("_1irnjnp", "cc_module", ["Generators","viewof cc_module"], _1irnjnp);  
  $def("_1tgi7r0", "viewof voiceEnabled", ["Event"], _1tgi7r0);  
  $def("_1s1etz", "voiceEnabled", ["Generators","viewof voiceEnabled"], _1s1etz);  
  $def("_1to0771", "cc_handle_delete_cell", ["cc_find_module"], _1to0771);  
  $def("_oq4akv", "cc_handle_update_cell", ["cc_find_module","compile","realize"], _oq4akv);  
  $def("_1cr62pr", "cc_handle_export_module", ["exportToHTML"], _1cr62pr);  
  main.define("viewof currentModules", ["module @tomlarkworthy/module-map", "@variable"], (_, v) => v.import("viewof currentModules", _));  
  main.define("currentModules", ["module @tomlarkworthy/module-map", "@variable"], (_, v) => v.import("currentModules", _));  
  main.define("moduleMap", ["module @tomlarkworthy/module-map", "@variable"], (_, v) => v.import("moduleMap", _));  
  main.define("exportToHTML", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("exportToHTML", _));  
  main.define("compile", ["module @tomlarkworthy/observablejs-toolchain", "@variable"], (_, v) => v.import("compile", _));  
  main.define("viewof history", ["module @tomlarkworthy/local-change-history", "@variable"], (_, v) => v.import("viewof history", _));  
  main.define("history", ["module @tomlarkworthy/local-change-history", "@variable"], (_, v) => v.import("history", _));  
  main.define("viewof runtime_variables", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("viewof runtime_variables", _));  
  main.define("runtime_variables", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime_variables", _));  
  main.define("observe", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("observe", _));  
  main.define("realize", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("realize", _));  
  main.define("createModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("createModule", _));  
  main.define("deleteModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("deleteModule", _));  
  main.define("lookupVariable", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("lookupVariable", _));  
  main.define("thisModule", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("thisModule", _));  
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk", "@variable"], (_, v) => v.import("runtime", _));  
  main.define("hash", ["module d/57d79353bac56631@44", "@variable"], (_, v) => v.import("hash", _));  
  main.define("summarizeJS", ["module @tomlarkworthy/summarizejs", "@variable"], (_, v) => v.import("summarizeJS", _));  
  main.define("viewof directory", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("viewof directory", _));  
  main.define("directory", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("directory", _));  
  main.define("viewof disassemble", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("viewof disassemble", _));  
  main.define("disassemble", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("disassemble", _));  
  $def("_ccswitch", "cc_switchboardListener", ["plugins","cc_ws","cc_status","cc_messages","invalidation"], _ccswitch);
  main.define("plugins", ["module @tomlarkworthy/plugin-registry", "@variable"], (_, v) => v.import("plugins", _));
  main.define("viewof syncEnabled", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("viewof syncEnabled", _));  
  main.define("syncEnabled", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("syncEnabled", _));  
  main.define("syncStatus", ["module @tomlarkworthy/file-sync", "@variable"], (_, v) => v.import("syncStatus", _));
  return main;
}
