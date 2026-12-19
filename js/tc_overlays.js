/**
 * Pedagogical 3D Overlays Parented to Individual City Groups — Epic Dual-World Edition
 * - 《周礼·考工记》7-Clause Holographic Gold Blueprint (parented to bjGroup — scales automatically in Compare Mode!)
 * - 4-Color Functional Zoning Thermal Comparison (split cleanly into bjGroup & rmGroup!)
 * - Per-City Landmark Callout Pins (projected using each city's live world matrix!)
 */
import * as THREE from '../vendor/three/build/three.module.js';

export function createKaogongjiOverlay(bjGroup) {
  const root = new THREE.Group();
  root.name = 'KaogongjiHologram';
  root.visible = false;
  bjGroup.add(root);

  const goldLine = new THREE.LineBasicMaterial({ color: 0xffdf78, transparent: true, opacity: 0.96 });
  const goldMesh = new THREE.MeshBasicMaterial({
    color: 0xffcc44, transparent: true, opacity: 0.22, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const goldSolid = new THREE.MeshBasicMaterial({
    color: 0xffe68a, transparent: true, opacity: 0.68, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const cyanMesh = new THREE.MeshBasicMaterial({
    color: 0x56e0ff, transparent: true, opacity: 0.26, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });

  const groups = {};
  function addLine(parent, pts, mat = goldLine) {
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
    parent.add(new THREE.Line(geo, mat));
  }
  function addBoxGlow(parent, pos, size, mat = goldMesh) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...pos);
    parent.add(m);
    return m;
  }

  // 1. 方九里 (Square Ideal Royal Capital Perimeter framing the Real Forbidden City Moat & Enclosure!)
  const gFang = new THREE.Group();
  const hw = 448, hd = 550, yL = 2, yH = 40;
  const sq = [[-hw, yH, -hd], [hw, yH, -hd], [hw, yH, hd], [-hw, yH, hd], [-hw, yH, -hd]];
  addLine(gFang, sq);
  addLine(gFang, sq.map(([x, , z]) => [x, yL, z]));
  for (let i = 0; i < 4; i++) {
    const [x, , z] = sq[i];
    addLine(gFang, [[x, yL, z], [x, yH + 5.0, z]]);
    addBoxGlow(gFang, [x, yH * 0.5, z], [1.1, yH, 1.1], goldSolid);
  }
  root.add(gFang);
  groups.fangjiuli = gFang;

  // 2. 旁三门 (12 Luminous Ideal City Gates — 3 on each of the 4 sides!)
  const gMen = new THREE.Group();
  for (const off of [-215, 0, 215]) {
    for (const sz of [-1, 1]) {
      addBoxGlow(gMen, [off, 7.0, sz * hd], [6.4, 13.5, 2.0], goldMesh);
      addBoxGlow(gMen, [off, 14.0, sz * hd], [7.6, 0.9, 2.6], goldSolid);
    }
    for (const sx of [-1, 1]) {
      addBoxGlow(gMen, [sx * hw, 7.0, off * 1.15], [2.0, 13.5, 6.4], goldMesh);
      addBoxGlow(gMen, [sx * hw, 14.0, off * 1.15], [2.6, 0.9, 7.6], goldSolid);
    }
  }
  root.add(gMen);
  groups.pangsanmen = gMen;

  // 3. 国中九经九纬 (9 North-South 经 × 9 East-West 纬 Orthogonal Holographic Grid!)
  const gGrid = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const t = (i / 8) * 2 - 1;
    addLine(gGrid, [[t * 427, 34, -525], [t * 427, 34, 525]]);
    addLine(gGrid, [[-426, 34, t * 520], [426, 34, t * 520]]);
  }
  root.add(gGrid);
  groups.jiujingjiuwei = gGrid;

  // 4. 经涂九轨 (9 Parallel Golden Chariot-Track Rails + Soaring Meridian Beam!)
  const gGui = new THREE.Group();
  for (let k = -4; k <= 4; k++) {
    addLine(gGui, [[k * 0.85, 41, -1020], [k * 0.85, 41, 1070]]);
  }
  addBoxGlow(gGui, [0, 41, 25], [7.8, .35, 2090], goldMesh);
  addBoxGlow(gGui, [0, 65, 25], [1, 1, 2090], goldSolid);
  root.add(gGui);
  groups.jingtujiugui = gGui;

  const ritual = new THREE.Group();
  for (const [x, z] of [[213,734],[-219,761]]) {
    addBoxGlow(ritual, [x,15,z], [195,30,266], x > 0 ? goldMesh : cyanMesh);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 42, 92), new THREE.Vector3(x*.55, 198, 410), new THREE.Vector3(x, 31, z));
    ritual.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), goldLine));
  }
  root.add(ritual);
  groups.zuozuyoushe = ritual;

  const courtMarket = new THREE.Group();
  addBoxGlow(courtMarket, [0,19,45], [144,38,242], goldMesh);
  addBoxGlow(courtMarket, [0,10,-1007], [500,20,108], cyanMesh);
  root.add(courtMarket);
  groups.mianchaohoushi = courtMarket;

  const equalAreas = new THREE.Group();
  for (const z of [45,-1007]) {
    const half = 58;
    addLine(equalAreas, [[-half,42,z-half],[half,42,z-half],[half,42,z+half],[-half,42,z+half],[-half,42,z-half]]);
    addBoxGlow(equalAreas, [0,42,z], [116,.35,116], z > 0 ? goldMesh : cyanMesh);
  }
  root.add(equalAreas);
  groups.shichaoyifu = equalAreas;

  // R27 P1 无损合批：每个条款组内同材质发光盒/线各自合并为 1 次绘制（加法透明与顺序无关）。
  root.updateMatrixWorld(true);
  for (const group of root.children) {
    const boxByMat = new Map(), linePts = [];
    group.updateMatrixWorld(true);
    const groupInv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const old = [];
    group.traverse(o => {
      if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
        let arr = boxByMat.get(o.material); if (!arr) { arr = []; boxByMat.set(o.material, arr); }
        arr.push(o); old.push(o);
      } else if (o.isLine && !o.isLineSegments) {
        const p = o.geometry.attributes.position; if (!p) return;
        for (let i = 0; i + 1 < p.count; i++) linePts.push(p.getX(i), p.getY(i), p.getZ(i), p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
        old.push(o);
      }
    });
    for (const o of old) o.removeFromParent();
    for (const [mat, arr] of boxByMat) {
      const g0 = arr[0].geometry, keys = Object.keys(g0.attributes);
      let totalV = 0, totalI = 0;
      for (const m of arr) { totalV += m.geometry.attributes.position.count; totalI += m.geometry.index.count; }
      const out = {}; for (const k of keys) { const a = g0.attributes[k]; out[k] = { arr: new a.array.constructor(totalV * a.itemSize), itemSize: a.itemSize, offset: 0 }; }
      const idx = new Uint32Array(totalI); let vo = 0, io = 0;
      for (const m of arr) {
        const cg = m.geometry.clone(); cg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(groupInv, m.matrixWorld));
        for (const k of keys) { const a = cg.attributes[k], r = out[k]; r.arr.set(a.array, r.offset); r.offset += a.array.length; }
        const ia = cg.index.array; for (let i = 0; i < ia.length; i++) idx[io + i] = ia[i] + vo;
        vo += cg.attributes.position.count; io += ia.length; cg.dispose();
      }
      const mg = new THREE.BufferGeometry();
      for (const k of keys) { const r = out[k]; mg.setAttribute(k, new THREE.BufferAttribute(r.arr, r.itemSize)); }
      mg.setIndex(new THREE.BufferAttribute(idx, 1));
      group.add(new THREE.Mesh(mg, mat));
    }
    if (linePts.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
      group.add(new THREE.LineSegments(lg, goldLine));
    }
  }

  function setClause(id) {
    const all = id === 'all';
    for (const [k, g] of Object.entries(groups)) g.visible = all || k === id;
  }

  function update(elapsed) {
    if (!root.visible) return;
    const p = 0.80 + 0.20 * Math.sin(elapsed * 2.8);
    goldMesh.opacity = 0.20 * p;
    cyanMesh.opacity = 0.24 * p;
  }

  return { root, setClause, update };
}

