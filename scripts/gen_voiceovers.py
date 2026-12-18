"""
Offline Documentary & Roleplay Voiceover Pre-Synthesizer — Part ②《双城纪》
Reads local Doubao Seed-TTS 2.0 credentials in memory ONLY from `~/.gemini/config/local_api_keys.md`
(NEVER hardcodes or exposes any key) and synthesizes offline MP3 classroom audio files into `assets/audio/`.
"""
import os
import re
import json
import base64
import urllib.request

PROJ = r"C:\Users\许伦华\.gemini\antigravity\scratch\lesson10_twin_cities"
AUDIO_DIR = os.path.join(PROJ, "assets", "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)
LOCAL_KEY_DOC = os.path.expanduser(r"~\.gemini\config\local_api_keys.md")
TTS_URL = "https://openspeech.bytedance.com/api/v3/tts/unidirectional"


def load_tts_key():
    key = os.environ.get("DOUBAO_TTS_API_KEY", "").strip()
    if not key and os.path.exists(LOCAL_KEY_DOC):
        with open(LOCAL_KEY_DOC, "r", encoding="utf-8") as f:
            txt = f.read()
        m = re.search(r"x-api-key:\s*([A-Za-z0-9_\-]+)", txt)
        if m:
            key = m.group(1).strip()
    return key


SCRIPTS = [
    ("shot_overview.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用厚重宏阔的电影历史纪录片旁白语气娓娓道来",
     "欢迎来到双城纪。此刻呈现在眼前的，是欧亚大陆东西两端最璀璨的帝国都城。左侧是明清北京的紫禁礼制中轴，方正严整、子午贯通；右侧是永恒之城古罗马的天、地、地下三层纵剖街区，依山势铺展、工程巍峨。同为帝国中枢，两座城市的肌理，却镌刻着截然不同的文明密码。"),

    ("shot_bj_axis.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用庄严沉稳的历史纪录片旁白语气讲述",
     "沿着明清北京的南北子午中轴向前推进：三阙午门巍然耸立，内金水河三座汉白玉拱桥横跨御道。请特别留意方位：天子坐北朝南而立，左手东侧为祭祀皇室祖先的太庙，即左祖；右手西侧为铺设五色土的社稷坛，即右社。越过宽广的朝堂广场，三层汉白玉须弥座高高托起太和殿，彰显以城为主、皇权居中的至高礼制。"),

    ("shot_bj_kaogongji.mp3", "zh_male_yuanboxiaoshu_uranus_bigtts", -3,
     "用沉稳儒雅的古代营城大匠语气娓娓道来",
     "匠人营国，方九里，旁三门，国中九经九纬，经涂九轨，左祖右社，面朝后市，市朝一夫。请牢记，周礼考工记记载的是周代理想化的王城规制，并非某一座实际城池的实测。点击下方七句原文，你可以亲眼看到明清北京如何继承左祖右社与面朝后市的礼制精髓，又如何在皇权膨胀中创造性地改造了这套古老蓝图。"),

    ("shot_bj_houshi.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用温和富有画面感的纪录片旁白语气讲述",
     "越过紫禁城北端的神武门，便来到了面朝后市格局中的后市。青灰筒瓦的四合院商铺沿棋盘街巷有序铺开，酒旗轻扬，钟鼓楼在中轴北端报时司晨。在重农抑商的礼制秩序里，商业虽然关乎民生，却被安放在皇宫朝堂之后；直到宋代以后，坊市界限才彻底打破。"),

    ("shot_rm_sky.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用恢弘震撼的史诗纪录片旁白语气讲述",
     "视线转向地中海畔的永恒之城古罗马。两层高的洞石半圆拱券渡槽凌空跨越街区，依靠精确的重力坡度，将数十公里外的山泉源源不断送入蓄水调节塔。山丘之巅矗立着带凹槽石柱与三角山花的希腊柱式神庙，广场旁则是三层拱券竞技场。混凝土、拱券与希腊柱式的结合，成就了西方城市公共建筑的典范。"),

    ("shot_rm_insula.mp3", "zh_male_liufei_uranus_bigtts", -2,
     "用热情精明、带点市井烟火气的公元一世纪罗马房东管家口吻讲述",
     "快往这边瞧！这栋五层复合式公寓，正是公元三世纪罗马人口暴涨、住房紧缺下的时代奇观。一层临街全是带拱券前廊的热食店与酒铺，墙垛上红字刷着庞贝拉丁铭文集第四卷第一百三十八号租房广告，找我奴隶管家普里姆斯就能签约！二层宽敞雅致，越往上层高越低、木楼板越拥挤——四世纪的罗马城，近四万六千栋民居大多长这样！"),

    ("shot_rm_underground.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用深沉惊叹的工程纪录片旁白语气讲述",
     "剖开罗马玄武岩大道下方八米的岩层，真正震撼后世的奇迹藏在地下。巨大的楔形拱石砌出克洛阿卡大下水道，内部空间宽敞高大，两侧修有石砌检修步道，便于工匠进入清理维修。路面雨水经青铜格栅与竖井汇入暗渠，而上方岩层中埋设的加压供水铅管，则将渡槽清泉输送至全城喷泉、中庭豪宅与公寓水池。"),

    ("shot_compare.mp3", "zh_male_ruyayichen_uranus_bigtts", -1,
     "用清晰干练、条理分明的高中历史金牌名师语气总结",
     "开启四色功能热力对比，中西古代城市的本质差异瞬间清晰。左侧明清北京，红色政治轴线如脊梁纵贯全城，橙色城墙严密护卫，背后是小农经济、中央集权与儒家礼制；右侧古罗马，没有僵硬的中轴，顺应山势自由展开，黄色商业街区与紫色神庙竞技场星罗棋布，背后是商品经济、自治传统与公共市民生活。记住共性加差异，高考对比大题稳拿满分！"),
]


def synthesize_one(key, fname, speaker, rate, hint, text):
    out_path = os.path.join(AUDIO_DIR, fname)
    body = json.dumps({
        "user": {"uid": "lesson10_twin_cities_pre"},
        "req_params": {
            "text": text,
            "speaker": speaker,
            "audio_params": {"format": "mp3", "sample_rate": 24000, "speech_rate": rate},
            "additions": json.dumps({"context_texts": [hint]}, ensure_ascii=False),
        },
    }, ensure_ascii=False).encode("utf-8")

    req = urllib.request.Request(
        TTS_URL,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-api-key": key,
            "X-Api-Resource-Id": "seed-tts-2.0",
        },
        method="POST",
    )
    chunks = []
    with urllib.request.urlopen(req, timeout=35.0) as resp:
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
        raise RuntimeError(f"Empty audio for {fname}")
    with open(out_path, "wb") as f:
        f.write(mp3)
    print(f"[TTS OK] {fname} ({len(mp3)/1024:.1f} KB)")


def main():
    key = load_tts_key()
    if not key:
        raise RuntimeError("Missing local Doubao TTS key!")
    for fname, speaker, rate, hint, text in SCRIPTS:
        synthesize_one(key, fname, speaker, rate, hint, text)
    print("=== ALL 8 TWIN CITIES DOUBAO 2.0 VOICEOVERS READY ===")


if __name__ == "__main__":
    main()
