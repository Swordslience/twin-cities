import {camera} from './fit.mjs';
export async function render({p,raw,log,send,spawn,once,snap,fs}){
 const count=180,rate=30,width=raw.width,height=raw.height;
 const filters=["vflip","scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv","format=yuv444p","tmix=frames=2:weights='1 1'","select='eq(mod(n,2),1)'","setpts=N","format=yuv420p"];
 const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-r','30','-i','pipe:0','-vf',filters.join(','),'-an','-c:v','libx264','-threads','4','-preset','fast','-crf','15','-profile:v','high','-g','60','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-color_range','tv','-movflags','+faststart','-metadata','title=双城纪 · 太和门开启｜A01 入景试拍','A01_scene.mp4'],{windowsHide:true,stdio:['pipe','ignore','pipe']});
 let dropped=false;
 const exit=once(proc,'exit');proc.stderr.on('data',d=>log('ffmpeg',d.toString().slice(-300)));
 proc.stdin.on('error',()=>{dropped=true});
 let copies=1,received=0;
 send(async data=>{for(let k=0;k<copies;k++){if(dropped||proc.stdin.destroyed)throw Error('encoder');if(!proc.stdin.write(data))await once(proc.stdin,'drain');received++}});
 const samples=[];
 try{
  for(let k=0;k<3;k++)await snap({...camera(0),send:false});
  for(let i=0;i<count;i++){
    const multi=i>=55&&i<145;
    copies=multi?1:2;
    const entry={frame:i,seconds:i/rate,samples:[]};
    for(const dt of (multi?[-.128,.128]:[0])){
       const t=(i+dt)/rate;
       const pose=camera(t);
       const [xyz,focus,mood,tris,shadows,hinge]=await snap(pose);
       entry.samples.push({t,xyz,focus,hinge,tris,shadows});
    }
    samples.push(entry);
    if(i%15===0)log('movie',i,received);
  }
 }finally{
   proc.stdin.end();
   fs.writeFileSync('A01_track.json',JSON.stringify(samples));
 }
 const [rc]=await exit;if(rc!==0||received!==count*2)throw Error('encode '+rc+' '+received);
 log('take ready',count,received);
}