export function createThermalZoningOverlay(bjGroup, rmGroup) {
  const bjRoot = new THREE.Group();
  const rmRoot = new THREE.Group();
  bjRoot.visible = false;
  rmRoot.visible = false;
  bjGroup.add(bjRoot);
  rmGroup.add(rmRoot);

  const ZONE_MATS = {
    politics: new THREE.MeshBasicMaterial({ color: 0xff3b4e, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }),
    military: new THREE.MeshBasicMaterial({ color: 0xff922b, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }),
    economy:  new THREE.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }),
    civic:    new THREE.MeshBasicMaterial({ color: 0xb16bff, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }),
  };

  function addZone(parent, pos, size, type) {
    const geo = new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geo, ZONE_MATS[type]);
    mesh.position.set(...pos);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: ZONE_MATS[type].color, transparent: true, opacity: 0.9 })));
    parent.add(mesh);
  }

  addZone(bjRoot, [0,19,105], [206,38,452], 'politics');
  addZone(bjRoot, [0,14,-223], [134,28,210], 'politics');
  for (const s of [-1,1]) {
    addZone(bjRoot, [s * 216,15,760], [205,30,275], 'politics');
    addZone(bjRoot, [s * 374,11,0], [35,22,960], 'military');
    addZone(bjRoot, [0,15,s * 473], [754,30,34], 'military');
  }
  addZone(bjRoot, [0,12,-1007], [500,24,114], 'economy');

  // --- ANCIENT ROME ZONES (Dominant Civic Entertainment/Temples + Pervasive Commerce + Monumental Hydraulics!) ---
  addZone(rmRoot, [-32.0, 13.5, -46.0], [68.0, 27.0, 55.0], 'civic');    // 四层大斗兽场 (巨型市民娱乐地标!)
  addZone(rmRoot, [ 46.0, 15.0, -48.0], [44.0, 28.0, 44.0], 'civic');    // 山丘八柱万神殿穹顶神庙!
  addZone(rmRoot, [ 56.0,  7.5,  -2.0], [26.0, 15.0, 18.0], 'civic');    // 古罗马公共浴场 Thermae!
  addZone(rmRoot, [ 40.0,  4.5,  48.0], [35.0,  9.0, 31.0], 'civic');    // 16柱列柱围廊中庭 Domus
  addZone(rmRoot, [-24.0,  2.8,  46.0], [24.0,  5.5, 22.0], 'economy');  // 5层公寓底层黄金商铺 Tabernae!
  addZone(rmRoot, [-56.0,  2.8,  44.0], [26.0,  5.5, 24.0], 'economy');  // 邻街4层商业公寓底层商铺
  addZone(rmRoot, [ 22.0,  5.5, -12.0], [32.0, 11.0, 22.0], 'economy');  // 罗马市政商业广场与巴西利卡!
  addZone(rmRoot, [  6.0,  4.0, -18.0], [12.0,  8.0, 12.0], 'politics'); // 市民演讲台 Rostra (体量远小于紫禁城!)
  addZone(rmRoot, [ -8.0,  9.0,  -8.0], [20.0, 18.0,  8.0], 'politics'); // 君士坦丁凯旋门
  addZone(rmRoot, [  0.0, 12.5,  12.0], [150.0, 25.0, 5.5], 'military'); // 148米双层高架输水渡槽工程脊梁!

  function setVisible(on) {
    bjRoot.visible = on;
    rmRoot.visible = on;
  }

  function update(elapsed) {
    if (!bjRoot.visible && !rmRoot.visible) return;
    const p = 0.82 + 0.18 * Math.sin(elapsed * 2.4);
    for (const m of Object.values(ZONE_MATS)) m.opacity = 0.34 * p;
  }

  return { setVisible, update };
}

