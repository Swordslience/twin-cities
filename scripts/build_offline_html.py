#!/usr/bin/env python3
"""Build a true zero-server, double-click file:// HTML package for Lesson 10 Twin Cities.

Outputs:
  - 双城纪_免服务器直开.html  (double-click directly in Edge/Chrome, NO port / NO server!)
  - offline_bundle/
      - vfs_shim.js           (file:// virtual filesystem + Draco Worker polyfill)
      - app_bundle.js         (esbuild classic IIFE bundle of Three.js + app modules)
      - chunks/*.js           (lazy on-demand classic <script> binary asset chunks)

Re-run this script anytime after Astra or Neon updates models/textures/JS:
  python scripts/build_offline_html.py
"""

from __future__ import annotations

import base64
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_HTML = ROOT / "双城纪_免服务器直开.html"
BUNDLE_DIR = ROOT / "offline_bundle"
CHUNKS_DIR = BUNDLE_DIR / "chunks"

MIME_OVERRIDES = {
    ".glb": "model/gltf-binary",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".hdr": "application/octet-stream",
    ".mp3": "audio/mpeg",
    ".wasm": "application/wasm",
    ".js": "application/javascript",
}


def get_mime(path: Path) -> str:
    return MIME_OVERRIDES.get(path.suffix.lower()) or (
        mimetypes.guess_type(str(path))[0] or "application/octet-stream"
    )


def bundle_app_js() -> None:
    out_js = BUNDLE_DIR / "app_bundle.js"
    cmd = [
        "cmd", "/c",
        "npx", "--yes", "esbuild",
        "js/tc_app.js",
        "--bundle",
        "--format=iife",
        "--target=es2020",
        "--charset=utf8",
        "--alias:three=./vendor/three/build/three.module.js",
        "--alias:three/addons=./vendor/three/jsm",
        f"--outfile={out_js}",
    ]
    if os.environ.get("ESBUILD_BINARY_PATH"):
        cmd=[os.environ["ESBUILD_BINARY_PATH"],*cmd[5:]]
    print("[1/4] Bundling ES modules into classic IIFE via esbuild...")
    res = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        print(res.stdout)
        print(res.stderr, file=sys.stderr)
        raise RuntimeError(f"esbuild failed with exit code {res.returncode}")
    print(f"      -> {out_js.relative_to(ROOT)} ({out_js.stat().st_size / 1024:.1f} KB)")


