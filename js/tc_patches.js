// R31 视觉补丁（2026-12-24）
// ① 太和殿下槛外层暗壳与红色槛墙几乎共面 → 视角移动时 z-fighting 闪出黑色大块
// ② 御花园铜鼎金属度 0.83 却没有可反射的环境，明暗交界被压成纯黑剪影
// 材质可能在贴图分级（palaceDetail）切换时被整体替换，因此补丁要分几次重放。

const DARK_SHELL = '56654c';   // 太和殿下槛外层暗壳的材质色
const SHELL_RED  = 0x8f2a22;   // 与其共面的红色槛墙同色系

export function applyVisualPatches(root){
  const report={shell:0,ding:0};
  if(!root||!root.traverse)return report;
  const done=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(!m||Array.isArray(m)||done.has(m))return;
    // ① 暗壳：改成本体红并后推深度，任何角度都由槛墙胜出
    if(m.color&&m.color.getHexString()===DARK_SHELL){
      m.color.setHex(SHELL_RED);
      m.polygonOffset=true;
      m.polygonOffsetFactor=2;
      m.polygonOffsetUnits=2;
      m.needsUpdate=true;
      done.add(m);report.shell++;return;
    }
    // ② 御花园铜鼎（Imperial_garden_*）：把金属度降到能被漫反射照亮的区间
    if(m.metalness>0.7&&/^Imperial_garden/.test(o.name||'')){
      m.metalness=0.2;
      m.roughness=Math.max(m.roughness||0.5,0.55);
      if(m.emissive){m.emissive.setHex(0x1a1206);m.emissiveIntensity=1;}
      m.needsUpdate=true;
      done.add(m);report.ding++;
    }
  });
  return report;
}

// 首帧前打一次，随后在材质分级切换的窗口内再补两次
export function scheduleVisualPatches(root){
  let last={shell:0,ding:0};
  const once=()=>{try{const r=applyVisualPatches(root);last={shell:last.shell+r.shell,ding:last.ding+r.ding};}catch(_){}};
  once();
  [1400,4200].forEach(ms=>setTimeout(once,ms));
  return last;
}