// Local-space landmark coordinates inside each city's own root group!
export const LANDMARK_PINS = [
  { id: 'p_west_hall', city: 'bj', shot: 'sq_greathall', pos: [-290, 48, 1402], label: '人民大会堂' },
  { id: 'p_east_hall', city: 'bj', shot: 'sq_museum', pos: [290, 44, 1402], label: '中国国家博物馆' },
  { id: 'p_monument', city: 'bj', shot: 'sq_monument', pos: [0, 40, 1506], label: '人民英雄纪念碑' },
  { id: 'p_memorial', city: 'bj', shot: 'sq_memorial', pos: [0, 36, 1751], label: '毛主席纪念堂' },
  { id: 'p_zhengyang', city: 'bj', shot: 'sq_zhengyang', pos: [0, 46, 1946], label: '正阳门城楼' },
  { id: 'p_tiananmen', city: 'bj', shot: 'fc_column', pos: [0, 34, 1043], label: '天安门 · 华表' },
  { id: 'p_taimiao', city: 'bj', shot: 'fc_taimiao', pos: [213, 34, 734], label: '左祖 · 太庙' },
  { id: 'p_shejitan', city: 'bj', shot: 'fc_shejitan', pos: [-219, 2, 761], label: '右社 · 社稷坛' },
  { id: 'p_wumen', city: 'bj', shot: 'fc_wumen', pos: [0, 38, 470], label: '午门 · 五凤楼' },
  { id: 'p_jinshui', city: 'bj', shot: 'fc_bridge', pos: [0, 4, 403], label: '内金水桥' },
  { id: 'p_taihemen', city: 'bj', shot: 'fc_taihemen', pos: [0, 25, 306], label: '太和门' },
  { id: 'p_taihedian', city: 'bj', shot: 'fc_taihe', pos: [0, 35.5, 92], label: '太和殿' },
  { id: 'p_zhonghe', city: 'bj', shot: 'fc_three_halls', pos: [0, 29, 27], label: '中和殿' },
  { id: 'p_baohe', city: 'bj', shot: 'fc_three_halls', pos: [0, 30.5, -32], label: '保和殿' },
  { id: 'p_qianqing', city: 'bj', shot: 'fc_garden', pos: [0, 26, -226], label: '乾清宫' },
  { id: 'p_yuhua', city: 'bj', shot: 'fc_rockery', pos: [29, 19, -420], label: '御花园 · 堆秀山' },
  { id: 'p_shenwumen', city: 'bj', shot: 'fc_shenwumen', pos: [0, 34, -468], label: '神武门' },
  { id: 'p_jiaolou', city: 'bj', shot: 'fc_corner', pos: [363, 29, -467], label: '东北角楼' },
  { id: 'p_jingshan', city: 'bj', shot: 'fc_north_axis', pos: [0, 64, -756], label: '景山 · 万春亭' },
  { id: 'p_houshi', city: 'bj', shot: 'fc_north_axis', pos: [0, 14, -1007], label: '后市方位示意' },

  // Eternal Rome Local Pins
  { id: 'p_colosseum', city: 'rm', shot: 'rm_colosseum',         pos: [-32.0, 29.0, -46.0], label: '四层古罗马大斗兽场（Colosseum）' },
  { id: 'p_arch',      city: 'rm', shot: 'rm_colosseum',         pos: [ -8.0, 20.5,  -8.0], label: '君士坦丁式三拱凯旋门' },
  { id: 'p_pantheon',  city: 'rm', shot: 'rm_pantheon_aqueduct', pos: [ 46.0, 30.5, -48.0], label: '山丘八柱万神殿（混凝土穹顶）' },
  { id: 'p_aqueduct',  city: 'rm', shot: 'rm_pantheon_aqueduct', pos: [  0.0, 26.5,  12.0], label: '148米双层石拱高架输水渡槽' },
  { id: 'p_insula',    city: 'rm', shot: 'rm_insula',            pos: [-24.0, 21.5,  46.0], label: '五层纵剖复合式公寓（Insula）' },
  { id: 'p_fresco',    city: 'rm', shot: 'rm_insula',            pos: [-17.0,  4.8,  56.5], label: '《拉丁铭文集》4·138 庞贝租房壁书' },
  { id: 'p_domus',     city: 'rm', shot: 'rm_domus',             pos: [ 40.0, 10.5,  48.0], label: '16柱列柱围廊中庭（Domus）' },
  { id: 'p_cloaca',    city: 'rm', shot: 'rm_underground',       pos: [  1.0, -1.8,  78.5], label: '地下层 · 克洛阿卡大下水道' },
  { id: 'p_pipes',     city: 'rm', shot: 'rm_underground',       pos: [ 26.0, -1.5,  78.2], label: '加压供水铅管网（Fistulae）' },
];
