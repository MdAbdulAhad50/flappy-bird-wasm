(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const loading = document.getElementById("loading");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const hint = document.getElementById("hint");

  let ready = false, lastTime = 0, cloudShift = 0, groundShift = 0;
  let birdY, birdAngle, score, state, pipeCount, pipeX, pipeGap;
  let best = Number(localStorage.getItem("flappyBest") || 0);
  bestEl.textContent = best;

  const cwrap = (name, ret, args=[]) => Module.cwrap(name, ret, args);
  let api = {};

  function initAPI() {
    api.init = cwrap("game_init", null);
    api.start = cwrap("game_start", null);
    api.flap = cwrap("game_flap", null);
    api.update = cwrap("game_update", null, ["number"]);
    api.birdY = cwrap("game_bird_y", "number");
    api.birdAngle = cwrap("game_bird_angle", "number");
    api.pipeX = cwrap("game_pipe_x", "number", ["number"]);
    api.pipeGap = cwrap("game_pipe_gap_y", "number", ["number"]);
    api.score = cwrap("game_score", "number");
    api.state = cwrap("game_state", "number");
    api.pipeCount = cwrap("game_pipe_count", "number");
    api.groundH = cwrap("game_ground_height", "number");
    api.birdX = cwrap("game_bird_x", "number");
    api.pipeW = cwrap("game_pipe_width", "number");
    api.gapH = cwrap("game_gap_height", "number");
    api.init();
    pipeCount = api.pipeCount();
    ready = true;
    loading.classList.add("hidden");
    requestAnimationFrame(loop);
  }

  function roundedRect(x,y,w,h,r,fill,stroke) {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=2; ctx.stroke(); }
  }

  function drawCloud(x,y,s=1) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    ctx.fillStyle="rgba(255,255,255,.82)";
    ctx.beginPath();
    ctx.arc(0,8,17,0,Math.PI*2); ctx.arc(20,0,22,0,Math.PI*2);
    ctx.arc(43,9,16,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function drawBackground(dt) {
    const sky=ctx.createLinearGradient(0,0,0,640);
    sky.addColorStop(0,"#69c9e5"); sky.addColorStop(1,"#b8ecdf");
    ctx.fillStyle=sky; ctx.fillRect(0,0,480,640);
    cloudShift=(cloudShift+dt*13)%560;
    drawCloud(65-cloudShift,110,.9); drawCloud(330-cloudShift,185,.7);
    drawCloud(570-cloudShift,85,1.05); drawCloud(820-cloudShift,150,.8);
    ctx.fillStyle="#9bd58b";
    ctx.beginPath(); ctx.moveTo(0,510); ctx.quadraticCurveTo(105,430,210,510);
    ctx.quadraticCurveTo(340,440,480,500); ctx.lineTo(480,570); ctx.lineTo(0,570); ctx.fill();
    ctx.fillStyle="#b7e49a"; ctx.beginPath(); ctx.moveTo(0,540);
    ctx.quadraticCurveTo(150,470,285,540); ctx.quadraticCurveTo(390,485,480,535);
    ctx.lineTo(480,580); ctx.lineTo(0,580); ctx.fill();
  }

  function drawPipe(x,gapY) {
    const gap=api.gapH(), w=api.pipeW();
    const top=gapY-gap/2, bottom=gapY+gap/2, ground=640-api.groundH();
    const grad=ctx.createLinearGradient(x,0,x+w,0);
    grad.addColorStop(0,"#299b42"); grad.addColorStop(.22,"#71df55");
    grad.addColorStop(.58,"#42bd43"); grad.addColorStop(1,"#16843b");
    ctx.fillStyle=grad;
    ctx.fillRect(x,0,w,top-18);
    ctx.fillRect(x,bottom+18,w,ground-bottom-18);
    ctx.fillStyle="#2a9c42";
    ctx.fillRect(x-5,top-22,w+10,22);
    ctx.fillRect(x-5,bottom,w+10,22);
    ctx.fillStyle="#8af06b";
    ctx.fillRect(x+12,0,7,Math.max(0,top-22));
    ctx.fillRect(x+12,bottom+22,7,Math.max(0,ground-bottom-22));
    ctx.strokeStyle="#176c35"; ctx.lineWidth=2;
    ctx.strokeRect(x,0,w,top-18); ctx.strokeRect(x,bottom+18,w,ground-bottom-18);
    ctx.strokeRect(x-5,top-22,w+10,22); ctx.strokeRect(x-5,bottom,w+10,22);
  }

  function drawGround(dt) {
    const y=640-api.groundH();
    groundShift=(groundShift+dt*190)%32;
    ctx.fillStyle="#ded08a"; ctx.fillRect(0,y,480,88);
    ctx.fillStyle="#80c94b"; ctx.fillRect(0,y,480,13);
    ctx.fillStyle="#5aa83d"; ctx.fillRect(0,y,480,4);
    ctx.save(); ctx.beginPath(); ctx.rect(0,y+13,480,75); ctx.clip();
    ctx.strokeStyle="#b9a76b"; ctx.lineWidth=2;
    for(let x=-32-groundShift;x<520;x+=32){
      ctx.beginPath(); ctx.moveTo(x,y+30); ctx.lineTo(x+17,y+51); ctx.lineTo(x+3,y+72); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBird(y,angle) {
    ctx.save(); ctx.translate(api.birdX(),y); ctx.rotate(angle);
    // tail
    ctx.fillStyle="#f39b28"; ctx.beginPath(); ctx.moveTo(-15,1); ctx.lineTo(-25,-5); ctx.lineTo(-23,8); ctx.closePath(); ctx.fill();
    // body
    ctx.fillStyle="#ffd447"; ctx.beginPath(); ctx.ellipse(0,0,19,15,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#c98220"; ctx.lineWidth=2; ctx.stroke();
    // wing
    ctx.fillStyle="#f5a832"; ctx.beginPath(); ctx.ellipse(-5,5,9,6,-.35,0,Math.PI*2); ctx.fill();
    // eye
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(9,-7,6,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#263342"; ctx.beginPath(); ctx.arc(11,-7,2.5,0,Math.PI*2); ctx.fill();
    // beak
    ctx.fillStyle="#f47735"; ctx.beginPath(); ctx.moveTo(15,-1); ctx.lineTo(29,3); ctx.lineTo(15,7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function text(str,y,size,color="#fff") {
    ctx.save(); ctx.font=`900 ${size}px system-ui, sans-serif`;
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=5; ctx.strokeStyle="rgba(35,65,75,.55)"; ctx.strokeText(str,240,y);
    ctx.fillStyle=color; ctx.fillText(str,240,y); ctx.restore();
  }

  function draw() {
    const s=api.state(), y=api.birdY();
    drawBackground(0);
    for(let i=0;i<pipeCount;i++) drawPipe(api.pipeX(i),api.pipeGap(i));
    drawGround(0);
    drawBird(y,api.birdAngle());

    score=api.score(); state=s;
    scoreEl.textContent=score;
    if(score>best) { best=score; localStorage.setItem("flappyBest",String(best)); bestEl.textContent=best; }

    if(s===0) {
      text("FLAPPY BIRD",185,43);
      roundedRect(105,280,270,75,18,"rgba(20,70,75,.24)","rgba(255,255,255,.75)");
      text("TAP TO START",317,22,"#fff4c7");
      hint.textContent="Tap, click, or press SPACE to fly";
    } else if(s===2) {
      roundedRect(75,205,330,220,20,"rgba(18,42,55,.84)","rgba(255,255,255,.85)");
      text("GAME OVER",250,37,"#ffdc66");
      text(`SCORE  ${score}`,310,24);
      text(`BEST  ${best}`,348,20,"#a8f28a");
      text("TAP OR PRESS ENTER",395,15,"#d9f5ff");
      hint.textContent="Tap or press ENTER to play again";
    } else {
      hint.textContent="SPACE · CLICK · TAP";
    }
  }

  function loop(now) {
    if(!ready) return;
    const dt=Math.min((now-lastTime)/1000 || 0, .04); lastTime=now;
    if(api.state()===1) api.update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function flap() { if(ready) api.flap(); }
  canvas.addEventListener("pointerdown", e => { e.preventDefault(); flap(); });
  window.addEventListener("keydown", e => {
    if(["Space","ArrowUp","KeyW","Enter"].includes(e.code)) {
      e.preventDefault(); flap();
    }
  });
  window.addEventListener("wasm-ready", initAPI, {once:true});
  if(typeof Module !== "undefined" && Module.calledRun) initAPI();
})();
