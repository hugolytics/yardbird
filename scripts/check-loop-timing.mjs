// Run locally with Vite. Open /scripts/check-loop-timing.html and inspect the console.
for(const [meter,beats] of [['4/4',4],['3/4',3],['6/8',2],['12/8',4]])for(const count of [1,2,4])for(const rate of [1,.75]){
 const result=await (async ()=>{
  const {makeCycle,tonePlayer,OfflineContext}=await import('../src/loop-buffer.mjs');
  const hz=32000,pulse=60/113,start=pulse*.75,period=pulse*beats*count;
  const cycles=32, length=1+Math.ceil((cycles+.5)*period/rate*hz);
  const c=new OfflineAudioContext(1,length,hz);
  const buf=c.createBuffer(1,Math.ceil((start+period+1)*hz),hz);
  const x=buf.getChannelData(0);
  // Pick-up, ringing high tone, rests on even pulses. The strong attack marks the return.
  for(let i=0;i<x.length;i++){
    const t=i/hz-start;
    x[i]=.02*Math.sin(2*Math.PI*1803*t)*Math.exp(-((t+pulse)%pulse)*4);
    if(t<0 && t>-.11)x[i]+=.04*Math.sin(2*Math.PI*164*t);
    if(t>=0 && Math.floor(t/pulse)%2===0)x[i]+=.12*Math.sin(2*Math.PI*83*t)*Math.exp(-(t%pulse)*28);
  }
  for(let i=0;i<400;i++)x[Math.round(start*hz)+i]=.95*Math.cos(.42*i)*Math.exp(-i/130);
  const context=new OfflineContext(c);
  const cycle=await makeCycle(c,buf,start,start+period,rate);
  const src=tonePlayer(context,cycle,true,c.destination,()=>{});src.start(0);
  const rendering=c.startRendering();
  let until=performance.now()+70;
  while(performance.now()<until){}
  const data=(await rendering).getChannelData(0);src.dispose();context.dispose();
  const attacks=[];
  for(let i=0;i<data.length;i++)if(Math.abs(data[i])>.33 && (!attacks.length || i-attacks.at(-1)>.04*hz))attacks.push(i);
  const deltas=attacks.map((at,k)=>1000*((at-attacks[0])/hz-k*period/rate));
  return {attacks:attacks.length,worst:Math.max(...deltas.map(Math.abs)),final:deltas[cycles]};
 })();
 console.log(meter,count,rate,result.attacks,result.worst.toFixed(3),result.final?.toFixed(3));
 if(result.attacks!==33 || result.worst>=5)throw Error('Timing outside tolerance');
}
document.body.textContent='24 timing checks passed. See the console for measurements.';