def collect_chunk_groups() -> dict[str, list[Path]]:
    groups: dict[str, list[Path]] = {}

    # 1. Draco decoder binaries & wrapper
    draco_dir = ROOT / "vendor/three/jsm/libs/draco/gltf"
    groups["chunk_draco"] = sorted(
        p for p in draco_dir.glob("*") if p.is_file() and p.suffix.lower() in {".js", ".wasm"}
    )

    # 2. Audio (preloaded so HTMLAudioElement.play() works synchronously!)
    audio_dir = ROOT / "assets/audio"
    groups["chunk_audio"] = sorted(p for p in audio_dir.glob("*.mp3") if p.is_file())

    # 3. Axis stones + waternormals
    axis_files = sorted(p for p in (ROOT / "assets/axis").glob("*") if p.is_file())
    wn = ROOT / "assets/textures/waternormals.jpg"
    if wn.exists():
        axis_files.append(wn)
    groups["chunk_axis"] = axis_files

    # 4. Real HDRI sky dome (only fetched on non-fast tiers!)
    hdr = ROOT / "assets/textures/kloofendal_48d.hdr"
    if hdr.exists():
        groups["chunk_hdr"] = [hdr]

    # 5. Each compressed GLB in models_opt gets its own chunk (big ones) or grouped (small Rome GLBs)
    opt_dir = ROOT / "assets/models_opt"
    small_models: list[Path] = []
    for p in sorted(opt_dir.glob("*.glb")):
        if p.stat().st_size >= 2 * 1024 * 1024:
            groups[f"chunk_model_{p.stem}"] = [p]
        else:
            small_models.append(p)
    if small_models:
        groups["chunk_models_small"] = small_models

    # 6. Progressive Tripo fine assets grouped by LOD level so close LOD only loads on zoom!
    fine_dir = ROOT / "assets/fine"
    for lod in ("far", "medium", "close"):
        picked = sorted(fine_dir.glob(f"*-{lod}.glb"))
        files = []
        for item in picked:
            if item.stem.startswith("memorial-"):
                groups["chunk_sq_" + item.stem] = [item]
            else:
                files.append(item)
        if files:
            groups[f"chunk_fine_{lod}"] = files
    other_fine = sorted(
        p for p in fine_dir.glob("*.glb")
        if not any(p.name.endswith(f"-{lod}.glb") for lod in ("far", "medium", "close"))
    )
    if other_fine:
        groups["chunk_fine_other"] = other_fine

    # 7. High-res PBR textures split into ~12 MB chunks
    pbr_dir = ROOT / "assets/textures/pbr"
    cur_bucket: list[Path] = []
    cur_bytes = 0
    bucket_idx = 1
    for p in sorted(pbr_dir.glob("*")):
        if not p.is_file():
            continue
        sz = p.stat().st_size
        if cur_bucket and cur_bytes + sz > 12 * 1024 * 1024:
            groups[f"chunk_pbr_{bucket_idx:02d}"] = cur_bucket
            bucket_idx += 1
            cur_bucket = []
            cur_bytes = 0
        cur_bucket.append(p)
        cur_bytes += sz
    if cur_bucket:
        groups[f"chunk_pbr_{bucket_idx:02d}"] = cur_bucket

    # 8. Fast-tier PBR textures (only loaded when ?quality=fast!)
    pbr_fast_dir = ROOT / "assets/textures/pbr_fast"
    if pbr_fast_dir.exists():
        fast_files = sorted(p for p in pbr_fast_dir.glob("*") if p.is_file())
        if fast_files:
            groups["chunk_pbr_fast"] = fast_files

    return groups


def write_chunks(groups: dict[str, list[Path]]) -> dict[str, list[str]]:
    print("[2/4] Packing runtime assets into lazy classic <script> chunks...")
    if CHUNKS_DIR.exists():
        shutil.rmtree(CHUNKS_DIR)
    CHUNKS_DIR.mkdir(parents=True, exist_ok=True)

    # manifest: rel_path -> [chunk_rel_url, mime]
    manifest: dict[str, list[str]] = {}
    total_raw = 0
    total_chunk_js = 0

    for chunk_name, files in groups.items():
        if not files:
            continue
        chunk_file = CHUNKS_DIR / f"{chunk_name}.js"
        chunk_url = f"offline_bundle/chunks/{chunk_name}.js"
        lines = [
            "(function(){",
            "  var R = window.__TC_VFS_RAW__ || (window.__TC_VFS_RAW__ = Object.create(null));",
        ]
        for fpath in files:
            rel = fpath.relative_to(ROOT).as_posix()
            raw = fpath.read_bytes()
            total_raw += len(raw)
            b64 = base64.b64encode(raw).decode("ascii")
            mime = get_mime(fpath)
            manifest[rel] = [chunk_url, mime]
            lines.append(f"  R[{json.dumps(rel)}] = {json.dumps(b64)};")
        lines.append("})();\n")
        content = "\n".join(lines)
        chunk_file.write_text(content, encoding="utf-8")
        total_chunk_js += len(content.encode("utf-8"))
        print(f"      -> {chunk_url} ({len(files)} files, {chunk_file.stat().st_size / (1024*1024):.2f} MB)")

    print(f"      Total assets: {len(manifest)} files, {total_raw / (1024*1024):.2f} MB binary -> {total_chunk_js / (1024*1024):.2f} MB JS chunks")
    return manifest


