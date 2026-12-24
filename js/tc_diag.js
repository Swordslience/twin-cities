// js/tc_diag.js — iOS 内存取证（仅 ?diag=1 启用；未启用时除一次 URL 解析外零开销）
// 1) WebGL 上传账本：拦截 bindBuffer/bufferData/bindTexture/texStorage2D/texImage2D/delete*，
//    实时估算 GPU 常驻字节。iOS 没有 performance.memory，这是唯一能拿到的“显存占用”。
// 2) 分阶段检查点：每个阶段边界同步写 localStorage（经 Storage 进程落盘，WebContent 被 jetsam
//    杀掉也不丢），下一次打开页面就能读出“最后一条 = 死亡阶段”。
const QS = new URLSearchParams(location.search);
const ON = QS.has('diag');
const K_RUN = 'tc_diag_run';
const K_PREV = 'tc_diag_prev';
const K_BEAT = 'tc_diag_beat';
const K_INFO = 'tc_diag_info';

let vbo = 0;
let tex = 0;
let installed = false;
const bufSize = new WeakMap();   // WebGLBuffer -> bytes
const texSize = new WeakMap();   // WebGLTexture -> bytes
const glState = new WeakMap();   // context -> {ab, eab, tex2d}

const toMB = n => Math.round((n / 1048576) * 10) / 10;

function ctxState(ctx) {
  let s = glState.get(ctx);
  if (!s) { s = { ab: null, eab: null, tex2d: null }; glState.set(ctx, s); }
  return s;
}

// 只按常见内部格式估算每像素字节；估偏不影响“阶段判定”，只影响绝对值。
function bytesPerPixel(fmt) {
  switch (fmt) {
    case 0x8051: case 0x8C41: return 3;                 // RGB8 / SRGB8
    case 0x8229: return 1;                              // R8
    case 0x822B: return 2;                              // RG8
    case 0x881A: return 8;                              // RGBA16F
    case 0x8814: return 16;                             // RGBA32F
    default: return 4;                                  // RGBA8 / SRGB8_ALPHA8 等
  }
}

function installLedger() {
  if (installed) return;
  installed = true;
  const P = window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype;
  if (!P) return;
  const hook = (name, before) => {
    const orig = P[name];
    if (typeof orig !== 'function') return;
    P[name] = function (...args) {
      try { before.call(this, args); } catch (_) {}
      return orig.apply(this, args);
    };
  };

  hook('bindBuffer', function (a) {
    const s = ctxState(this);
    if (a[0] === 0x8892) s.ab = a[1];        // ARRAY_BUFFER
    else if (a[0] === 0x8893) s.eab = a[1];  // ELEMENT_ARRAY_BUFFER
  });
  hook('bufferData', function (a) {
    const s = ctxState(this);
    const buf = a[0] === 0x8892 ? s.ab : (a[0] === 0x8893 ? s.eab : null);
    if (!buf) return;
    const d = a[1];
    const n = typeof d === 'number' ? d : ((d && d.byteLength) || 0);
    const prev = bufSize.get(buf) || 0;
    vbo += n - prev;
    bufSize.set(buf, n);
  });
  hook('deleteBuffer', function (a) {
    const b = a[0];
    if (!b) return;
    vbo -= bufSize.get(b) || 0;
    bufSize.delete(b);
  });
  hook('bindTexture', function (a) {
    const s = ctxState(this);
    if (a[0] === 0x0DE1) s.tex2d = a[1];     // TEXTURE_2D
  });
  const addTex = (t, n) => {
    if (!t) return;
    const prev = texSize.get(t) || 0;
    tex += n - prev;
    texSize.set(t, n);
  };
  hook('texStorage2D', function (a) {
    const s = ctxState(this);
    const faces = a[0] === 0x8513 ? 6 : 1;   // TEXTURE_CUBE_MAP
    const levels = a[1] | 0, fmt = a[2] | 0, w = a[3] | 0, h = a[4] | 0;
    if (w <= 0 || h <= 0) return;
    addTex(s.tex2d, w * h * bytesPerPixel(fmt) * (levels > 1 ? 1.3334 : 1) * faces);
  });
  hook('texImage2D', function (a) {
    const s = ctxState(this);
    let w = 0, h = 0;
    if (typeof a[3] === 'number') { w = a[3]; h = a[4]; }
    else { const src = a[a.length - 1]; if (!src) return; w = src.width || 0; h = src.height || 0; }
    if (w <= 0 || h <= 0) return;
    addTex(s.tex2d, w * h * 4);
  });
  hook('deleteTexture', function (a) {
    const t = a[0];
    if (!t) return;
    tex -= texSize.get(t) || 0;
    texSize.delete(t);
  });
}

function mark(stage, extra) {
  if (!ON) return;
  try {
    const e = { s: stage, t: Math.round(performance.now()), v: toMB(vbo), x: toMB(tex) };
    if (performance.memory) e.h = toMB(performance.memory.usedJSHeapSize);
    if (extra) Object.assign(e, extra);
    if (stage === 'beat') { localStorage.setItem(K_BEAT, JSON.stringify(e)); return; }
    const arr = JSON.parse(localStorage.getItem(K_RUN) || '[]');
    arr.push(e);
    while (arr.length > 140) arr.shift();
    localStorage.setItem(K_RUN, JSON.stringify(arr));
  } catch (_) {}
}

function boot() {
  try {
    const prev = localStorage.getItem(K_RUN);
    if (prev && prev !== '[]') localStorage.setItem(K_PREV, prev);  // 上一轮多半是被杀，保留现场
    localStorage.removeItem(K_RUN);
    localStorage.setItem(K_INFO, JSON.stringify({
      ua: navigator.userAgent, dpr: devicePixelRatio, vw: innerWidth, vh: innerHeight,
      mem: navigator.deviceMemory || null, at: Date.now()
    }));
  } catch (_) {}
  installLedger();
  mark('boot');
  const iv = setInterval(() => mark('beat'), 1000);
  addEventListener('pagehide', () => { clearInterval(iv); mark('exit'); }, { once: true });
}

if (ON) boot();

window.TCDiag = {
  on: ON,
  mark,
  stats: () => ({ vbo: toMB(vbo), tex: toMB(tex) }),
  clearHistory() {
    try {
      localStorage.removeItem(K_RUN); localStorage.removeItem(K_PREV);
      localStorage.removeItem(K_BEAT); localStorage.removeItem(K_INFO);
    } catch (_) {}
  }
};