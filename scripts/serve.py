"""
Local Cinema Server + Secure Runtime AI & Doubao TTS 2.0 Proxy — Part ②《双城纪》
- Runs on dedicated port 8766 (does NOT conflict with Part ③ on 8765!)
- Serves all Draco GLBs, PBR textures, offline MP3 voiceovers, & vendored Three.js 100% locally.
- `/api/ai-chat`: Dynamically reads local Ark/DeepSeek key (`deepseek-v4-1-flash-260910`) in memory ONLY.
- `/api/tts`: Dynamically reads local Doubao Seed-TTS 2.0 key in memory ONLY, streams MP3 audio for
  3 live historical personas: Primus (罗马管家), Artisan (考工大匠), Tutor (高考导师).
"""
import os
import re
import json
import base64
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL_KEY_DOC = os.path.expanduser(r"~\.gemini\config\local_api_keys.md")
TTS_URL = "https://openspeech.bytedance.com/api/v3/tts/unidirectional"


def _read_key_doc():
    if os.path.exists(LOCAL_KEY_DOC):
        try:
            with open(LOCAL_KEY_DOC, "r", encoding="utf-8") as f:
                return f.read()
        except Exception:
            pass
    return ""


def load_local_ark_runtime():
    api_key = os.environ.get("ARK_API_KEY", "").strip()
    base_url = os.environ.get("ARK_BASE_URL", "https://ark.cn-beijing.volces.com/api/v3").strip()
    model = os.environ.get("ARK_MODEL", "deepseek-v4-1-flash-260910").strip()
    if not api_key:
        txt = _read_key_doc()
        m_key = re.search(r"Authorization:\s*Bearer\s+([A-Za-z0-9_\-]+)", txt)
        m_url = re.search(r"Base URL\*\*:\s*`([^`]+)`", txt)
        if m_key:
            api_key = m_key.group(1).strip()
        if m_url:
            base_url = m_url.group(1).strip()
    return api_key, base_url, model


def load_local_tts_runtime():
    key = os.environ.get("DOUBAO_TTS_API_KEY", "").strip()
    if not key:
        txt = _read_key_doc()
        m = re.search(r"x-api-key:\s*([A-Za-z0-9_\-]+)", txt)
        if m:
            key = m.group(1).strip()
    return key


class TwinCitiesHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PROJ, **kwargs)

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".glb": "model/gltf-binary",
        ".wasm": "application/wasm",
        ".webp": "image/webp",
        ".mp3": "audio/mpeg",
        ".json": "application/json; charset=utf-8",
    }

    def log_message(self, format, *args):
        try:
            super().log_message(format, *args)
        except Exception:
            pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8", errors="ignore")
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {}

        if self.path == "/api/ai-chat":
            self._handle_ai_chat(payload)
        elif self.path == "/api/tts":
            self._handle_live_tts(payload)
        else:
            self.send_error(404)

    def _handle_ai_chat(self, payload):
        question = (payload.get("question") or "").strip()[:400]
        role = payload.get("role", "primus")
        api_key, base_url, model = load_local_ark_runtime()

        if not api_key or not question:
            self._send_json({"live": False, "reply": ""})
            return

        if role == "primus":
            sys_prompt = (
                "你是公元1世纪古罗马/庞贝的奴隶管家普里姆斯（Primus），受雇于格纳埃乌斯·阿雷乌斯·尼基迪乌斯·梅乌斯，"
                "正在带中国高中生参观五层复合式公寓（阿里阿娜·波利阿纳住宅，墙上刷着《拉丁铭文集》第4卷第138号租房广告）。"
                "请用精明热情、带生活烟火气的第一人称口吻回答（130~190字，适合朗读，不用Markdown星号），严守教材史实："
                "3世纪因人口剧增住房紧缺出现复合式公寓（4世纪近4.6万栋）、混凝土+拱券+希腊柱式结合、底层商铺前廊、二层宽敞楼上窄挤、高架渡槽与克洛阿卡大下水道及供水铅管。"
            )
        elif role == "artisan":
            sys_prompt = (
                "你是精通《周礼·考工记》与明清北京营建规制的古代营城大匠，正指着明清紫禁城中轴与考工记全息金线为高中生讲解。"
                "请用沉稳儒雅、画面感强的口吻回答（130~190字，适合朗读，不用Markdown星号），紧扣："
                "方九里、旁三门、九经九纬（经南北纬东西）、经涂九轨（轨为两轮间距）、左祖右社（天子面南而坐左东太庙右西社稷坛五色土）、面朝后市、市朝一夫（百步）；"
                "务必点明《考工记》为理想王城规制而非实测，明清北京是继承与创造性改造。"
            )
        else:
            sys_prompt = (
                "你是中国高中历史金牌教研导师，正在讲授选择性必修2第10课《古代的村落、集镇和城市》中西城市对比与古罗马民居。"
                "请紧扣高考高频考点与易错陷阱（中国礼制中轴以城为主 vs 西方依地形自治以市为主；小农经济+中央集权+儒家礼制 vs 商品经济+自治传统；"
                "罗马复合式公寓源于人口剧增住房紧缺，非民主政治或封建帝国产物），用清晰干练、适合课堂朗读的语言（140~200字，无Markdown星号）解答。"
            )

        req_body = json.dumps({
            "model": model,
            "thinking": {"type": "disabled"},
            "messages": [
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": question},
            ],
            "temperature": 0.65,
            "max_tokens": 420,
        }).encode("utf-8")

        try:
            req = urllib.request.Request(
                f"{base_url.rstrip('/')}/chat/completions",
                data=req_body,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {api_key}",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=10.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            reply = data["choices"][0]["message"]["content"].strip()
            self._send_json({"live": True, "reply": reply})
        except Exception:
            self._send_json({"live": False, "reply": ""})

    def _handle_live_tts(self, payload):
        text = re.sub(r"[*_#`>\[\]]+", "", (payload.get("text") or "").strip()).strip()[:500]
        role = payload.get("role", "primus")
        tts_key = load_local_tts_runtime()
        if not tts_key or not text:
            self.send_response(204)
            self.end_headers()
            return

        if role == "primus":
            speaker = "zh_male_liufei_uranus_bigtts"
            hint = "用精明热情、带生活烟火气的古罗马管家口吻娓娓道来"
            rate = -1
        elif role == "artisan":
            speaker = "zh_male_yuanboxiaoshu_uranus_bigtts"
            hint = "用沉稳沧桑、儒雅庄重的古代营城大匠口吻讲述"
            rate = -4
        else:
            speaker = "zh_male_ruyayichen_uranus_bigtts"
            hint = "用清晰干练、条理分明的高中历史金牌名师语气讲解"
            rate = 0

        body = json.dumps({
            "user": {"uid": "lesson10_twin_cities_live"},
            "req_params": {
                "text": text,
                "speaker": speaker,
                "audio_params": {"format": "mp3", "sample_rate": 24000, "speech_rate": rate},
                "additions": json.dumps({"context_texts": [hint]}, ensure_ascii=False),
            },
        }, ensure_ascii=False).encode("utf-8")

        try:
            req = urllib.request.Request(
                TTS_URL,
                data=body,
                headers={
                    "Content-Type": "application/json",
                    "x-api-key": tts_key,
                    "X-Api-Resource-Id": "seed-tts-2.0",
                },
                method="POST",
            )
            chunks = []
            with urllib.request.urlopen(req, timeout=25.0) as resp:
                raw = resp.read().decode("utf-8", errors="ignore")
            for line in raw.splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                    b64 = obj.get("data")
                    if isinstance(b64, str) and b64:
                        chunks.append(base64.b64decode(b64))
                except Exception:
                    continue
            mp3 = b"".join(chunks)
            if len(mp3) < 1000:
                self.send_response(204)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(mp3)))
            self.end_headers()
            self.wfile.write(mp3)
        except Exception:
            self.send_response(204)
            self.end_headers()

    def _send_json(self, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    port = int(os.environ.get("PORT", "8766"))
    # Concurrent texture and model requests can overflow the five-connection default on Windows.
    ThreadingHTTPServer.request_queue_size = 128
    srv = ThreadingHTTPServer(("127.0.0.1", port), TwinCitiesHandler)
    print(f"[TWIN CITIES CINEMA SERVER] Listening on http://127.0.0.1:{port}/index.html", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()

