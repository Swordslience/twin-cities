"""
Synthesize 6 Additional Tailored Doubao Seed-TTS 2.0 Voiceovers for the Epic Dual-World Upgrade:
- shot_fc_wumen.mp3 (五凤楼午门与五座汉白玉内金水桥)
- shot_fc_zuzhe.mp3 (天安门华表与左东太庙/右西社稷坛五色土)
- shot_fc_three_halls.mp3 (工字形三台与太和/中和/保和三大殿)
- shot_rm_panorama.mp3 (古罗马全城史诗鸟瞰)
- shot_rm_colosseum.mp3 (四层大斗兽场与三拱凯旋门)
- shot_rm_domus.mp3 (16柱科林斯围廊中庭豪宅 Domus)
"""
import os
import re
import json
import base64
import urllib.request

PROJ = r"C:\Users\许伦华\.gemini\antigravity\scratch\lesson10_twin_cities"
AUDIO_DIR = os.path.join(PROJ, "assets", "audio")
LOCAL_KEY_DOC = os.path.expanduser(r"~\.gemini\config\local_api_keys.md")
TTS_URL = "https://openspeech.bytedance.com/api/v3/tts/unidirectional"

EXTRA_SCRIPTS = [
    ("shot_fc_wumen.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用庄严恢弘的历史纪录片旁白语气讲述",
     "眼前这座呈凹字形合围的宏伟城阙，便是紫禁城正门午门。城台底部明三暗五五个门洞，城台上九开间重檐庑殿正楼与东西雁翅楼、四座重檐方亭连成五凤楼奇观。穿过午门，玉带般弯曲的内金水河上横跨五座汉白玉雕栏拱桥，中为御路桥，次为王公桥，外为品级桥，一桥一石皆是森严礼制。"),

    ("shot_fc_zuzhe.mp3", "zh_male_yuanboxiaoshu_uranus_bigtts", -3,
     "用儒雅沉稳的古代营城大匠语气解说",
     "来到天安门与汉白玉华表之前，千万别弄错周礼考工记的左祖右社！古人以天子坐北朝南面南而坐为基准：左手东侧是祭祀皇室祖先的太庙，三重殿宇隐藏在古柏林中；右手西侧则是三层汉白玉方坛社稷坛，按方位铺设东青、南红、西白、北黑、中黄五色土，象征普天之下莫非王土。"),

    ("shot_fc_three_halls.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用厚重震撼的史诗纪录片旁白语气讲述",
     "三层工字形汉白玉须弥座与千龙吐水螭首栏杆，高高托起紫禁城的心脏——外朝三大殿。最南面是十一开间重檐庑殿顶的最高等级建筑太和殿，大典祭天、登基临朝皆在此处；居中蜂腰上是单檐四角攒尖鎏金宝顶的中和殿；北端则是九开间重檐歇山顶的保和殿。三座殿宇层层递进，将儒家礼制凝固在金瓦红墙之间。"),

    ("shot_rm_panorama.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用宏阔史诗的电影纪录片旁白语气讲述",
     "欢迎踏入地中海畔的永恒之城古罗马。与紫禁城严整的南北中轴截然不同，罗马城顺应山丘地形自由铺展：西北雄踞四层椭圆形大斗兽场与三拱凯旋门，东北山巅矗立着八柱科林斯穹顶万神殿与罗马广场；一百四十八米双层石拱高架渡槽凌空飞架，前景则是五层纵剖复合公寓、十六柱中庭豪宅与九米深的地下大下水道。"),

    ("shot_rm_colosseum.mp3", "zh_male_qingcang_uranus_bigtts", -4,
     "用恢弘激昂的历史纪录片旁白语气讲述",
     "这是古罗马工程与公共市民生活的巅峰——四层椭圆形弗拉维大斗兽场。外墙自下而上依次叠置多立克、爱奥尼、科林斯三层洞石拱券半柱，顶层高墙设有遮阳巨篷桅杆座。俯瞰内部，阶梯大理石观众席可容纳五万市民，沙地竞技场下方则是错综复杂的砖砌地下兽笼与机关通道，一旁圣道上矗立着三拱凯旋门。"),

    ("shot_rm_domus.mp3", "zh_male_liufei_uranus_bigtts", -2,
     "用生动风趣的公元一世纪罗马管家口吻解说",
     "看完普通市民挤着住的五层复合公寓，再瞧瞧玄武岩大道东侧贵族老爷的独院豪宅！十六根凹槽科林斯石柱围出敞亮的天井中庭，脚下是手切几何石块拼成的精美马赛克，正中汉白玉承雨池收集天水，北侧凹室专门陈放家族史和祖先青铜塑像——同一条罗马大街，西边是寸土寸金的出租楼，东边是世家风雅，帝国的贫富画卷一目了然！"),
]


def load_key():
    key = os.environ.get("DOUBAO_TTS_API_KEY", "").strip()
    if not key and os.path.exists(LOCAL_KEY_DOC):
        with open(LOCAL_KEY_DOC, "r", encoding="utf-8") as f:
            m = re.search(r"x-api-key:\s*([A-Za-z0-9_\-]+)", f.read())
            if m:
                key = m.group(1).strip()
    return key


def main():
    key = load_key()
    for fname, speaker, rate, hint, text in EXTRA_SCRIPTS:
        body = json.dumps({
            "user": {"uid": "lesson10_twin_cities_epic"},
            "req_params": {
                "text": text,
                "speaker": speaker,
                "audio_params": {"format": "mp3", "sample_rate": 24000, "speech_rate": rate},
                "additions": json.dumps({"context_texts": [hint]}, ensure_ascii=False),
            },
        }, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(
            TTS_URL, data=body,
            headers={"Content-Type": "application/json", "x-api-key": key, "X-Api-Resource-Id": "seed-tts-2.0"},
            method="POST",
        )
        chunks = []
        with urllib.request.urlopen(req, timeout=35.0) as resp:
            for line in resp.read().decode("utf-8", errors="ignore").splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    b64 = json.loads(line).get("data")
                    if isinstance(b64, str) and b64:
                        chunks.append(base64.b64decode(b64))
                except Exception:
                    continue
        mp3 = b"".join(chunks)
        with open(os.path.join(AUDIO_DIR, fname), "wb") as f:
            f.write(mp3)
        print(f"[EXTRA TTS OK] {fname} ({len(mp3)/1024:.1f} KB)")


if __name__ == "__main__":
    main()