def write_vfs_shim(manifest: dict[str, list[str]]) -> None:
    print("[3/4] Generating file:// Virtual File System & Draco Worker shim...")
    manifest_json = json.dumps(manifest, separators=(",", ":"), ensure_ascii=False)
    shim = f"""(function(){{
  'use strict';
  var INDEX = {manifest_json};
  var RAW = window.__TC_VFS_RAW__ || (window.__TC_VFS_RAW__ = Object.create(null));
  var BLOBS = Object.create(null);
  var CHUNK_PROMISES = Object.create(null);
  var LOADED_CHUNKS = Object.create(null);
  if (Object.keys(RAW).length) {{
    for (var k in RAW) {{
      if (INDEX[k]) LOADED_CHUNKS[INDEX[k][0]] = true;
    }}
  }}

  function normPath(input) {{
    if (!input) return null;
    var s = typeof input === 'string' ? input : (input.url || String(input));
    if (!s || s.indexOf('blob:') === 0 || s.indexOf('data:') === 0) return null;
    if (s.indexOf('http://') === 0 || s.indexOf('https://') === 0) return null;
    if (s.indexOf('file://') === 0) {{
      var m = s.match(/(?:assets|vendor)\\/.+$/);
      if (m) s = m[0];
    }}
    s = s.split('?')[0].split('#')[0].replace(/^\\.\\//, '').replace(/^\\//, '');
    if (INDEX[s]) return s;
    try {{
      var dec = decodeURIComponent(s);
      if (INDEX[dec]) return dec;
    }} catch (_) {{}}
    return null;
  }}

  function decodeB64(b64) {{
    if (typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(b64);
    var bin = atob(b64);
    var len = bin.length;
    var out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    return out;
  }}

  function loadChunk(chunkUrl) {{
    if (LOADED_CHUNKS[chunkUrl]) return Promise.resolve();
    if (CHUNK_PROMISES[chunkUrl]) return CHUNK_PROMISES[chunkUrl];
    var p = new Promise(function(resolve, reject) {{
      var el = document.createElement('script');
      el.src = chunkUrl;
      el.async = true;
      el.onload = function() {{
        LOADED_CHUNKS[chunkUrl] = true;
        delete CHUNK_PROMISES[chunkUrl];
        if (el.parentNode) el.parentNode.removeChild(el);
        resolve();
      }};
      el.onerror = function() {{
        delete CHUNK_PROMISES[chunkUrl];
        reject(new Error('Offline chunk load failed: ' + chunkUrl));
      }};
      document.head.appendChild(el);
    }});
    CHUNK_PROMISES[chunkUrl] = p;
    return p;
  }}

  function getBytesAsync(rel) {{
    var entry = INDEX[rel];
    if (!entry) return Promise.reject(new Error('Not in VFS: ' + rel));
    var chunkUrl = entry[0], mime = entry[1];
    function extract() {{
      if (RAW[rel] !== undefined) {{
        var bytes = decodeB64(RAW[rel]);
        delete RAW[rel];
        return {{ bytes: bytes, mime: mime }};
      }}
      if (BLOBS[rel]) {{
        return fetchOrig(BLOBS[rel]).then(function(r){{ return r.arrayBuffer(); }}).then(function(ab){{
          return {{ bytes: new Uint8Array(ab), mime: mime }};
        }});
      }}
      // Re-load chunk if another request consumed RAW earlier without blob cache
      LOADED_CHUNKS[chunkUrl] = false;
      return loadChunk(chunkUrl).then(function() {{
        var bytes = decodeB64(RAW[rel]);
        delete RAW[rel];
        return {{ bytes: bytes, mime: mime }};
      }});
    }}
    if (RAW[rel] !== undefined || BLOBS[rel]) return Promise.resolve(extract());
    return loadChunk(chunkUrl).then(extract);
  }}

  function getBlobUrlSyncIfReady(rel) {{
    if (BLOBS[rel]) return BLOBS[rel];
    if (RAW[rel] !== undefined) {{
      var bytes = decodeB64(RAW[rel]);
      delete RAW[rel];
      BLOBS[rel] = origCreateObjURL(new OrigBlob([bytes], {{ type: INDEX[rel][1] }}));
      return BLOBS[rel];
    }}
    return null;
  }}

  function getBlobUrlAsync(rel) {{
    var ready = getBlobUrlSyncIfReady(rel);
    if (ready) return Promise.resolve(ready);
    return getBytesAsync(rel).then(function(item) {{
      if (!BLOBS[rel]) {{
        BLOBS[rel] = origCreateObjURL(new OrigBlob([item.bytes], {{ type: item.mime }}));
      }}
      return BLOBS[rel];
    }});
  }}

  // 1. Capture text Blobs so file:// Worker polyfill can execute DRACOLoader WASM cleanly!
  var OrigBlob = window.Blob;
  var blobTextMap = new Map();
  var origCreateObjURL = URL.createObjectURL.bind(URL);
  window.Blob = function(parts, opts) {{
    var b = new OrigBlob(parts, opts);
    if (Array.isArray(parts) && parts.length && typeof parts[0] === 'string') {{
      b.__tcText = parts.join('');
    }}
    return b;
  }};
  window.Blob.prototype = OrigBlob.prototype;
  URL.createObjectURL = function(obj) {{
    var u = origCreateObjURL(obj);
    if (obj && obj.__tcText !== undefined) blobTextMap.set(u, obj.__tcText);
    return u;
  }};

  // 2. Main-thread Worker fallback ONLY when native Worker is blocked by file:// null-origin!
  var OrigWorker = window.Worker;
  function createInPageWorker(code) {{
    var workerOnMessage = null;
    var terminated = false;
    var queue = [];
    var ready = false;
    var api = {{
      onmessage: null,
      onerror: null,
      postMessage: function(msg) {{
        if (terminated) return;
        var cloned = msg;
        if (msg && msg.type === 'init' && msg.decoderConfig) {{
          cloned = {{ type: 'init', decoderConfig: Object.assign({{}}, msg.decoderConfig) }};
        }}
        if (!ready) {{ queue.push(cloned); return; }}
        setTimeout(function() {{
          if (!terminated && workerOnMessage) workerOnMessage({{ data: cloned }});
        }}, 0);
      }},
      terminate: function() {{ terminated = true; queue.length = 0; }},
      addEventListener: function(t, fn) {{ if (t === 'message') api.onmessage = fn; }},
      removeEventListener: function() {{}},
    }};
    var workerSelf = Object.create(window);
    workerSelf.postMessage = function(data) {{
      if (terminated) return;
      setTimeout(function() {{
        if (!terminated && api.onmessage) api.onmessage({{ data: data }});
      }}, 0);
    }};
    workerSelf.importScripts = function() {{}};
    Object.defineProperty(workerSelf, 'onmessage', {{
      get: function() {{ return workerOnMessage; }},
      set: function(fn) {{ workerOnMessage = fn; }},
    }});
    try {{
      var runner = new Function('self', 'var onmessage;\\n' + code + '\\n;if (typeof onmessage === "function") self.onmessage = onmessage;');
      runner(workerSelf);
      ready = true;
      while (queue.length) {{
        var next = queue.shift();
        api.postMessage(next);
      }}
    }} catch (err) {{
      console.error('[Offline Worker Error]', err);
      if (api.onerror) api.onerror(err);
    }}
    return api;
  }}

  window.Worker = function(url, opts) {{
    if (location.protocol !== 'file:') {{
      try {{ return new OrigWorker(url, opts); }} catch (_) {{}}
    }}
    var code = blobTextMap.get(url);
    if (code) return createInPageWorker(code);
    return new OrigWorker(url, opts);
  }};

  // 3. Intercept window.fetch for GLTFLoader, RGBELoader, DRACOLoader, FileLoader
  var fetchOrig = window.fetch.bind(window);
  window.fetch = function(input, init) {{
    var urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    if (urlStr.indexOf('/api/') === 0) {{
      // Pure offline mode: fall back immediately to built-in historical Q&A / pre-generated audio
      return Promise.resolve(new Response(JSON.stringify({{ live: false }}), {{
        status: 503,
        headers: {{ 'Content-Type': 'application/json' }},
      }}));
    }}
    var rel = normPath(input);
    if (rel) {{
      return getBytesAsync(rel).then(function(item) {{
        return new Response(item.bytes, {{
          status: 200,
          headers: {{ 'Content-Type': item.mime }},
        }});
      }});
    }}
    return fetchOrig(input, init);
  }};

  // 4. Intercept HTMLImageElement.prototype.src so Three.js ImageLoader loads textures via same-origin blob: URLs (ZERO WebGL taint!)
  var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (imgDesc && imgDesc.set) {{
    Object.defineProperty(HTMLImageElement.prototype, 'src', {{
      configurable: true,
      enumerable: true,
      get: function() {{ return imgDesc.get.call(this); }},
      set: function(val) {{
        var rel = normPath(val);
        if (!rel) return imgDesc.set.call(this, val);
        var selfImg = this;
        var syncUrl = getBlobUrlSyncIfReady(rel);
        if (syncUrl) return imgDesc.set.call(selfImg, syncUrl);
        getBlobUrlAsync(rel).then(function(blobUrl) {{
          imgDesc.set.call(selfImg, blobUrl);
        }}).catch(function(err) {{
          console.error('[Offline Image Error]', rel, err);
          selfImg.dispatchEvent(new Event('error'));
        }});
      }},
    }});
  }}

  // 5. Intercept HTMLMediaElement.prototype.src so pre-generated Doubao TTS .mp3 files play offline!
  var mediaDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  if (mediaDesc && mediaDesc.set) {{
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {{
      configurable: true,
      enumerable: true,
      get: function() {{ return mediaDesc.get.call(this); }},
      set: function(val) {{
        var rel = normPath(val);
        if (!rel) return mediaDesc.set.call(this, val);
        var selfMedia = this;
        var syncUrl = getBlobUrlSyncIfReady(rel);
        if (syncUrl) return mediaDesc.set.call(selfMedia, syncUrl);
        getBlobUrlAsync(rel).then(function(blobUrl) {{
          mediaDesc.set.call(selfMedia, blobUrl);
        }}).catch(function() {{}});
      }},
    }});
  }}

  window.__TC_OFFLINE_READY__ = true;
}})();
"""
    shim_path = BUNDLE_DIR / "vfs_shim.js"
    shim_path.write_text(shim, encoding="utf-8")
    print(f"      -> {shim_path.relative_to(ROOT)} ({shim_path.stat().st_size / 1024:.1f} KB)")


