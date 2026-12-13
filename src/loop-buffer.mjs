import {Player,OfflineContext,getContext} from 'tone';
import SignalsmithStretch from 'signalsmith-stretch';

export function tonePlayer(ctx,buffer,repeat,destination,onstop){
  const player=new Player({context:ctx,url:buffer,loop:repeat,loopStart:0,loopEnd:buffer.duration,onstop});
  player.connect(destination);
  return player;
}
export {OfflineContext,getContext};
// A loop is [downbeat, next downbeat). Never shorten the pass for a fade.
// The last few ms approach the samples just BEFORE the returning beat.
// Keep the initial attack intact, even if the song starts right on a kick.
export async function makeCycle(ctx,input,start,end,rate=1) {
  const hz=input.sampleRate;
  const first=Math.round(start*hz), last=Math.round(end*hz);
  const frames=last-first;
  if(first<0 || frames<2 || last>input.length+.05*hz || !(rate>0))throw Error('Check the last bar of this selection.');
  const samples=Array.from({length:input.numberOfChannels},(_,ch)=>{
    const x=input.getChannelData(ch);
    const y=new Float32Array(frames);
    y.set(x.subarray(first,last));
    const n=Math.min(Math.round(.012*hz),Math.floor(frames/8));
    for(let i=0;i<n;i++){
      const w=.5-.5*Math.cos(Math.PI*(i+1)/n);
      y[frames-n+i]+=( (x[first-n+i]??x[first]) - y[frames-n+i])*w;
    }
    return y;
  });
  const result=ctx.createBuffer(samples.length,Math.round(frames/rate),hz);
  if(rate===1)samples.forEach((y,c)=>result.copyToChannel(y,c));
  else {
    // Stretch a single pass off the playback thread. The processor gets
    // real audio on both sides so it can resolve transients at the join.
    const pad=Math.min(Math.round(.35*hz),frames);
    const pre=Math.round(pad/rate);
    const offline=new OfflineAudioContext(samples.length,result.length+2*pre,hz);
    const node=await SignalsmithStretch(offline,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[samples.length]});
    node.connect(offline.destination);
    await node.addBuffers(samples.map(x=>{
      const padded=new Float32Array(frames+2*pad);
      padded.set(x.subarray(-pad));padded.set(x,pad);padded.set(x.subarray(0,pad),frames+pad);
      return padded;
    }));
    await node.schedule({active:true,input:0,output:0,rate});
    const rendered=await offline.startRendering();
    node.disconnect();node.port.close();
    for(let c=0;c<samples.length;c++)result.copyToChannel(rendered.getChannelData(c).subarray(pre,pre+result.length),c);
  }
  return result;
}
