/* Real WebRTC calls + live broadcast signaling on old calls/ path and
   nxl_meta/live_sessions. Media flows peer-to-peer; Firebase carries signaling. */
window.NXL = window.NXL || {};
NXL.calls = (() => {
  const ICE={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]};
  let pc=null,localStream=null,active=null,incoming=null,timer=null,seconds=0,unsub=null;
  let liveStream=null,livePeers={},liveViewerPc=null,liveUnsubs=[];
  const esc=s=>NXL.ui.esc(s);
  function overlay(peerName,isVideo,incomingCall){
    closeOverlay();
    const d=document.createElement("div");d.id="call-overlay";d.className="call-overlay";
    d.innerHTML=`<div class="call-card" style="position:relative">
      <video id="call-remote" class="call-video" autoplay playsinline></video>
      <video id="call-local" class="call-local" autoplay playsinline muted></video>
      <h3 style="margin:16px 0 4px">${esc(peerName||"مكالمة NXL")}</h3>
      <div id="call-status" class="muted">${incomingCall?(isVideo?"مكالمة فيديو واردة…":"مكالمة صوتية واردة…"):"جاري الاتصال…"}</div>
      <div class="call-actions">
        ${incomingCall?`<button id="call-accept" style="background:#16a34a" aria-label="قبول">📞</button>`:""}
        <button id="call-mute" aria-label="كتم">🎙️</button>
        <button id="call-cam" aria-label="كاميرا">🎥</button>
        <button id="call-end" style="background:#dc2626" aria-label="إنهاء">📞</button>
      </div></div>`;
    document.body.appendChild(d);
    d.querySelector("#call-end").onclick=()=>end(false);
    d.querySelector("#call-mute").onclick=e=>{if(localStream)localStream.getAudioTracks().forEach(t=>t.enabled=!t.enabled);
      e.currentTarget.style.opacity=localStream&&!localStream.getAudioTracks()[0]?.enabled?.45:1;};
    d.querySelector("#call-cam").onclick=()=>{if(localStream)localStream.getVideoTracks().forEach(t=>t.enabled=!t.enabled);};
    const acc=d.querySelector("#call-accept");if(acc)acc.onclick=accept;
  }
  function closeOverlay(){document.getElementById("call-overlay")?.remove();}
  function setStatus(t){const e=document.getElementById("call-status");if(e)e.textContent=t;}
  function startTimer(){clearInterval(timer);seconds=0;timer=setInterval(()=>{seconds++;
    setStatus(String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0"));},1000);}
  async function setup(isVideo,callPath){
    pc=new RTCPeerConnection(ICE);
    localStream=await navigator.mediaDevices.getUserMedia({audio:true,video:!!isVideo});
    localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));
    const lv=document.getElementById("call-local");if(lv)lv.srcObject=localStream;
    pc.ontrack=e=>{const rv=document.getElementById("call-remote");if(rv&&e.streams[0])rv.srcObject=e.streams[0];};
    pc.onicecandidate=e=>{if(e.candidate&&callPath)
      NXL.backend.pushPath(`${callPath}/candidates/${NXL.backend.user.uid}`,e.candidate.toJSON()).catch(()=>{});};
  }
  async function start(targetUid,isVideo){
    if(!NXL.backend.user)throw new Error("سجل دخول الأول");
    if(pc)throw new Error("في مكالمة شغالة دلوقتي");
    const peer=NXL.userById(targetUid),callId="call_"+Date.now();
    active={callId,targetUid,path:`calls/${targetUid}/${callId}`,isVideo:!!isVideo};
    overlay(peer.name||peer.username,isVideo,false);
    try{
      await setup(isVideo,active.path);
      const offer=await pc.createOffer();await pc.setLocalDescription(offer);
      await NXL.backend.setPath(active.path,{callId,callerUid:NXL.backend.user.uid,
        callerName:NXL.me.name||"مستخدم",callerAvatar:NXL.me.avatarUrl||"",
        isVideo:!!isVideo,status:"ringing",offer:{type:offer.type,sdp:offer.sdp},createdAt:Date.now()});
      const added=new Set();
      unsub=NXL.backend.listenPath(active.path,async data=>{
        if(!data||data.status==="ended"){end(true);return;}
        if(data.answer&&pc&&!pc.currentRemoteDescription){
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer));startTimer();}
        Object.entries(data.candidates?.[targetUid]||{}).forEach(([cid,c])=>{
          if(!added.has(cid)){added.add(cid);pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{});}});
      });
    }catch(e){end(true);throw e;}
  }
  async function accept(){
    if(!incoming||!NXL.backend.user)return;
    const d=incoming,path=`calls/${NXL.backend.user.uid}/${d.callId}`;
    active={callId:d.callId,targetUid:d.callerUid,path,isVideo:!!d.isVideo};
    setStatus("جاري الربط…");
    try{
      await setup(d.isVideo,path);
      await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
      const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
      await NXL.backend.updatePath(path,{status:"active",answer:{type:answer.type,sdp:answer.sdp}});
      startTimer();const added=new Set();
      unsub=NXL.backend.listenPath(path,data=>{
        if(!data||data.status==="ended"){end(true);return;}
        Object.entries(data.candidates?.[d.callerUid]||{}).forEach(([cid,c])=>{
          if(!added.has(cid)){added.add(cid);pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{});}});
      });
    }catch(e){end(true);NXL.ui.toast("ما قدرناش نوصل المكالمة — اتأكد من إذن الميكروفون والكاميرا");}
  }
  function end(fromRemote){
    clearInterval(timer);
    if(!fromRemote&&active)NXL.backend.updatePath(active.path,{status:"ended",endedAt:Date.now()}).catch(()=>{});
    if(unsub){try{unsub();}catch(e){}unsub=null;}
    if(localStream)localStream.getTracks().forEach(t=>t.stop());
    if(pc)try{pc.close();}catch(e){}
    pc=null;localStream=null;active=null;incoming=null;closeOverlay();
  }
  function checkIncoming(){
    if(pc||incoming||!NXL.backend?.user)return;
    const ringing=(NXL.realData.calls||[]).map(c=>c.raw||c)
      .find(c=>c&&c.status==="ringing"&&Date.now()-(c.createdAt||0)<45000&&c.callerUid!==NXL.backend.user.uid);
    if(!ringing)return;incoming=ringing;
    overlay(ringing.callerName||"مكالمة واردة",ringing.isVideo,true);
    if(navigator.vibrate)navigator.vibrate([180,80,180]);
    if(NXL.notify)NXL.notify.triggerAlert("مكالمة واردة",ringing.callerName||"NXL","nxl-call");
  }
  setInterval(checkIncoming,1800);

  /* Live: host publishes one peer connection per viewer. */
  async function startLive(title){
    if(!NXL.backend.user)throw new Error("سجل دخول الأول");
    liveStream=await navigator.mediaDevices.getUserMedia({audio:true,video:true});
    const v=document.getElementById("live-video");if(v){v.srcObject=liveStream;v.muted=true;}
    await NXL.backend.startLive(title||"بث NXL");
    const hostUid=NXL.backend.user.uid;
    liveUnsubs.push(NXL.backend.listenPath(`nxl_meta/live_sessions/${hostUid}/viewers`,async viewers=>{
      for(const [viewerUid,info] of Object.entries(viewers||{})){
        if(!info||!info.offer||livePeers[viewerUid])continue;
        const peer=new RTCPeerConnection(ICE);livePeers[viewerUid]=peer;
        liveStream.getTracks().forEach(t=>peer.addTrack(t,liveStream));
        peer.onicecandidate=e=>{if(e.candidate)
          NXL.backend.pushPath(`nxl_meta/live_sessions/${hostUid}/viewers/${viewerUid}/hostCandidates`,e.candidate.toJSON()).catch(()=>{});};
        await peer.setRemoteDescription(new RTCSessionDescription(info.offer));
        const answer=await peer.createAnswer();await peer.setLocalDescription(answer);
        await NXL.backend.updatePath(`nxl_meta/live_sessions/${hostUid}/viewers/${viewerUid}`,
          {answer:{type:answer.type,sdp:answer.sdp}});
        Object.values(info.viewerCandidates||{}).forEach(c=>peer.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}));
      }
    }));
    return hostUid;
  }
  async function joinLive(hostUid){
    if(!NXL.backend.user)throw new Error("سجل دخول الأول");
    const viewerUid=NXL.backend.user.uid;
    if(liveViewerPc)try{liveViewerPc.close();}catch(e){}
    liveViewerPc=new RTCPeerConnection(ICE);
    liveViewerPc.ontrack=e=>{const v=document.getElementById("live-video");
      if(v&&e.streams[0]){v.srcObject=e.streams[0];v.muted=false;v.play().catch(()=>{});}};
    liveViewerPc.onicecandidate=e=>{if(e.candidate)
      NXL.backend.pushPath(`nxl_meta/live_sessions/${hostUid}/viewers/${viewerUid}/viewerCandidates`,e.candidate.toJSON()).catch(()=>{});};
    liveViewerPc.addTransceiver("video",{direction:"recvonly"});
    liveViewerPc.addTransceiver("audio",{direction:"recvonly"});
    const offer=await liveViewerPc.createOffer();await liveViewerPc.setLocalDescription(offer);
    await NXL.backend.setPath(`nxl_meta/live_sessions/${hostUid}/viewers/${viewerUid}`,
      {viewerUid,joinedAt:Date.now(),offer:{type:offer.type,sdp:offer.sdp}});
    const added=new Set();
    liveUnsubs.push(NXL.backend.listenPath(`nxl_meta/live_sessions/${hostUid}/viewers/${viewerUid}`,async info=>{
      if(!info||!liveViewerPc)return;
      if(info.answer&&!liveViewerPc.currentRemoteDescription)
        await liveViewerPc.setRemoteDescription(new RTCSessionDescription(info.answer));
      Object.entries(info.hostCandidates||{}).forEach(([cid,c])=>{
        if(!added.has(cid)){added.add(cid);liveViewerPc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{});}});
    }));
    liveUnsubs.push(NXL.backend.listenPath(`nxl_meta/live_sessions/${hostUid}/comments`,comments=>{
      NXL.realData.liveComments[hostUid]=Object.entries(comments||{}).map(([id,c])=>({id,...c}))
        .sort((a,b)=>(a.timestamp||0)-(b.timestamp||0));
      if(NXL.router.current==="live")NXL.router.refresh();
    }));
    return true;
  }
  async function endLive(){
    liveUnsubs.forEach(u=>{try{u();}catch(e){}});liveUnsubs=[];
    Object.values(livePeers).forEach(p=>{try{p.close();}catch(e){}});livePeers={};
    if(liveViewerPc)try{liveViewerPc.close();}catch(e){}liveViewerPc=null;
    if(liveStream)liveStream.getTracks().forEach(t=>t.stop());liveStream=null;
    await NXL.backend.endLive();
  }
  return {start,end,accept,startLive,joinLive,endLive,get active(){return !!pc;}};
})();