def write_offline_html() -> None:
    print("[4/4] Writing double-click zero-server HTML...")
    src_html = (ROOT / "index.html").read_text(encoding="utf-8")
    css_text = (ROOT / "css/cinema.css").read_text(encoding="utf-8")

    # Inline CSS directly (zero external CSS requests)
    html = re.sub(
        r'<link\s+rel="stylesheet"\s+href="css/cinema\.css"\s*/?>',
        lambda _: f"<style>\n{css_text}\n  </style>",
        src_html,
    )
    # Remove importmap (not needed for classic IIFE bundle)
    html = re.sub(r'\s*<script\s+type="importmap">[\s\S]*?</script>', "", html)
    # Replace module entry with classic VFS + preloaded audio + bundled app!
    classic_scripts = (
        '  <script src="offline_bundle/chunks/chunk_audio.js"></script>\n'
        '  <script src="offline_bundle/vfs_shim.js"></script>\n'
        '  <script src="offline_bundle/app_bundle.js"></script>'
    )
    html = re.sub(
        r'<script\s+type="module"\s+src="js/tc_app\.js"\s*></script>',
        classic_scripts,
        html,
    )
    OUT_HTML.write_text(html, encoding="utf-8")
    print(f"      -> {OUT_HTML.name} ({OUT_HTML.stat().st_size / 1024:.1f} KB)")


def main() -> None:
    BUNDLE_DIR.mkdir(parents=True, exist_ok=True)
    bundle_app_js()
    groups = collect_chunk_groups()
    manifest = write_chunks(groups)
    write_vfs_shim(manifest)
    write_offline_html()
    print("\n[DONE] Double-click 双城纪_免服务器直开.html directly (ZERO server / ZERO port needed!).")


if __name__ == "__main__":
    main()

