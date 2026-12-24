"use strict";
/*
  A DAY IN YOUR FUTURE
  BST student-made Christmas campus adventure | Problem 9: Stamp Trail.
  All architecture, characters, signage, lighting and game mechanics are
  generated locally. No engines, frameworks, assets or network calls.

  1. Campus / scenes + player controls
  2. Five mission state machines
  3. Native WebGL geometry and camera (with playable 2D fallback)
  4. HUD, persistence, final portfolio
*/
const $=id=>document.getElementById(id);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const length=(x,y)=>Math.hypot(x,y);
const dist=(a,b)=>length(a.x-b.x,a.y-b.y);
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const rand=(a,b)=>a+Math.random()*(b-a);
const seed=i=>{const a=Math.sin(i*127.1+311.7)*43758.5453;return a-Math.floor(a);};
const mobile=()=>innerWidth<=720||matchMedia("(pointer:coarse)").matches;
const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
const STORAGE="bst-a-day-2026-v1";
const STAMPS=[
 {symbol:"⌖",title:"First Arrival",skill:"Belonging",message:"Your student ID is active. Welcome to BST.",value:"A campus beyond classrooms"},
 {symbol:"ϟ",title:"Engineering Lab",skill:"Learning",message:"Three robot modules are calibrated.",value:"Learn engineering by actually doing it"},
 {symbol:"◉",title:"Sports Challenge",skill:"Team spirit",message:"Three goals scored on the field.",value:"Life beyond academics"},
 {symbol:"✳",title:"Campus Café",skill:"Collaboration",message:"Your hardware and software teammates are ready.",value:"A community of builders"},
 {symbol:"▦",title:"Innovation Hub",skill:"Innovation",message:"Your robot passed the entire test course.",value:"Turn an idea into a real prototype"}
];
const CORD={
 welcome:{x:550,y:590,r:36,label:"WELCOME DESK",action:"Activate student ID"},
 orientation:{x:560,y:315,r:40,label:"P3 · ACADEMIC BLOCK",action:"Scan ID at academic block"},
 classroom:{x:560,y:315,r:42,label:"P3 · CLASSROOM",action:"Enter classroom"},
 sports:{x:900,y:615,r:42,label:"SPORTS GROUND",action:"Enter football field"},
 cafe:{x:195,y:573,r:42,label:"CAMPUS CAFÉ",action:"Meet your project team"},
 hub:{x:815,y:337,r:42,label:"INNOVATION HUB",action:"Enter innovation lab"},
 festival:{x:650,y:482,r:44,label:"CHRISTMAS FESTIVAL",action:"Showcase your robot"}
};
const STATIONS=[
 {x:125,y:170,r:32,label:"SENSOR",action:"Calibrate sensor",hint:"Give the robot a way to see obstacles."},
 {x:455,y:170,r:32,label:"CONTROLLER",action:"Connect controller",hint:"Give the robot a brain to process input."},
 {x:290,y:95,r:33,label:"MOTOR",action:"Calibrate motors",hint:"Finish the robot's movement system."}
];
const NPCS=[
 {x:125,y:603,r:30,label:"ASHA · HARDWARE",name:"Asha",role:"Hardware",shirt:"#263e52",skin:"#ba896b",action:"Recruit hardware teammate"},
 {x:265,y:610,r:30,label:"ARJUN · SOFTWARE",name:"Arjun",role:"Software",shirt:"#223850",skin:"#a97856",action:"Recruit software teammate"},
 {x:196,y:668,r:29,label:"MIRA · MEDIA",name:"Mira",role:"Media",shirt:"#43577e",skin:"#cf9b7a",action:"Talk to Mira"}
];
const LAB_GATES=[
 {x:155,y:350,r:25,label:"CHECKPOINT 1"},
 {x:435,y:240,r:25,label:"CHECKPOINT 2"},
 {x:148,y:112,r:25,label:"CHECKPOINT 3"},
 {x:300,y:60,r:27,label:"FINISH DOCK"}
];
const SCENES={campus:{w:1120,h:890,name:"SATTVA GLOBAL · CAMPUS",spawn:[550,740]},classroom:{w:580,h:500,name:"P3 · CLASSROOM",spawn:[290,443]},sports:{w:600,h:490,name:"BST · SPORTS GROUND",spawn:[300,370]},lab:{w:600,h:500,name:"BST · INNOVATION HUB",spawn:[300,443]}};
const facadeY=x=>185+.00048*(x-560)*(x-560);
const campusBlocks=[];
for(let x=108;x<1012;x+=42)campusBlocks.push({x,y:15,w:42,h:facadeY(x+21)-15});
campusBlocks.push({x:376,y:135,w:300,h:139},{x:80,y:433,w:210,h:91},{x:385,y:369,w:65,h:69},{x:326,y:405,w:45,h:42},{x:743,y:424,w:35,h:35},{x:565,y:570,w:66,h:12},{x:610,y:424,w:101,h:42});
const classroomBlocks=[];
for(const y of [245,323,398])for(const x of [43,345])classroomBlocks.push({x,y,w:187,h:26},{x:x+7,y:y+29,w:177,h:29});
classroomBlocks.push({x:32,y:101,w:154,h:35},{x:394,y:101,w:154,h:35},{x:218,y:27,w:142,h:35});
const labBlocks=[{x:18,y:170,w:180,h:37},{x:265,y:292,w:185,h:34},{x:255,y:145,w:33,h:93},{x:395,y:58,w:103,h:32},{x:75,y:62,w:50,h:20}];
const obstacles=()=>scene==="campus"?campusBlocks:scene==="classroom"?classroomBlocks:scene==="lab"?labBlocks:[];
let scene="campus",mode="menu",profile=null,mission=0,step=0,goals=0,recruits=[],robotGate=0,clock=0,lastFrame=0,night=0,toastUntil=0,notifyUntil=0;
let player={x:550,y:740,face:-Math.PI/2,walking:false},yaw=0,held=new Set(),stick={x:0,y:0},stickId=null,drag=null,actionHeld=false;
let aim=0,power=0,shot=null,kickCooldown=0,festivalStart=0,transitioning=false,renderer=null,saveTimer=0;
let view={w:1000,h:560,dpr:1};
let navRoute=[],navKey="",navTime=-1,navOrigin={x:0,y:0},chapterUntil=0;
const PATH_GRID=12;
let photoData="",photoFileName="BST-Campus.png";
const canvas=$("overlayCanvas"),ctx=canvas.getContext("2d"),map=$("mapCanvas"),mapCtx=map.getContext("2d");
function safeName(s){return String(s||"").trim().replace(/[\u0000-\u001f]/g,"").slice(0,22)||"Future Builder";}
function readSaved(){
 try{const s=JSON.parse(localStorage.getItem(STORAGE)||"null");if(!s||!Number.isInteger(s.completed)||s.completed<0||s.completed>5)return null;return{name:safeName(s.name),completed:s.completed,seconds:clamp(Number(s.seconds)||0,0,99999),finished:!!s.finished&&s.completed===5};}catch(_){return null;}
}
function save(){if(!profile)return;try{localStorage.setItem(STORAGE,JSON.stringify(profile));}catch(_){}}
function resetProfile(){profile=null;try{localStorage.removeItem(STORAGE);}catch(_){}}
function near(p,r=p.r||32){return dist(player,p)<r;}
function blocked(x,y,r=10){
 const s=SCENES[scene];if(x<20+r||y<18+r||x>s.w-20-r||y>s.h-20-r)return true;
 return obstacles().some(o=>x>o.x-r&&x<o.x+o.w+r&&y>o.y-r&&y<o.y+o.h+r);
}
// The same collision map guides players around the real obstacles. Recalculate
// only when a new destination is selected or the player has moved.
function clearRouteSegment(a,b,r){
 const count=Math.max(1,Math.ceil(dist(a,b)/5));
 for(let k=0;k<=count;k++)if(blocked(lerp(a.x,b.x,k/count),lerp(a.y,b.y,k/count),r))return false;
 return true;
}
function routeTo(target){
 if(!target)return[];
 const r=scene==="lab"?13:10;
 if(near(target,target.r-3))return[];
 if(clearRouteSegment(player,target,r))return [{x:player.x,y:player.y},{x:target.x,y:target.y}];
 const {w,h}=SCENES[scene],n=Math.ceil(w/PATH_GRID)+1,m=Math.ceil(h/PATH_GRID)+1,sz=n*m;
 const from=new Int32Array(sz);from.fill(-2);
 const q=new Int32Array(sz);let count=0,cursor=0,goal=-1;
 const point=i=>({x:(i%n)*PATH_GRID,y:Math.floor(i/n)*PATH_GRID});
 let best=-1,bestDistance=Infinity;
 const bx=Math.round(player.x/PATH_GRID),by=Math.round(player.y/PATH_GRID);
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const x=bx+dx,y=by+dy;if(x<0||x>=n||y<0||y>=m)continue;
  const i=y*n+x,a=point(i),distance=dist(a,player);
  if(distance<bestDistance&&clearRouteSegment(player,a,r)){best=i;bestDistance=distance;}
 }
 if(best<0)return[];
 q[count++]=best;from[best]=-1;
 while(cursor<count){
  const i=q[cursor++],x=i%n,y=Math.floor(i/n),a=point(i);
  if(dist(a,target)<target.r-3){goal=i;break;}
  for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
   const nx=x+dx,ny=y+dy;if(nx<0||nx>=n||ny<0||ny>=m)continue;
   const j=ny*n+nx;if(from[j]!==-2)continue;const b=point(j);
   if(!clearRouteSegment(a,b,r))continue;
   from[j]=i;q[count++]=j;
  }
 }
 if(goal<0)return[];
 const route=[];for(let i=goal;i>=0;i=from[i])route.push(point(i));route.reverse();route.unshift({x:player.x,y:player.y});
 // Connect clear segments so routes never zigzag between grid squares.
 const smooth=[route[0]];
 for(let i=0;i<route.length-1;){let j=route.length-1;while(j>i+1&&!clearRouteSegment(route[i],route[j],r))j--;smooth.push(route[j]);i=j;}
 return smooth;
}
function refreshRoute(){
 const target=currentTarget(),key=target?scene+":"+target.x+":"+target.y:"";
 if(!target){navRoute=[];navKey="";return;}
 if(key!==navKey||((clock-navTime>.25)&&dist(player,navOrigin)>10)){
  navRoute=routeTo(target);navKey=key;navTime=clock;navOrigin={x:player.x,y:player.y};
 }
}
function routeLength(){return navRoute.slice(1).reduce((sum,p,i)=>sum+dist(navRoute[i],p),0);}
function showChapter(){
 if(mode!=="play")return;
 const d=$("chapterIntro");$("chapterTime").textContent=mission===5?"06:30 PM · CHRISTMAS":$("timeOfDay").textContent;
 $("chapterName").textContent=scene==="classroom"?"Learn by building.":scene==="sports"?"Beyond the classroom.":scene==="lab"?"Make it move.":mission===5?"The festival awaits.":"Welcome to BST.";
 $("chapterSubtitle").textContent=SCENES[scene].name;
 d.hidden=true;void d.offsetWidth;d.hidden=false;chapterUntil=clock+1.05;
}
function movement(){
 let x=(held.has("right")?1:0)-(held.has("left")?1:0)+stick.x,y=(held.has("down")?1:0)-(held.has("up")?1:0)+stick.y;
 const m=length(x,y);if(m>1){x/=m;y/=m;}return{x,y};
}
function movePlayer(dt){
 const m=movement();if(held.has("lookLeft"))yaw-=dt*1.8;if(held.has("lookRight"))yaw+=dt*1.8;
 // W moves in camera-forward direction; D moves to camera-right.
 const dx=-m.x*Math.cos(yaw)-m.y*Math.sin(yaw),dy=-m.x*Math.sin(yaw)+m.y*Math.cos(yaw);
 const magnitude=length(dx,dy),speed=scene==="lab"?(actionHeld?145:92):118;
 player.walking=magnitude>.07;if(!player.walking)return;
 const nx=player.x+dx*dt*speed,ny=player.y+dy*dt*speed,r=scene==="lab"?12:9;
 if(!blocked(nx,player.y,r))player.x=nx;if(!blocked(player.x,ny,r))player.y=ny;
 player.face+=angleDiff(Math.atan2(dy,dx),player.face)*Math.min(1,dt*13);
}
function setScene(next,position){
 scene=next;const p=position||SCENES[scene].spawn;player={x:p[0],y:p[1],face:-Math.PI/2,walking:false};yaw=0;held.clear();resetStick();actionHeld=false;shot=null;power=0;aim=0;kickCooldown=0;
 navRoute=[];navKey="";if(renderer)renderer.resetCamera();$("locationName").textContent=SCENES[scene].name;$("mapName").textContent=scene==="campus"?"◉ CAMPUS":scene==="classroom"?"◉ CLASSROOM":"◉ LAB";updateHUD();
}
function changeScene(next,pos){
 if(transitioning)return;transitioning=true;$("fade").classList.add("active");
 setTimeout(()=>{setScene(next,pos);$("fade").classList.remove("active");transitioning=false;if(next!=="campus")showChapter();},190);
}
function currentTarget(){
 if(mode!=="play")return null;
 if(scene==="classroom")return STATIONS[Math.min(step,2)];
 if(scene==="sports")return null;
 if(scene==="lab")return LAB_GATES[Math.min(robotGate,3)];
 if(mission===0)return step===0?CORD.welcome:CORD.orientation;
 if(mission===1)return CORD.classroom;
 if(mission===2)return CORD.sports;
 if(mission===3){
  if(step===0)return CORD.cafe;
  return NPCS.filter(n=>n.role!=="Media"&&!recruits.includes(n.role)).sort((a,b)=>dist(player,a)-dist(player,b))[0]||CORD.cafe;
 }
 if(mission===4)return CORD.hub;
 return CORD.festival;
}
function interactable(){
 if(mode!=="play"||transitioning||scene==="sports"||scene==="lab")return null;
 if(scene==="classroom")return STATIONS.find(p=>near(p));
 if(scene==="campus"&&mission===3&&step===1)return NPCS.find(p=>near(p));
 const t=currentTarget();return t&&near(t)?t:null;
}
function objective(){
 if(mission===0)return step===0?["Activate your student ID.","Find the welcome desk. Press E / INTERACT when close.",0,2]:["Discover your academic block.","Follow the blue marker to the P3 entrance and scan your ID.",1,2];
 if(mission===1)return scene==="classroom"?["Calibrate the "+STATIONS[Math.min(step,2)].label.toLowerCase()+".",STATIONS[Math.min(step,2)].hint,step,3]:["Head to your engineering classroom.","Enter the P3 academic block to build your first robot.",0,3];
 if(mission===2)return scene==="sports"?["Score three football goals.","Aim with left/right. Hold, then release E / SHOOT.",goals,3]:["Time for a campus football challenge.","Follow the marker to the sports ground.",0,3];
 if(mission===3)return step===0?["Meet students at the campus café.","Go to the café to find teammates for the robot.",0,2]:["Find your hardware & software team.","Approach the students and recruit the right teammates.",recruits.length,2];
 if(mission===4)return scene==="lab"?["Drive the robot to "+(robotGate===3?"the finish dock.":"checkpoint "+(robotGate+1)+"."),"Control the robot with the movement controls. Avoid benches and barriers.",robotGate,4]:["Test your robot at the Innovation Hub.","Follow the marker to the engineering lab.",0,4];
 return ["Showcase your robot at the festival.","All five stamps are earned. Head to the courtyard celebration.",5,5];
}
function updateHUD(){
 $("stampTally").textContent=Math.min(mission,5)+"/5";$("dayProgress").style.width=(mission*20)+"%";$("stampList").replaceChildren();
 STAMPS.forEach((s,i)=>{const e=document.createElement("span");e.textContent=i<mission?"✓":s.symbol;e.className=i<mission?"done":i===mission?"active":"";e.title=s.title+(i<mission?" — earned":"");e.setAttribute("aria-label",s.title+(i<mission?" earned":i===mission?" current mission":" locked"));$("stampList").append(e);});
 $("missionNumber").textContent=mission<5?String(mission+1).padStart(2,"0")+" / 05":"ALL 5";
 $("missionTitle").textContent=mission<5?STAMPS[mission].title.toUpperCase():"INNOVATION FESTIVAL";
 $("passFoot").textContent=mission===5?"Future Portfolio unlocked":mission+" of 5 experiences completed";
 const o=objective();$("objective").textContent=o[0];$("objectiveDetail").textContent=o[1];$("subProgress").replaceChildren();
 for(let i=0;i<o[3];i++){const e=document.createElement("i");if(i<o[2])e.className="done";$("subProgress").append(e);}
 $("timeOfDay").textContent=mission===5?"06:30 PM":["09:00 AM","10:15 AM","12:15 PM","02:00 PM","04:30 PM"][mission];
 $("sportPanel").hidden=scene!=="sports";$("miniMap").hidden=scene==="sports";
 $("action").replaceChildren(document.createTextNode(scene==="sports"?"●":scene==="lab"?"↗":"E"));const label=document.createElement("span");label.textContent=scene==="sports"?"SHOOT":scene==="lab"?"BOOST":"INTERACT";$("action").append(label);
 $("action").setAttribute("aria-label",scene==="sports"?"Hold and release to shoot":scene==="lab"?"Robot boost":"Interact");
}
function tell(s,seconds=2.8){$("notification").textContent=s;$("notification").classList.add("visible");notifyUntil=clock+seconds;}
function earn(){
 if(mission>=5||!profile)return;const s=STAMPS[mission];mission++;profile.completed=mission;step=0;save();
 $("toastGlyph").textContent=s.symbol;$("toastTitle").textContent=s.title;$("toastMessage").textContent=s.message;$("toastValue").textContent=s.value;$("milestoneToast").hidden=false;toastUntil=clock+3.8;
 if(mission===5){night=0;$("world").classList.add("night");}
 updateHUD();
}
function interact(){
 if(mode!=="play"||transitioning)return;
 const t=interactable();if(!t){tell("Move closer to the highlighted marker.");return;}
 if(scene==="classroom"){
  if(t!==STATIONS[step]){tell("Follow the numbered sensor → controller → motor sequence.");return;}
  step++;tell(["Sensor calibrated · detection online","Controller connected · logic online","Motors calibrated · movement ready"][step-1]);
  if(step===3){earn();changeScene("campus",[560,331]);}else updateHUD();return;
 }
 if(mission===0){if(step===0){step=1;tell("Student ID activated. Welcome to BST!");updateHUD();}else{earn();tell("Your first stamp is earned. Enter the classroom.");}return;}
 if(mission===1){step=0;changeScene("classroom");tell("Start at the sensor workstation.");return;}
 if(mission===2){goals=0;changeScene("sports");tell("Aim away from the moving goalkeeper.");return;}
 if(mission===3){
  if(step===0){step=1;recruits=[];tell("Your robot needs hardware and software teammates.");updateHUD();return;}
  if(t.role==="Media"){tell("Mira: I can photograph the festival! Find hardware and software teammates.");return;}
  if(recruits.includes(t.role)){tell(t.name+" is already on your team.");return;}
  recruits.push(t.role);tell(t.name+" joined your team!");if(recruits.length===2)earn();else updateHUD();return;
 }
 if(mission===4){robotGate=0;changeScene("lab");tell("Prototype ready. Drive through the three numbered gates and return to the dock.");return;}
 if(mission===5){mode="festival";festivalStart=clock;player.walking=false;held.clear();resetStick();$("hud").hidden=true;$("festival").hidden=false;$("pauseBtn").disabled=true;renderer?.resetCamera();profile.finished=true;save();$("chapterIntro").hidden=true;}
}
function shotBegin(){if(!shot&&kickCooldown<=0&&mode==="play"&&scene==="sports"){actionHeld=true;power=.08;}}
function shotRelease(){
 if(!actionHeld||scene!=="sports")return;actionHeld=false;
 if(shot||kickCooldown>0)return;
 const strength=power;shot={t:0,duration:.78+(1-strength)*.38,startX:300,endX:300+aim,startY:357,endY:81,z:3,strength,result:false,ballX:300,ballY:357};power=0;$("shotStatus").textContent="Shot in flight…";
}
const keeperX=()=>300+Math.sin(clock*1.73)*47;
function sportTick(dt){
 if(kickCooldown>0)kickCooldown=Math.max(0,kickCooldown-dt);
 if(!shot){const m=movement();aim=clamp(aim-m.x*dt*87,-69,69);}
 if(actionHeld&&!shot)power=clamp(power+dt*.95,0,1);
 if(shot){const s=shot;s.t+=dt;const q=clamp(s.t/s.duration,0,1);s.ballX=lerp(s.startX,s.endX,q);s.ballY=lerp(s.startY,s.endY,q);s.z=3+Math.sin(q*Math.PI)*(8+22*s.strength);
  if(q===1&&!s.result){s.result=true;let yes=s.strength>=.42&&Math.abs(s.endX-keeperX())>16;
   if(yes){goals++;$("goalCount").textContent=goals+" / 3 GOALS";$("shotStatus").textContent="GOAL!";tell("GOAL! "+goals+" / 3",1.2);updateHUD();}
   else{$("shotStatus").textContent=s.strength<.42?"More power!":"Saved by the keeper";tell(s.strength<.42?"Not enough power — hold longer.":"Saved! Aim into the corners.",1.5);}
  }
  if(s.t>s.duration+.55){shot=null;kickCooldown=.18;aim=0;if(goals===3){earn();changeScene("campus",[900,616]);}else $("shotStatus").textContent="Aim away from the keeper";}
 }
 $("powerFill").style.width=power*100+"%";$("powerLabel").textContent=power>0?Math.round(power*100)+"%":"HOLD TO KICK";$("goalCount").textContent=goals+" / 3 GOALS";
}
function labTick(){
 const gate=LAB_GATES[robotGate];if(!gate||!near(gate))return;
 robotGate++;tell(robotGate===4?"All tests passed. Prototype ready!":"Checkpoint "+robotGate+" passed!");if(robotGate===4){earn();changeScene("campus",[815,355]);}else updateHUD();
}
function beginAction(){
 if(mode!=="play"||transitioning)return;
 if(scene==="sports"){shotBegin();return;}
 if(scene==="lab"){actionHeld=true;tell("Boost engaged · steer carefully.",1.5);return;}interact();
}
function endAction(){if(scene==="sports")shotRelease();else actionHeld=false;}
function startDay(useSaved=false){
 const s=useSaved?readSaved():null;profile=s||{name:safeName($("playerName").value),completed:0,seconds:0,finished:false};mission=profile.completed;step=0;goals=0;recruits=mission>3?["Hardware","Software"]:[];robotGate=0;night=mission===5?1:0;save();
 $("menu").hidden=true;$("game").hidden=false;$("result").hidden=true;$("festival").hidden=true;$("hud").hidden=false;$("milestoneToast").hidden=true;$("pauseBtn").disabled=false;$("photoBtn").disabled=false;$("game").dataset.mode="play";mode="play";$("world").classList.toggle("night",mission===5);
 if(profile.finished){showResult();return;}
 const positions=[[550,710],[560,340],[560,331],[900,616],[195,590],[815,355]];setScene("campus",positions[mission]);if(!mission)showChapter();tell(mission?"Passport restored. Continue your journey.":"Welcome to your first day at BST.",2.5);
}
function home(){
 save();mode="menu";$("game").hidden=false;$("result").hidden=true;$("menu").hidden=false;$("festival").hidden=true;$("hud").hidden=true;$("milestoneToast").hidden=true;$("pauseBtn").disabled=true;$("photoBtn").disabled=false;$("chapterIntro").hidden=true;$("world").classList.remove("night");night=0;mission=0;step=0;setScene("campus");$("game").dataset.mode="menu";const s=readSaved();$("resumeBtn").hidden=!s;$("resumeBtn").textContent=s?.finished?"View your Future Portfolio →":"Continue saved passport · "+(s?.completed||0)+"/5 stamps →";
}
function resetStick(){stick={x:0,y:0};stickId=null;$("knob").style.transform="translate(-50%,-50%)";}
function showDialog(id){const d=$(id);if(!d.open)d.showModal();}
function closeDialog(id){const d=$(id);if(d.open)d.close();}
function paused(){return ["helpDialog","pauseDialog","resetDialog","exploreDialog","photoDialog"].some(id=>$(id).open);}
function resize(){const r=$("world").getBoundingClientRect();view.w=Math.max(1,r.width);view.h=Math.max(1,r.height);view.dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(view.w*view.dpr);canvas.height=Math.round(view.h*view.dpr);}

/* ===== Native procedural WebGL renderer ===== */
function createRenderer(){
  const surface=$("glCanvas");const gl=surface.getContext("webgl",{alpha:true,antialias:true,powerPreference:"high-performance"});if(!gl)return null;
  const norm=v=>{const m=Math.hypot(...v)||1;return v.map(x=>x/m);};
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function mul(a,b){
    const m=new Float32Array(16);
    for(let c=0;c<4;c++)for(let r=0;r<4;r++)m[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
    return m;
  }
  function lookAt(eye,target){
    const z=norm(sub(eye,target)),x=norm(cross([0,0,1],z)),y=cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  }
  function perspective(fov,aspect,near,far){
    const f=1/Math.tan(fov/2),n=1/(near-far);
    return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*n,-1,0,0,2*far*near*n,0]);
  }
  function shader(type,source){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)||"Shader error");
    return sh;
  }

  const vs=`
    attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aMaterial;
    uniform mat4 uVP; varying vec3 vP; varying vec3 vN; varying vec4 vM;
    void main(){vP=aPosition;vN=aNormal;vM=aMaterial;gl_Position=uVP*vec4(aPosition,1.0);}
  `;
  const fs=`
    precision mediump float; uniform vec3 uEye; uniform float uNight; uniform float uIndoor;
    varying vec3 vP; varying vec3 vN; varying vec4 vM;
    void main(){
      if(vM.a<-.1){gl_FragColor=vec4(.09,.13,.16,.24+uNight*.12);return;}
      vec3 n=normalize(vN); vec3 sun=normalize(vec3(-.43,.52,.87));
      float diffuse=max(dot(n,sun),0.);float sky=max(n.z,0.);
      float ambient=.80+.20*clamp(vP.z/32.,0.,1.);
      vec3 day=(vec3(.64,.70,.76)+diffuse*vec3(.56,.49,.37)+sky*.085)*ambient;
      vec3 dusk=vec3(.35,.42,.58)+diffuse*vec3(.18,.14,.13);
      vec3 col=vM.rgb*mix(day,dusk,uNight*(1.-uIndoor*.75));
      if(vM.a>.25&&vM.a<.9){
        vec3 v=normalize(uEye-vP);float fres=pow(1.-abs(dot(v,n)),2.2);
        float height=clamp(vP.z/180.,0.,1.);
        float reflection=.5+.5*sin(vP.x*.025+vP.y*.035+vP.z*.046);
        float treeBand=smoothstep(30.,125.,vP.z+.0)*.38;
        float groundGlow=smoothstep(10.,135.,vP.z);
        float highlight=pow(max(0.,sin(vP.x*.019+vP.z*.033+vP.y*.01)),10.);
        vec3 reflected=mix(vec3(.12,.23,.27),vec3(.56,.76,.88),height*.42+groundGlow*.38+reflection*.11);
        reflected=mix(reflected,vec3(.15,.28,.27),treeBand*(1.-groundGlow)*(.5+.5*reflection));
        reflected+=highlight*vec3(.10,.12,.12);
        reflected=mix(reflected,vec3(.084,.16,.35),uNight);
        col=mix(col,reflected,.34+fres*.48);
        col+=vec3(.10,.12,.14)*pow(max(dot(reflect(-sun,n),v),0.),30.);
      }
      if(vM.a>.9&&vM.a<1.1)col=vM.rgb*(1.+uNight*.24);
      if(vM.a>1.1)col=mix(col,vec3(.95,.77,.48),uNight*.80);
      if(vM.a>=0.&&vM.a<.2){
        float grain=fract(sin(dot(floor(vP.xy*1.7+vP.z),vec2(12.9898,78.233)))*43758.5453);
        col*=.991+grain*.016;
      }
      float fog=smoothstep(850.,2300.,length(uEye.xy-vP.xy))*(1.-uIndoor);
      col=mix(col,mix(vec3(.68,.79,.85),vec3(.19,.27,.43),uNight),fog*.75);
      gl_FragColor=vec4(clamp(col,0.,1.),1.);
    }`;
  function link(v,f){const p=gl.createProgram(),vsh=shader(gl.VERTEX_SHADER,v),fsh=shader(gl.FRAGMENT_SHADER,f);gl.attachShader(p,vsh);gl.attachShader(p,fsh);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.deleteShader(vsh);gl.deleteShader(fsh);return p;}
  const program=link(vs,fs),pos=gl.getAttribLocation(program,"aPosition"),nor=gl.getAttribLocation(program,"aNormal"),mat=gl.getAttribLocation(program,"aMaterial");
  const vpLoc=gl.getUniformLocation(program,"uVP"),eyeLoc=gl.getUniformLocation(program,"uEye"),nightLoc=gl.getUniformLocation(program,"uNight"),indoorLoc=gl.getUniformLocation(program,"uIndoor");
  const signProgram=link(`attribute vec3 aP;attribute vec2 aUV;uniform mat4 uVP;varying vec2 uv;void main(){uv=aUV;gl_Position=uVP*vec4(aP,1.0);}`,`precision mediump float;varying vec2 uv;uniform sampler2D uTex;void main(){vec4 c=texture2D(uTex,uv);if(c.a<.08)discard;gl_FragColor=c;}`);
  const sp=gl.getAttribLocation(signProgram,"aP"),su=gl.getAttribLocation(signProgram,"aUV"),svp=gl.getUniformLocation(signProgram,"uVP"),stex=gl.getUniformLocation(signProgram,"uTex");
  const meshes=new Map(),dynamicBuffer=gl.createBuffer();let stream=[],signs=[],vp=null,camera=[550,750,105],look=[550,400,66],ready=false,last=0;
  const colors=new Map();
  function color(hex,kind=0){
    const k=hex+";"+kind;if(colors.has(k))return colors.get(k);
    const num=parseInt(hex.replace("#",""),16);
    const c=[((num>>16)&255)/255,((num>>8)&255)/255,(num&255)/255,kind];colors.set(k,c);return c;
  }
  function triangle(a,b,c,col){
    const n=norm(cross(sub(b,a),sub(c,a)));
    for(const p of [a,b,c])stream.push(p[0],p[1],p[2],n[0],n[1],n[2],col[0],col[1],col[2],col[3]);
  }
  function quad(a,b,c,d,col){triangle(a,b,c,col);triangle(a,c,d,col);}
  const C=(h,m=0)=>color(h,m);
  function rect3(x,y,w,d,z,c){quad([x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],c);}
  function box(x,y,z,w,d,h,top,side=top,other=side){
    if(w<=0||d<=0||h<=0)return;
    const a=[x,y,z],b=[x+w,y,z],c=[x+w,y+d,z],d0=[x,y+d,z],A=[x,y,z+h],B=[x+w,y,z+h],CC=[x+w,y+d,z+h],D=[x,y+d,z+h];
    quad(a,b,B,A,side);quad(b,c,CC,B,other);quad(c,d0,D,CC,side);quad(d0,a,A,D,other);quad(A,B,CC,D,top);
  }
  function cylinder(x,y,z,r1,r2,h,col,n=12,leanX=0,leanY=0){
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
      const A=[x+Math.cos(a)*r1,y+Math.sin(a)*r1,z],B=[x+Math.cos(b)*r1,y+Math.sin(b)*r1,z];
      const D=[x+leanX+Math.cos(a)*r2,y+leanY+Math.sin(a)*r2,z+h],CC=[x+leanX+Math.cos(b)*r2,y+leanY+Math.sin(b)*r2,z+h];
      quad(A,B,CC,D,col);if(r2>0)triangle([x+leanX,y+leanY,z+h],D,CC,col);
    }
  }
  function ball(x,y,z,rx,ry,rz,col,n=10,bands=5){
    function pt(a,b){return[x+Math.cos(a)*Math.cos(b)*rx,y+Math.sin(a)*Math.cos(b)*ry,z+Math.sin(b)*rz];}
    for(let j=0;j<bands;j++)for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,l=-Math.PI/2+j*Math.PI/bands,h=-Math.PI/2+(j+1)*Math.PI/bands;
      quad(pt(a,l),pt(b,l),pt(b,h),pt(a,h),col);
    }
  }
  function ring(x,y,z,r,width,col,n=40){
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
      const p=(angle,rad)=>[x+Math.cos(angle)*rad,y+Math.sin(angle)*rad,z];
      quad(p(a,r-width),p(a,r),p(b,r),p(b,r-width),col);
    }
  }
  function disc(x,y,z,r,col,n=24){
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
      triangle([x,y,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],[x+Math.cos(b)*r,y+Math.sin(b)*r,z],col);
    }
  }
  function beam(a,b,r,col){
    const axis=norm(sub(b,a)),helper=Math.abs(axis[2])<.9?[0,0,1]:[1,0,0],u=norm(cross(axis,helper)),v=cross(axis,u);
    const p=(c,angle)=>c.map((n,i)=>n+r*(Math.cos(angle)*u[i]+Math.sin(angle)*v[i]));
    for(let i=0;i<6;i++)quad(p(a,i*Math.PI/3),p(a,(i+1)*Math.PI/3),p(b,(i+1)*Math.PI/3),p(b,i*Math.PI/3),col);
  }
  function diamond(x,y,z,r,h,col,alt=col,a=0){
    const top=[x,y,z+h],bot=[x,y,z-h],pts=Array.from({length:4},(_,i)=>[x+Math.cos(a+i*Math.PI/2)*r,y+Math.sin(a+i*Math.PI/2)*r,z]);
    for(let i=0;i<4;i++){triangle(pts[i],pts[(i+1)%4],top,i%2?alt:col);triangle(pts[(i+1)%4],pts[i],bot,i%2?col:alt);}
  }
  function palm(x,y,size,seed){
    const h=64*size,dx=Math.sin(seed*2.16)*11*size,dy=Math.cos(seed*1.5)*8*size;
    disc(x,y,.18,19*size,C("#29483a"));
    cylinder(x,y,0,3.7*size,2.2*size,h,C("#8c8070"),9,dx,dy);
    for(let j=1;j<8;j++)cylinder(x+dx*j/8,y+dy*j/8,h*j/8,3.5*size-j*.12,3.3*size-j*.11,.65,C("#a99a83"),8);
    const ox=x+dx,oy=y+dy;
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+seed*.43,rx=Math.cos(a),ry=Math.sin(a),len=(26+j%3*6)*size;
      // Folded palm frond, built from a curved spine and angled leaflets.
      const start=[ox,oy,h],middle=[ox+rx*len*.48,oy+ry*len*.48,h+8*size],end=[ox+rx*len,oy+ry*len,h-10*size];
      const col=C(j%2?"#4e8056":"#3e704d");
      beam(start,middle,.55*size,C("#8ca75c"));beam(middle,end,.5*size,C("#8ca75c"));
      for(let k=0;k<6;k++){
        const t=k/6,q=t<.5?start.map((v,i)=>lerp(v,middle[i],t*2)):middle.map((v,i)=>lerp(v,end[i],t*2-1));
        const t2=(k+1)/6,q2=t2<.5?start.map((v,i)=>lerp(v,middle[i],t2*2)):middle.map((v,i)=>lerp(v,end[i],t2*2-1));
        const wide=Math.sin(t*Math.PI)*7*size+1.4;
        triangle(q,q2,[q[0]-ry*wide+rx*4,q[1]+rx*wide+ry*4,q[2]-2*size],col);
        triangle(q2,q,[q[0]+ry*wide+rx*4,q[1]-rx*wide+ry*4,q[2]-2*size],col);
      }
    }
    ball(ox,oy,h-1,4*size,4*size,5*size,C("#796447"),7,3);
  }
  function treeArt(t){
    const {x,y,size:s,seed}=t;
    if(seed%3===0){palm(x,y,s,seed);return;}
    disc(x,y,.13,24*s,C("#28493c"));
    cylinder(x,y,0,3.5*s,2.1*s,36*s,C("#756651"),8);
    const leaves=["#365c42","#507c50","#477447","#63895b"];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+seed*.5,r=(i===5?0:13)*s;
      ball(x+Math.cos(a)*r,y+Math.sin(a)*r,35*s+(i===5?13:0)*s,16*s,15*s,16*s,C(leaves[(i+seed)%4]),9,5);
    }
  }
  function rotatedBox(cx,cy,angle,x,y,z,w,d,h,top,side=top,other=side){
    const c=Math.cos(angle),s=Math.sin(angle),p=(X,Y,Z)=>[cx+X*c-Y*s,cy+X*s+Y*c,Z];
    const a=p(x,y,z),b=p(x+w,y,z),cc=p(x+w,y+d,z),d0=p(x,y+d,z),A=p(x,y,z+h),B=p(x+w,y,z+h),CC=p(x+w,y+d,z+h),D=p(x,y+d,z+h);
    quad(a,b,B,A,side);quad(b,cc,CC,B,other);quad(cc,d0,D,CC,side);quad(d0,a,A,D,other);quad(A,B,CC,D,top);
  }
  function human(x,y,angle,walking,shirt,skin="#ba8d6b",isPlayer=false){
    const c=Math.cos(angle),s=Math.sin(angle),walk=walking?Math.sin(clock*13)*7:0;
    const P=(xx,yy,zz)=>[x+xx*c-yy*s,y+xx*s+yy*c,zz];
    disc(x+2,y-1,.72,11.4,C("#101a20",-.4));
    const trousers=C("#314665"),skinC=C(skin),shoe=C("#202e40");
    for(const side of [-1,1]){
      const hip=P(0,side*4.4,17),knee=P(side*walk*.5,side*4.4,8),foot=P(side*walk,side*4.4,2);
      beam(hip,knee,2.65,trousers);beam(knee,foot,2.45,trousers);
      rotatedBox(x,y,angle,side*walk-1,side*4.4-2.6,0,6.3,5.2,3.2,shoe);
      const shoulder=P(0,side*8,30),elbow=P(-side*walk*.45,side*10,23),hand=P(-side*walk*.83,side*10,16);
      beam(shoulder,elbow,2.7,C(shirt));beam(elbow,hand,2.2,skinC);ball(hand[0],hand[1],hand[2],2.2,2,2.1,skinC,6,3);
    }
    rotatedBox(x,y,angle,-5.5,-7.5,16,11,15,17,C(shirt),C(shirt),C("#243b57"));
    // School-blue lanyard and visible ID badge over the black polo.
    beam(P(5.9,-3.5,32),P(6.2,0,23),.72,C("#5898ff",1));beam(P(5.9,3.5,32),P(6.2,0,23),.72,C("#5898ff",1));
    rotatedBox(x,y,angle,5.8,-1.65,20,1.8,3.3,4,C("#dfedf7"),C("#8eb5ed"));
    rotatedBox(x,y,angle,-8.4,-6,18,3.5,12,12,C("#456795"),C("#293d59"));
    rotatedBox(x,y,angle,-9.1,-5,19,1.0,10,8,C("#304b70"),C("#304b70"));
    rotatedBox(x,y,angle,-9.3,-4,26,1.2,8,0.6,C("#7597c6"));
    for(const side of [-1,1]){beam(P(4.7,side*5.1,32),P(5.7,side*5.1,18),.58,C("#394e6d"));rotatedBox(x,y,angle,side*walk-1,side*4.4-2.6,0,6.3,5.2,.65,C("#93a7b6"));}
    // Small shoulder trim and a stitched campus shield patch.
    rotatedBox(x,y,angle,5.7,-5,29,.25,2.4,3,C("#c0d0ea"));
    cylinder(x,y,32,2.1,2.1,3.8,skinC,8);
    ball(x,y,40,5.8,5.1,6.8,skinC,12,6);
    ball(x-c*1.1,y-s*1.1,44,5.8,5.3,3.5,C("#20232b"),12,5);
    const face=P(5.3,0,39.6);ball(face[0],face[1],face[2],1.4,1.4,1.2,skinC,6,3);
    if(isPlayer){ring(x,y,.86,17,1.6,C("#8fc9ff",1));}
  }
  // Flat surfaces and custom curved architectural strips.
  const white=C("#e8e9e3"),concrete=C("#c4c9c7"),metal=C("#253641"),glass=C("#477d9f",.5),darkGlass=C("#254858",.5),turf=C("#63906c"),paver=C("#aab0a8"),blue=C("#2255b9",1);
  function slab(points,z,h,top,side){
    const a=points.map(p=>[p[0],p[1],z]),b=points.map(p=>[p[0],p[1],z+h]);
    for(let i=0;i<4;i++)quad(a[i],a[(i+1)%4],b[(i+1)%4],b[i],side);quad(b[0],b[1],b[2],b[3],top);
  }
  function curvedStrip(x1,x2,z,h,col,d=3){
    const y1=facadeY(x1),y2=facadeY(x2);
    slab([[x1,y1-d],[x2,y2-d],[x2,y2],[x1,y1]],z,h,col,col);
  }
  function frontPanel(x1,x2,z,h,col,offset=.45){
    const a=facadeY(x1)+offset,b=facadeY(x2)+offset;
    quad([x2,b,z],[x1,a,z],[x1,a,z+h],[x2,b,z+h],col);
  }
  function textureSign(a,b,c,d,title,sub="",kind="blue"){
    // A canvas is the texture source; no raster file or outside asset.
    const img=document.createElement("canvas");img.width=768;img.height=256;const g=img.getContext("2d");
    if(!g)return;
    const bg=kind==="white"?"#f2f5f6":kind==="cafe"?"#171c20":kind==="poster"?"#142a52":"#19469b";
    g.fillStyle=bg;g.fillRect(0,0,768,256);g.fillStyle=kind==="white"?"#1c459c":"#fff";
    if(kind==="crest"){
      g.clearRect(0,0,768,256);g.save();g.translate(384,128);g.scale(1.7,1.7);
      g.beginPath();g.moveTo(0,-65);g.lineTo(58,-40);g.lineTo(58,4);g.quadraticCurveTo(55,45,0,69);g.quadraticCurveTo(-55,45,-58,4);g.lineTo(-58,-40);g.closePath();g.fillStyle="#2055b5";g.fill();g.strokeStyle="#fff";g.lineWidth=5;g.stroke();
      g.beginPath();g.moveTo(-28,-17);g.lineTo(0,-45);g.lineTo(28,-17);g.lineTo(15,-13);g.lineTo(0,-28);g.lineTo(-15,-13);g.closePath();g.fillStyle="#fff";g.fill();
      g.beginPath();g.moveTo(-33,-6);g.lineTo(-7,-2);g.lineTo(0,10);g.lineTo(7,-2);g.lineTo(33,-6);g.lineTo(17,29);g.lineTo(0,16);g.lineTo(-17,29);g.closePath();g.fill();g.restore();
    }else{
      g.textAlign="center";g.textBaseline="middle";let size=95;g.font="900 "+size+"px Arial";
      while(g.measureText(title).width>700&&size>23){size--;g.font="900 "+size+"px Arial";}
      g.fillText(title,384,sub?100:128);if(sub){g.font="700 34px Arial";g.fillText(sub,384,175,706);}
    }
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const buf=gl.createBuffer(),data=new Float32Array([...a,0,0,...b,1,0,...c,1,1,...a,0,0,...c,1,1,...d,0,1]);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);signs.push({tex,buf});
  }
  function signFront(x1,x2,y,z,h,title,sub,kind){
    textureSign([x2,y,z],[x1,y,z],[x1,y,z+h],[x2,y,z+h],title,sub,kind);
  }
  function shadow(x,y,w,d,height){
    const dx=height*.55,dy=-height*.55,pts=[[x,y],[x+w,y],[x+w+dx,y+dy],[x+w+dx,y+d+dy],[x+dx,y+d+dy],[x,y+d]];
    for(let i=1;i<pts.length-1;i++)triangle([pts[0][0],pts[0][1],.17],[pts[i][0],pts[i][1],.17],[pts[i+1][0],pts[i+1][1],.17],C("#000000",-.5));
  }
  function tileWalk(x,y,w,d,col="#a9ada8"){
    rect3(x,y,w,d,.3,C(col));const seam=C("#8b9696");
    for(let yy=0;yy<d-16;yy+=30)for(let xx=0;xx<w-20;xx+=44)if(seed(x+y+xx+yy)>.74)rect3(x+xx+.8,y+yy+.6,20.2,13.7,.322,C(seed(x+xx+yy)>.5?"#b3b7b0":"#a1a9a3"));
    for(let j=0;j<d;j+=15)rect3(x,y+j,w,.35,.33,seam);
    for(let j=0;j<w;j+=22)rect3(x+j,y,.32,d,.34,seam);
    // edge strips
    rect3(x,y,w,2,.35,concrete);rect3(x,y+d-2,w,2,.35,concrete);
  }
  function planter(x,y,w,d,h=7){
    box(x,y,0,w,d,h,C("#c1c9c4"),C("#879890"));rect3(x+2,y+2,w-4,d-4,h+.05,C("#3a5941"));
    for(let i=0;i<Math.floor(w/12);i++)ball(x+6+i*12,y+d/2,h+3,7,6,5,C(i%2?"#599250":"#42804a"),7,3);
  }
  function bush(x,y,r,n=0){ball(x,y,r*.65,r,r*.86,r*.7,C(n%2?"#4e8051":"#608e52"),8,4);for(let i=0;i<5;i++){const a=i*1.256;ball(x+Math.cos(a)*r*.74,y+Math.sin(a)*r*.63,r*.48,r*.53,r*.52,r*.5,C(i%2?"#67964e":"#4b7a43"),7,3);}}
  function lamp(x,y){
    cylinder(x,y,0,2,1.3,51,C("#35434e"),7);beam([x,y,50],[x+8,y,54],1.1,C("#35434e"));
    box(x+5,y-3,51,8,6,2,C("#e9e8d8",1),C("#40505a"));
  }
  function chair(x,y,z=0,orange=true){
    const c=C(orange?"#c88340":"#465d77");
    for(const dx of [-6,6])for(const dy of [-6,6])beam([x+dx,y+dy,z],[x+dx,y+dy,z+11],.85,metal);
    box(x-7,y-7,z+11,14,14,2,c,c);box(x-7,y+5,z+13,14,2,12,c,c);
  }
  function table(x,y,w,d,h=16,color=white){
    for(const dx of [2,w-4])for(const dy of [2,d-4])box(x+dx,y+dy,0,2,2,h,metal);
    box(x,y,h,w,d,2,color,concrete);
  }
  function laptop(x,y,z,col="#244466"){
    box(x-9,y-6,z,18,12,1,C("#667989"));box(x-9,y-7,z+1,18,1.2,12,C("#212e40"));quad([x+8,y-5.6,z+2],[x-8,y-5.6,z+2],[x-8,y-5.6,z+12],[x+8,y-5.6,z+12],C(col,1));
    for(let i=0;i<3;i++)box(x-6,y-5.45,z+4+i*2,9-i,0.12,.38,C(i===1?"#88d4c0":"#9fbcf9",1));
  }
  function curvedBuilding(){
    // Curved ivory façade from the supplied P3 reference, not a generic box.
    const H=208,x0=108,x1=1012,N=26;
    for(let i=0;i<N;i++){
      const a=lerp(x0,x1,i/N),b=lerp(x0,x1,(i+1)/N);
      slab([[a,18],[b,18],[b,facadeY(b)],[a,facadeY(a)]],0,H,white,white);
      curvedStrip(a,b,198,7,C("#e5e6e1"),4);
      // A dark full-height lower glazed curtain wall, separated in upper floors.
      for(let z=15;z<84;z+=23){frontPanel(a+1.5,b-1.5,z,21,darkGlass);frontPanel(a+1.5,b-1.5,z+19,1.2,C("#748891"),.85);}
      for(const z of [103,133,162]){
        // Repeated groups of cobalt panes between solid white masonry.
        if(i%4!==3){frontPanel(a+3,b-3,z,20,(i+Math.floor(z/30))%7===0?C("#7c96a2",1.2):i%3===0?darkGlass:glass);frontPanel(a+2.2,b-2.2,z-1.2,1.1,C("#809196"),1);const mid=(a+b)/2;frontPanel(mid-.5,mid+.5,z,20,C("#779baa"),.8);}
      }
      // Smooth curved roof parapet and separate white upper rail.
      curvedStrip(a,b,H,6,white,4);
      curvedStrip(a,b,H+12,4,white,2.5);
      if(i%4===0)curvedStrip(a,a+4,H+5,10,white,4);
      frontPanel(a+.3,a+1.3,0,86,C("#475a61"),.9);
      // A subtle seam in the masonry.
      frontPanel(a+.2,a+.55,87,111,C("#b8c6c7"),.75);for(const z of [91,126,155,191])frontPanel(a+.4,b-.4,z,.5,C("#b8c2c0"),.72);
    }
    box(x0-7,15,0,10,150,H,white,concrete);box(x1-2,15,0,10,150,H,white,concrete);
    // Deep graphite entrance volume, reflecting the blue sky and trees.
    const ex=376,ey=133,ew=300,ed=141;
    shadow(ex,ey,ew,ed,105);
    for(const x of [ex+10,ex+ew-20])box(x,ey+2,0,13,ed-5,52,white,concrete);
    box(ex,ey,46,ew,ed,92,C("#34444b"),C("#27343c"),C("#1c2d36"));
    for(let i=0;i<12;i++){
      const l=ex+4+i*(ew-8)/12,r=l+(ew-8)/12-1.9;
      for(let z=52;z<=106;z+=27){quad([r,ey+ed+.2,z],[l,ey+ed+.2,z],[l,ey+ed+.2,z+24],[r,ey+ed+.2,z+24],C(i%3===0?"#27495e":"#315969",.5));}
      box(l,ey+ed+.5,48,.8,.8,85,metal);
    }
    for(let j=0;j<6;j++)for(let z=52;z<=106;z+=27){
      const a=ey+4+j*(ed-8)/6,b=a+(ed-8)/6-2;
      quad([ex-.2,a,z],[ex-.2,a,z+24],[ex-.2,b,z+24],[ex-.2,b,z],darkGlass);
      quad([ex+ew+.2,b,z],[ex+ew+.2,b,z+24],[ex+ew+.2,a,z+24],[ex+ew+.2,a,z],glass);
    }
    box(ex-2,ey-2,136,ew+4,ed+4,4,C("#293a42"),metal);
    // Recessed lobby doors and polished approach steps.
    for(let i=0;i<8;i++){const x=ex+42+i*27;quad([x+25,ey+ed-16,5],[x,ey+ed-16,5],[x,ey+ed-16,43],[x+25,ey+ed-16,43],darkGlass);box(x,ey+ed-15,5,1,1,39,C("#9eb2bd"));}
    for(let j=0;j<4;j++)box(ex+22-j*4,ey+ed+j*4,0,ew-44+j*8,5,6-j*1.5,C("#69767b"),C("#34434b"));
    for(const x of [ex+32,ex+ew-32]){box(x-2,ey+ed-12,3,4,4,33,C("#82939a"));box(x-4,ey+ed-14,35,8,7,2,C("#dce3df",1));}
    // Slim P3 signage and warm recessed lobby lights.
    signFront(ex+13,ex+39,ey+ed+.3,22,14,"P3","","white");
    for(let j=0;j<6;j++)box(ex+38+j*45,ey+ed-23,44,22,4,1.3,C("#fff3d5",1));
    // Large code-drawn crest sits over white cladding, plus the BST wordmark at entrance.
    const sx=238,sy=facadeY(sx)+1;
    // Shield plane is set slightly forward of curved surface.
    signFront(sx-72,sx+72,sy+15,140,61,"","", "crest");
    signFront(434,618,ey+ed+.55,113,18,"BOSSCODER","SCHOOL OF TECHNOLOGY","blue");
    // A blue admissions banner with code-drawn identity.
    box(317,318,0,4,4,77,C("#808c92"));box(287,319,17,30,1.5,57,C("#2457bd"),C("#2457bd"));
    signFront(288,316,320.6,23,48,"BST","WELCOME","blue");
  }
  function cafeArt(){
    // Actual reference character: black kiosk face, pale cladding, pergola and orange seats.
    const x=80,y=433,w=210,d=91;
    shadow(x,y,w,d,65);box(x,y,0,w,d,56,C("#e8e0d4"),C("#e6ddcc"),C("#c7beb2"));
    for(let z=5;z<55;z+=5){box(x-0.1,y,z,.3,d,.35,C("#c2b8aa"));box(x+w+.1,y,z,.3,d,.35,C("#c2b8aa"));}
    box(x+5,y+d+.1,7,w-10,3,44,C("#1c2427"),C("#1b252b"));
    for(let j=0;j<4;j++){const a=x+14+j*47;quad([a+44,y+d+3.2,10],[a,y+d+3.2,10],[a,y+d+3.2,37],[a+44,y+d+3.2,37],darkGlass);}
    signFront(x+9,x+w-9,y+d+4,41,12,"CAMPUS CAFÉ","","cafe");
    box(x-5,y-4,56,w+10,d+8,3,C("#29323a"));
    // Slatted roof and planted café terrace.
    for(const xx of [x-7,x+w+7])for(const yy of [y+d+4,y+d+132])box(xx,yy,0,4,4,49,C("#594b42"),C("#594b42"));
    beam([x-8,y+d+5,49],[x+w+12,y+d+5,49],2.2,C("#68584b"));beam([x-8,y+d+133,49],[x+w+12,y+d+133,49],2.2,C("#68584b"));
    for(let j=0;j<19;j++){const xx=x-7+j*(w+18)/18;box(xx,y+d+5,49,2.4,132,2.1,C("#64584c"),C("#493d35"));rect3(xx,y+d+7,1,129,.52,C("#666867",-.3));}
    tileWalk(x-15,y+d+3,w+32,142,"#b4ac9c");
    for(const [xx,yy] of [[105,560],[260,558],[105,650],[260,652]]){
      cylinder(xx,yy,0,1.7,1.4,15,metal,8);cylinder(xx,yy,15,11,11,1.5,C("#bba482"),12);
      chair(xx-13,yy,0,true);chair(xx+14,yy,0,true);cylinder(xx-3,yy,16.5,2,2,4,C("#d2d7d6",1),8);
    }
    planter(51,540,12,107,5);for(let i=0;i<7;i++)bush(57,548+i*14,6,i);
  }
  function christmasTree(x,y){
    disc(x,y,.7,36,C("#9a9d91"));ring(x,y,.8,36,2,C("#d2d6ce"));cylinder(x,y,0,5,4,19,C("#795a3d"),9);
    for(let n=0;n<5;n++){const rad=34-n*5.5,z=12+n*15;cylinder(x,y,z,rad,1,35,C(n%2?"#2f6e4c":"#28613f"),18);
      for(let i=0;i<13;i++){const a=i*Math.PI*2/13+n*.43,r=rad*.78;ball(x+Math.cos(a)*r,y+Math.sin(a)*r,z+7,1.6,1.6,1.6,C(i%3===0?"#ffcd71":i%3===1?"#f4eee3":"#71baff",1),5,3);}
    }diamond(x,y,126,6,9,C("#ffdf95",1),C("#fff4c9",1));
    for(const [dx,dy,col] of [[-28,25,"#bd5d69"],[29,24,"#2d6bca"],[-23,-25,"#577e58"],[26,-25,"#dca858"]]){
      box(x+dx-7,y+dy-7,0,14,14,11,C(col));box(x+dx-1.3,y+dy-7,11,2.6,14,.3,C("#fff0bb"));box(x+dx-7,y+dy-1.3,11,14,2.6,.3,C("#fff0bb"));
    }
  }
  function campusArt(){
   rect3(-1800,-1800,4720,4180,-1,C("#778c79"));
   box(0,0,-6,1120,890,6,C("#7e9971"),C("#657d6c"));
   tileWalk(40,285,1040,101,"#a5aaa5");tileWalk(423,280,276,600,"#a7aaa4");tileWalk(30,551,1055,91,"#b2b4ac");
   tileWalk(60,380,86,480,"#b1b5a9");tileWalk(947,308,100,545,"#a5ada3");tileWalk(300,350,530,178,"#a9afa8");
   // Garden lawns and central paving with narrow lawn edging.
   for(const [x,y,w,d] of [[159,390,153,143],[710,395,218,141],[160,665,254,176],[710,657,224,172]]){
     rect3(x,y,w,d,.4,C("#769963"));box(x,y,0,w,3,2,concrete);box(x,y+d-3,0,w,3,2,concrete);box(x,y,0,3,d,2,concrete);box(x+w-3,y,0,3,d,2,concrete);
     for(let i=0;i<9;i++)bush(x+9+i*(w-18)/8,y+9,6,i);
   }
   for(let i=0;i<160;i++){const x=30+seed(i)*1060,y=340+seed(i+70)*530;if((x<300||x>720)&&y>390&&y<850&&!(x<302&&y>420&&y<660))rect3(x,y,2+seed(i+1)*3,2,.45,C(i%2?"#658e61":"#779e71"));}
   curvedBuilding();cafeArt();
   // Courtyard red sculptural landmark (reference), green landscaping and palms.
   box(326,405,0,45,38,5,concrete,C("#7b8981"));box(330,410,5,8,12,65,C("#b94436"),C("#9c342e"));box(357,410,5,8,12,65,C("#b94436"),C("#9c342e"));box(330,410,68,35,12,8,C("#c65242"),C("#a13732"));
   planter(314,354,85,15,5);planter(698,350,104,15,5);planter(300,655,103,16,6);planter(720,653,111,15,6);
   for(const [i,p] of [[162,318],[290,303],[765,301],[935,320],[1006,428],[835,421],[321,519],[340,687],[719,704],[887,753],[133,727],[51,353],[1013,800],[255,770]].entries())palm(p[0],p[1],1.0+seed(i)*.7,i+1);
   for(const [x,y] of [[200,405],[234,480],[903,450],[905,501],[188,690],[242,808],[749,782],[878,805]]){treeArt({x,y,size:1.05,seed:x+y});for(let i=0;i<5;i++)bush(x+Math.cos(i*1.25)*20,y+Math.sin(i*1.25)*20,8,i);}
   // Benches, slender railings and the gate.
   for(const [x,y] of [[297,381],[731,379],[287,698],[730,705],[130,800],[909,808]]){
     table(x,y,32,9,10,C("#af9475"));box(x,y+7,12,32,2,8,C("#9e8568"));
   }
   for(let i=0;i<22;i++){const x=53+i*17;box(x,292,0,1.3,1.3,19,C("#507a62"));if(i<21)beam([x,292,15],[x+17,292,15],.6,C("#4d785e"));}
   for(const [x,y] of [[420,554],[695,554],[420,735],[695,735],[42,430],[1058,450],[947,652]])lamp(x,y);
   // Welcome desk: procedural booth and stamped campus identity.
   table(565,570,66,12,22,C("#d9dfde"));box(565,570,3,66,2,19,C("#1c4ca3"));
   signFront(568,628,572.3,5,14,"BST","WELCOME","blue");
   box(619,573,24,10,6,2,C("#394c60"));laptop(617,574,24);
   // Football entrance and hub signs sit on actual poles.
   for(const p of [CORD.sports,CORD.hub]){
     box(p.x-28,p.y-14,0,2,2,28,metal);box(p.x+26,p.y-14,0,2,2,28,metal);
     box(p.x-27,p.y-14,19,55,2,14,C("#2958b5"));signFront(p.x-26,p.x+26,p.y-11.8,20,12,p.label,"","blue");
   }
   // Christmas festival courtyard, string lights and a physical prototype stage.
   christmasTree(419,402);
   for(const [x,y] of [[466,363],[600,360],[700,399],[345,553],[775,553]]){
     cylinder(x,y,0,2,2,61,C("#344352"),7);
     box(x-1,y-1,31,2,2,1,C("#d7e8f7",1));
     const z=58;box(x-4,y-4,z,8,8,3,C("#e9d8b9",1));
     for(let j=0;j<10;j++){const a=j*.75;ball(x+Math.cos(a)*2.5,y+Math.sin(a)*2.5,12+j*4,.9,.9,.9,C("#f6d18a",1),5,3);}
   }
   for(let i=0;i<25;i++){let x=456+i*6,y=365,z=58-Math.sin(i/24*Math.PI)*7;
     beam([x,y,z],[x+6,y,58-Math.sin((i+1)/24*Math.PI)*7],.16,metal);
     ball(x,y,z-1,.95,.95,1.2,C(i%3===0?"#ffe5a6":"#b6d9ff",1),5,3);
   }
   box(610,424,0,101,42,8,C("#8796a2"),C("#40556d"));box(613,424,8,95,3,39,C("#223b65"),C("#1b355f"));
   signFront(618,703,427.2,13,29,"BST","INNOVATION FESTIVAL","blue");
   for(const xx of [603,715])box(xx,436,0,3,3,50,C("#343b4e"));
   for(let i=0;i<17;i++){const x=603+i*7,y=437,z=48-Math.sin(i/16*Math.PI)*7;beam([x,y,z],[x+7,y,48-Math.sin((i+1)/16*Math.PI)*7],.18,metal);ball(x,y,z-.8,1.1,1.1,1.1,C(i%2?"#ffd28b":"#a0ceff",1),5,3);}
   // Nearby university / tech park buildings are intentionally abstract.
   for(let i=0;i<8;i++){const x=-220+i*204,hh=90+seed(i+100)*165;box(x,-220,-1,145,86,hh,C("#b1bdc0"),C("#9cabb4"));for(let z=18;z<hh-9;z+=20)box(x+6,-133,z,133,1.3,10,C("#64859b",.5));}
   for(let i=0;i<12;i++){treeArt({x:10+i*102,y:884,size:.95,seed:i+41});}
  }
  function roomShell(w,h,kind){
    // White walls, square ceiling panels and grey carpet from the classroom photos.
    rect3(-300,-300,w+600,h+600,-1,C("#78858d"));rect3(0,0,w,h,0,C(kind==="lab"?"#bac6cb":"#929ca2"));
    for(let y=0;y<h;y+=25)for(let x=0;x<w;x+=25){rect3(x,y,24.7,24.7,.05,C(kind==="lab"?(seed(x+y)>.5?"#bbc6cc":"#aebac2"):(seed(x+y)>.5?"#9fa9ad":"#89959d")));}
    if(kind==="classroom")for(let i=0;i<450;i++){const x=seed(i+41)*w,y=seed(i+76)*h;rect3(x,y,2+seed(i)*4,1,.1,C(i%2?"#78858b":"#a9b2b3"));}
    box(0,0,0,w,9,108,white,white);box(0,0,0,8,h,102,white,C("#d5dbdb"));box(w-8,0,0,8,h,102,white,C("#e1e5e5"));
    // Side windows and internal pillars.
    for(let y=48;y<h-45;y+=66){quad([8.2,y,38],[8.2,y+56,38],[8.2,y+56,83],[8.2,y,83],glass);box(8,y+26,38,.6,1.3,45,C("#f3f5f1"));quad([w-8.2,y+56,38],[w-8.2,y,38],[w-8.2,y,83],[w-8.2,y+56,83],glass);}
    for(let x=0;x<w;x+=48){box(x,8,104,1,Math.min(h,420),2,C("#c5cdce"));for(let y=12;y<h-32;y+=50){box(x,y,106,47,49,1,C("#e2e8e8"),C("#d1d8d9"));if((x/48+y/50)%3<1.2)box(x+8,y+9,105.6,31,33,.4,C("#f3ffff",1));}}
    // Open front edge keeps third-person camera free of a back wall.
    for(let y=0;y<h;y+=88){box(8,y,0,5,5,103,white);box(w-13,y,0,5,5,103,white);}
    box(0,9,0,w,3,5,C("#758b97"));box(8,9,0,2,h-9,5,C("#758b97"));box(w-10,9,0,2,h-9,5,C("#758b97"));
  }
  function seated(x,y,shirt,skin="#b58463"){
    const pants=C("#34445a"),s=C(shirt);
    beam([x-4,y,15],[x-5,y-7,8],2.6,pants);beam([x+4,y,15],[x+5,y-7,8],2.6,pants);
    box(x-7,y-5,15,14,10,14,s,s);cylinder(x,y,29,1.7,1.7,3,C(skin),7);ball(x,y,35,5.5,5.3,6.6,C(skin),9,5);ball(x,y+1,39,5.6,5.4,3.6,C("#20262d"),9,4);
    for(const dx of [-7,7])beam([x+dx,y,27],[x+dx*.8,y-9,22],2.1,C(skin));
  }
  function classroomArt(){
    roomShell(580,500,"classroom");
    // Actual school identity: clean white tables/orange chairs, lecturer podium,
    // blue presentation screen, branded classroom sign.
    box(89,9,40,118,2,43,C("#1f3659"));signFront(91,205,11.2,42,39,"LEARN BY BUILDING","BOSSCODER","poster");
    box(220,10,38,140,3,65,C("#1e364c"));signFront(225,355,13.2,44,54,"BST","BUILD. TEST. LEARN.","blue");
    box(252,45,0,49,24,31,white,concrete);signFront(255,298,69.2,8,19,"BST","","white");
    for(const x of [43,345])for(const y of [245,323,398]){
      table(x,y,187,26,19,white);box(x,y+25,10,187,1.5,11,C("#dbe0e1"));
      for(let i=0;i<5;i++){const xx=x+15+i*36;chair(xx,y+42,0,true);if(seed(xx+y)>.28){seated(xx,y+41,i%2?"#253d62":"#37485d");laptop(xx,y+9,21);}else laptop(xx,y+9,21);}
    }
    for(const [i,p] of STATIONS.entries()){
      const x=i===0?32:i===1?394:218,y=i<2?101:27,w=i<2?154:142;table(x,y,w,35,21,white);box(x,y+35,5,w,2,17,C("#b9c6d0"));
      laptop(p.x,y+13,23);box(p.x-25,y+6,23,11,14,5,C(i===0?"#6a9cc1":i===1?"#526b7d":"#8d9eaa"));
      for(let j=0;j<5;j++)box(p.x-24+j*2,y+7,28,1,10,.7,C("#d6c686"));
      box(p.x-24,y+35.2,8,48,.7,10,C("#244e99"));signFront(p.x-23,p.x+23,y+36,8,10,p.label,"","blue");
    }
    // Lecturer and spare lab materials.
    human(333,55,Math.PI/2,false,"#e1e5e7","#b88d70");for(let i=0;i<5;i++)box(25+i*6,22,8,5,10,25,C(["#476f9b","#b77858","#697c65"][i%3]));
  }
  function pitchArt(){
    // Sports ground is an inspired pitch rather than a claim of exact facilities.
    rect3(-300,-400,1200,1250,-.2,C("#768c6d"));
    rect3(18,12,564,466,.04,C("#a75b52"));rect3(44,30,512,429,.07,C("#345a77"));rect3(80,61,440,350,.1,C("#4d8c5d"));
    for(let i=0;i<10;i++)rect3(80,61+i*35,440,35,.12,C(i%2?"#4a8656":"#609d67"));
    const l=C("#e9f0dc");
    for(const [x,y,w,h] of [[80,61,440,1.4],[80,410,440,1.4],[80,61,1.4,350],[518.6,61,1.4,350],[80,235,440,1.4],[202,61,196,1.4],[202,61,1.3,87],[397,61,1.3,87],[202,148,196,1.3],[248,61,104,1.3],[248,61,1.3,36],[351,61,1.3,36],[248,97,104,1.3]])rect3(x,y,w,h,.2,l);
    ring(300,235,.21,41,1.5,l);disc(300,235,.22,1.5,l);disc(300,357,.22,2,l);
    for(let i=0;i<6;i++){const x=27+i*5;rect3(x,15,1,450,.13,C("#e6d6c9"));rect3(600-x,15,1,450,.13,C("#e6d6c9"));}
    // Geometry net; the moving goalkeeper has a genuine collision test at goal line.
    const a=225,b=375,y=81,z=47;
    for(const xx of [a,b])beam([xx,y,0],[xx,y,z],1.9,C("#f2f5ed"));
    beam([a,y,z],[b,y,z],1.9,C("#f4f4e9"));for(const xx of [a,b]){beam([xx,y,z],[xx,y-26,5],1.5,C("#e4ebe3"));beam([xx,y,1],[xx,y-26,1],1.5,C("#e4ebe3"));}
    for(let xx=a;xx<=b;xx+=7){beam([xx,y,z],[xx,y-26,2],.24,C("#d3dedb"));beam([xx,y-26,2],[xx,y-26,13],.21,C("#d3dedb"));}
    for(let i=0;i<=7;i++){let zz=2+i*6,yy=y-26+zz/z*26;beam([a,yy,zz],[b,yy,zz],.24,C("#d3dedb"));}
    // Bleachers and fencing, holiday bunting.
    for(let i=0;i<4;i++){box(80,8-i*11,0,440,11,7+i*6,C("#adb6bb"),C("#798795"));for(let j=0;j<20;j++)box(86+j*22,9-i*11,7+i*6,18,6,1.8,C(j%4===0?"#d9b55c":"#376ab8"));}
    for(let x=20;x<590;x+=18){box(x,1,0,1,1,34,C("#647c78"));if(x<572)for(const z of [8,17,26,34])beam([x,1,z],[x+18,1,z],.18,C("#879996"));}
    for(const [x,y] of [[28,30],[570,30],[28,432],[570,432]]){cylinder(x,y,0,1.6,1.2,74,metal,8);box(x-8,y-3,72,16,6,4,C("#ebf5e9",1));}
    signFront(185,415,6,29,15,"BOSSCODER","SPORTS CHALLENGE","blue");
    for(let i=0;i<8;i++)palm(10+i*80,-24,.9,i+44);
  }
  function labArt(){
    roomShell(600,500,"lab");
    box(182,9,43,236,2,54,C("#284b7d"));signFront(186,414,11.2,45,49,"INNOVATION HUB","BUILD · TEST · ITERATE","blue");
    for(const [i,o] of labBlocks.entries()){
      table(o.x,o.y,o.w,o.h,13,C(i%2?"#b7c7cf":"#d9dfe0"));
      // Blue/yellow safety rails on the test floor.
      for(let j=0;j<o.w/9;j++)box(o.x+j*9,o.y+o.h+.1,0,4,1,2,C(j%2?"#263e4c":"#e0b568"));
      for(let j=0;j<Math.min(4,Math.floor(o.w/17));j++){const x=o.x+10+j*21,y=o.y+o.h/2;box(x-5,y-5,15,12,10,7,C("#587083"));box(x-3,y-3,22,4,7,1,C("#c1d6c8"));}
    }
    // Physical stripes and test track; narrow gates can be navigated naturally.
    for(const [i,p] of LAB_GATES.entries()){
      ring(p.x,p.y,.7,26,2,C("#648fc5"));disc(p.x,p.y,.12,21,C("#96adc0"));
      if(i===3){box(p.x-24,p.y-20,0,48,5,2,C("#46678c"));for(let k=0;k<6;k++)rect3(p.x-21+k*7,p.y-19,3,3,2.1,C("#d3e2f3"));}else{
        for(const xx of [p.x-22,p.x+22])box(xx,p.y-3,0,3,6,20,C("#557a9b"));beam([p.x-22,p.y,22],[p.x+22,p.y,22],1.6,C("#8fa6be"));
      }
    }
    // Storage, workbenches and a small robot testing area.
    for(let j=0;j<4;j++){box(20+j*30,14,0,26,13,25,C("#697e8e"));box(22+j*30,27.1,3,22,1,9,C("#a8bccb"));}
    for(let j=0;j<4;j++){box(465+j*22,14,0,19,13,27,C("#62798a"));box(466+j*22,27.1,5,16,1,15,C("#89a2b2"));}
    human(490,381,Math.PI/2,false,"#304967","#ba8c6d");human(118,442,-Math.PI/2,false,"#2a4262","#a87554");
  }
  function robot(x,y,angle,col="#2f5fc1"){
    const top=C(col),dark=C("#202b39"),P=(a,b,z)=>[x+a*Math.cos(angle)-b*Math.sin(angle),y+a*Math.sin(angle)+b*Math.cos(angle),z];
    disc(x,y,.65,14,C("#35444a",-.45));rotatedBox(x,y,angle,-11,-9,3,22,18,8,top,dark,top);
    for(const dy of [-10,10])for(const dx of [-7,7]){const a=P(dx,dy,4);ball(a[0],a[1],a[2],4.8,4.8,4.8,dark,8,4);}
    rotatedBox(x,y,angle,-6,-6,11,12,12,5,C("#a4bfda"),top);rotatedBox(x,y,angle,10,-6,8,2,12,4,C("#d8ecfa",1),C("#739bc5"));
    for(const dy of [-3.7,3.7]){const a=P(12,dy,11);ball(a[0],a[1],a[2],1.2,1.2,1.2,C("#92e8c2",1),6,3);}
    const a=P(-2,0,16);beam(a,P(-2,0,24),.6,C("#93a6c4"));const q=P(-2,0,24);ball(q[0],q[1],q[2],1.2,1.2,1.2,C("#f7cb84",1),5,3);
  }
  function markerMesh(p,index=0,complete=false){
    const color=C(complete?"#83dfad":mission===5?"#ffdb93":"#72bcff",1);
    ring(p.x,p.y,.9,p.r?Math.min(25,p.r*.65):23,2.2,color,30);
    ring(p.x,p.y,.94,15+2*Math.sin(clock*3.5),.85,color,24);
    if(!complete){diamond(p.x,p.y,5+Math.sin(clock*3.3)*2,3,4,color,color,clock);}
  }
  function football(x,y,z){
    ball(x,y,z,3.4,3.4,3.4,C("#f0f3eb"),10,6);for(let i=0;i<5;i++){const a=clock*7+i*Math.PI*2/5;ball(x+Math.cos(a)*2.8,y+Math.sin(a)*2.8,z+.7,.9,.9,.9,C("#25303c"),5,3);}
  }
  function dynamicArt(){
    stream=[];
    if(scene==="campus"){
      // Staff and students, animated walk loops in the courtyard.
      human(598,559,Math.PI/2,false,"#e2e8ef","#b68c70");
      const pedestrians=[[330,625,32],[706,577,26],[702,746,40],[385,331,28],[735,312,21],[847,696,25],[518,790,32]];
      pedestrians.forEach(([x,y,rad],i)=>{const a=clock*.11+i*1.7;human(x+Math.sin(a)*rad,y+Math.cos(a)*rad*.35,Math.atan2(-Math.sin(a)*.35,Math.cos(a)),true,i%3?"#253b60":"#e0e3dc",["#bd8d6b","#a87960","#d2a788"][i%3]);});
      NPCS.forEach(n=>{if(mission<4&&!recruits.includes(n.role))human(n.x,n.y,Math.PI/2,false,n.shirt,n.skin);});
      if(mode==="play"&&mission===3&&step===1)NPCS.filter(n=>!recruits.includes(n.role)).forEach(n=>markerMesh(n));
      if(mission>=4&&mode==="play"){
        for(let i=0;i<2;i++){const x=player.x- Math.cos(player.face)*27+Math.sin(player.face)*(i?14:-14),y=player.y-Math.sin(player.face)*27-Math.cos(player.face)*(i?14:-14);if(!blocked(x,y,5))human(x,y,player.face,player.walking,i?"#2f577f":"#38446a",i?"#ae7b58":"#c29a7a");}
      }
      if(mission===5){robot(659,457,-Math.PI/2);for(let i=0;i<12;i++){let x=580+(i%6)*29,y=493+Math.floor(i/6)*23;human(x,y,-Math.PI/2,false,i%3?"#233a5c":"#8ca1b8",i%2?"#c09672":"#a67958");}
       if(mode==="festival"){for(let i=0;i<100;i++){const t=(clock*.22+seed(i))%1,xx=660+(seed(i+25)-.5)*220,yy=470+(seed(i+60)-.5)*130,z=110*(1-t);diamond(xx,yy,z,1.1,2,C(["#ffdb80","#e9f3ff","#78b8ff","#91e1ac"][i%4],1),C("#e8f5ff",1),clock*2+i);}}
      }
    }
    if(scene==="classroom"){for(let i=0;i<step;i++)markerMesh(STATIONS[i],i,true);}
    if(scene==="lab"){for(let i=0;i<Math.min(robotGate,4);i++)markerMesh(LAB_GATES[i],i,true);}
    if(scene==="sports"){
      human(keeperX(),85,Math.PI/2,true,"#b87633","#bc926f");
      human(300,380,-Math.PI/2,false,"#243f69","#ba8d6b",true);
      const dest={x:300+aim,y:81,r:13};ring(dest.x,dest.y,.5,11,1.7,C("#ffdf95",1),20);
      beam([dest.x,dest.y,2],[dest.x,dest.y,38],.35,C("#ffdc9a",1));
      if(!shot){for(let j=1;j<8;j++){let t=j/9;disc(lerp(300,dest.x,t),lerp(357,81,t),.35,1.65,C("#e0ecf3",1),9);}football(300,357,3.5);}else football(shot.ballX,shot.ballY,shot.z);
    }else if(mode==="play"||mode==="festival"){
      if(scene==="lab")robot(player.x,player.y,player.face);else human(player.x,player.y,player.face,player.walking,"#243552","#b78663",true);
      const t=currentTarget();if(t)markerMesh(t);
      if(navRoute.length>1&&mode==="play"){
       let remaining=100,offset=12;
       for(let i=1;i<navRoute.length&&remaining>0;i++){
        const a=navRoute[i-1],b=navRoute[i],d=dist(a,b);if(d<1)continue;
        const ux=(b.x-a.x)/d,uy=(b.y-a.y)/d;
        while(offset<d&&remaining>0){
         const x=a.x+ux*offset,y=a.y+uy*offset;
         const pulse=(Math.sin(clock*4-offset*.07)+1)*.5;
         const c=C(pulse>.42?"#8bcaff":"#4f8fe5",1);
         triangle([x-ux*4-uy*4,y-uy*4+ux*4,1.02],[x+ux*5,y+uy*5,1.02],[x-ux*4+uy*4,y-uy*4-ux*4,1.02],c);
         offset+=13;remaining-=13;
        }offset-=d;
       }
      }
    }
    return new Float32Array(stream);
  }
  function meshFor(which){
    if(meshes.has(which))return meshes.get(which);
    stream=[];signs=[];({campus:campusArt,classroom:classroomArt,sports:pitchArt,lab:labArt})[which]();
    const data=new Float32Array(stream),buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const mesh={buffer,count:data.length/10,signs:signs.slice()};meshes.set(which,mesh);stream=[];signs=[];return mesh;
  }
  function attributes(buffer){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(nor);gl.vertexAttribPointer(nor,3,gl.FLOAT,false,40,12);gl.enableVertexAttribArray(mat);gl.vertexAttribPointer(mat,4,gl.FLOAT,false,40,24);
  }
  function tickCamera(){
    const dt=clamp(clock-last,0,.05);last=clock;let eye,target;
    if(mode==="menu"){
      // Low, architectural view of the curved façade and entrance. Composition
      // keeps the building visible beside the title, rather than a tiny map.
      if(mobile()){eye=[635,650,143];target=[565,166,119];}
      else{eye=[600,734,142];target=[690,177,107];}
    }else if(mode==="festival"){
      eye=[700,710,133];target=[565,411,70];
    }else if(scene==="sports"){eye=[300,469,87];target=[300,188,19];}
    else{
      const f=[Math.sin(yaw),-Math.cos(yaw)],inside=scene!=="campus";
      const distance=scene==="lab"?99:inside?94:135,alt=scene==="lab"?91:inside?73:84;
      eye=[player.x-f[0]*distance,player.y-f[1]*distance,alt];
      target=[player.x+f[0]*(inside?42:64),player.y+f[1]*(inside?42:64),scene==="lab"?12:33];
      // Keep interior camera within the room boundaries to avoid wall clipping.
      if(inside){eye[0]=clamp(eye[0],13,SCENES[scene].w-13);eye[1]=Math.max(14,eye[1]);}
      if(dist({x:eye[0],y:eye[1]},player)<24){eye[0]=player.x-f[0]*35;eye[1]=player.y-f[1]*35;}
    }
    if(!ready){camera=eye;look=target;ready=true;}
    const smooth=reduced?1:1-Math.exp(-Math.max(dt,.014)*8.5);
    camera=camera.map((x,i)=>lerp(x,eye[i],smooth));look=look.map((x,i)=>lerp(x,target[i],smooth));
    const fov=(mobile()?72:60)*Math.PI/180;
    vp=mul(perspective(fov,view.w/view.h,2.5,3500),lookAt(camera,look));
  }
  function project(x,y,z=0){
    if(!vp)return null;const X=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],Y=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],W=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];if(W<=.1)return null;
    return [(X/W*.5+.5)*view.w,(-Y/W*.5+.5)*view.h,W];
  }
  function draw(){
    if(gl.isContextLost&&gl.isContextLost())return false;
    const dpr=Math.min(view.dpr,mobile()?1.10:1.35),ww=Math.round(view.w*dpr),hh=Math.round(view.h*dpr);
    if(surface.width!==ww||surface.height!==hh){surface.width=ww;surface.height=hh;}
    tickCamera();const mesh=meshFor(scene);
    gl.viewport(0,0,ww,hh);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,camera);gl.uniform1f(nightLoc,night);gl.uniform1f(indoorLoc,scene==="classroom"||scene==="lab"?1:0);
    attributes(mesh.buffer);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    const data=dynamicArt();attributes(dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);if(data.length)gl.drawArrays(gl.TRIANGLES,0,data.length/10);
    gl.useProgram(signProgram);gl.uniformMatrix4fv(svp,false,vp);gl.uniform1i(stex,0);gl.activeTexture(gl.TEXTURE0);
    // Switch attribute layout for the text texture quads.
    gl.disableVertexAttribArray(nor);gl.disableVertexAttribArray(mat);
    for(const s of mesh.signs){gl.bindBuffer(gl.ARRAY_BUFFER,s.buf);gl.enableVertexAttribArray(sp);gl.vertexAttribPointer(sp,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(su);gl.vertexAttribPointer(su,2,gl.FLOAT,false,20,12);gl.bindTexture(gl.TEXTURE_2D,s.tex);gl.drawArrays(gl.TRIANGLES,0,6);}
    return true;
  }
  return{draw,project,resetCamera(){ready=false;},meshFor};
}

/* ===== Screen-space guidance and Canvas fallback ===== */
function roundRect(g,x,y,w,h,r,fill,stroke){g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.stroke();}}
function txt(g,t,x,y,size,color,weight="700",align="center"){g.font=weight+" "+size+"px Arial";g.textAlign=align;g.textBaseline="middle";g.fillStyle=color;g.fillText(t,x,y);}
function strokeLine(g,a,b,col,w=1){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=col;g.lineWidth=w;g.lineCap="round";g.stroke();}
function ellipse(g,x,y,rx,ry,col,stroke=null){g.beginPath();g.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);g.fillStyle=col;g.fill();if(stroke){g.strokeStyle=stroke;g.stroke();}}
function poly2(g,pts,col){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=col;g.fill();}
let fallbackProject=null;
function drawFallback(){
  // The same simulation is playable on browsers without WebGL. The world is
  // shown with an orthographic campus plan rather than a fake 3D screenshot.
  const g=ctx,w=view.w,h=view.h,s=SCENES[scene],scale=Math.min(w/s.w,h/s.h)*.83,cx=w/2,cy=h/2,ox=cx+s.w*scale/2,oy=cy-s.h*scale/2;
  const P=(x,y,z=0)=>[ox-x*scale,oy+y*scale-z*scale*.24,500];fallbackProject=P;
  g.fillStyle=night>.5?"#243c54":"#7d9a83";g.fillRect(0,0,w,h);
  const rect=(x,y,ww,hh,color)=>{const p=P(x+ww,y);g.fillStyle=color;g.fillRect(p[0],p[1],ww*scale,hh*scale);};
  rect(0,0,s.w,s.h,scene==="campus"?"#95ad80":scene==="sports"?"#4e945e":"#a2abb5");
  if(scene==="campus"){
    for(const r of [[40,285,1040,101],[423,280,276,600],[30,551,1055,91],[300,350,530,178]])rect(...r,"#bec4bd");
    for(const o of campusBlocks)rect(o.x,o.y,o.w,o.h,"#e4e9e7");for(const [x,y] of [[200,405],[234,480],[903,450],[905,501],[188,690],[242,808],[749,782],[878,805]]){const p=P(x,y);ellipse(g,p[0],p[1],12*scale,12*scale,"#52764d");}
    const b=P(550,169);txt(g,"BOSSCODER · P3",b[0],b[1],15,"#244b8d");const c=P(419,402);ellipse(g,c[0],c[1],24*scale,24*scale,"#1e7953","#f7d691");
  }else if(scene==="sports"){
    rect(80,61,440,350,"#5b9e65");g.strokeStyle="#eaf5dd";g.strokeRect(...P(520,61).slice(0,2),440*scale,350*scale);
    strokeLine(g,P(225,81).slice(0,2),P(375,81).slice(0,2),"#fff",4);let p=P(keeperX(),85);ellipse(g,p[0],p[1],8,8,"#cd823d");let b=shot?P(shot.ballX,shot.ballY):P(300,357);ellipse(g,b[0],b[1],4,4,"#fff");const a=P(300+aim,81);ellipse(g,a[0],a[1],4,4,"#ffd685");
  }else{obstacles().forEach(o=>rect(o.x,o.y,o.w,o.h,scene==="classroom"?"#e8ebed":"#e2b77a"));}
  if(navRoute.length>1){g.save();g.beginPath();navRoute.forEach((a,i)=>{const q=P(a.x,a.y);if(!i)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1]);});g.lineWidth=2;g.strokeStyle="#92caff";g.setLineDash([4,4]);g.stroke();g.restore();}
  if(mode!=="menu"){const p=P(player.x,player.y);ellipse(g,p[0],p[1],9,9,"#245ed4","#e8f5ff");txt(g,scene==="lab"?"BOT":"YOU",p[0],p[1]+16,9,"#fff");}
}
function screenMarker(p,label,color="#a9d4ff",detail=""){
 const proj=renderer?.project||fallbackProject,q=proj?.(p.x,p.y,scene==="lab"?31:48);if(!q||q[0]<15||q[0]>view.w-15||q[1]<12||q[1]>view.h-15)return false;
 const g=ctx,w=Math.min(210,Math.max(88,label.length*6.1+20)),h=detail?34:22,x=clamp(q[0]-w/2,7,view.w-w-7),y=clamp(q[1]-h,8,view.h-h-10);
 roundRect(g,x,y,w,h,4,"#10223ae9",color);txt(g,label,x+w/2,y+(detail?10:11),10,color,"800");if(detail)txt(g,detail,x+w/2,y+24,9,"#e6eefb","600");
 strokeLine(g,[clamp(q[0],x+6,x+w-6),y+h],[q[0],Math.max(y+h+5,q[1]+6)],color,1);return true;
}
function directionIndicator(t){
 const dx=t.x-player.x,dy=t.y-player.y,screenX=-(dx*Math.cos(yaw)+dy*Math.sin(yaw)),screenY=-(dx*Math.sin(yaw)-dy*Math.cos(yaw)); // up = forward
 const theta=Math.atan2(screenY,screenX);
 const cx=view.w*.5,cy=view.h*.51,r=Math.min(view.w*.34,view.h*.27);
 const x=clamp(cx+Math.cos(theta)*r,35,view.w-35),y=clamp(cy+Math.sin(theta)*r,Math.min(175,view.h*.37),view.h-145);
 ellipse(ctx,x,y,16,16,"#10243ce8","#b8d8ff");poly2(ctx,[[x+Math.cos(theta)*10,y+Math.sin(theta)*10],[x+Math.cos(theta+2.35)*8,y+Math.sin(theta+2.35)*8],[x+Math.cos(theta-2.35)*8,y+Math.sin(theta-2.35)*8]],"#f6d38d");txt(ctx,Math.max(1,Math.round(dist(player,t)/12))+"m",x,y+25,10,"#f4eddb","800");
}
function drawMap(){
 if(mode!=="play"||scene==="sports")return;
 const g=mapCtx,w=map.width,h=map.height,s=SCENES[scene],sx=(w-14)/s.w,sy=(h-14)/s.h;
 g.fillStyle="#182c43";g.fillRect(0,0,w,h);
 const P=(x,y)=>[w-7-x*sx,7+y*sy];
 const rect=(x,y,ww,hh,col)=>{let p=P(x+ww,y);g.fillStyle=col;g.fillRect(p[0],p[1],ww*sx,hh*sy);};
 if(scene==="campus"){for(const r of [[40,285,1040,101],[423,280,276,600],[30,551,1055,91],[300,350,530,178]])rect(...r,"#42576a");campusBlocks.forEach(o=>rect(o.x,o.y,o.w,o.h,"#7087a0"));for(const point of [CORD.classroom,CORD.sports,CORD.cafe,CORD.hub]){const q=P(point.x,point.y);ellipse(g,q[0],q[1],2.5,2.5,"#a2bddd");}}
 else obstacles().forEach(o=>rect(o.x,o.y,o.w,o.h,"#77899b"));
 if(navRoute.length>1){g.save();g.beginPath();navRoute.forEach((a,i)=>{const q=P(a.x,a.y);if(i===0)g.moveTo(...q);else g.lineTo(...q);});g.strokeStyle="#77c9f7";g.lineWidth=1.5;g.setLineDash([3,2]);g.stroke();g.restore();}
 const t=currentTarget();if(t){const q=P(t.x,t.y);ellipse(g,q[0],q[1],4.1,4.1,"#f9ca7c","#fff2cc");$("mapDistance").textContent=Math.max(1,Math.round((routeLength()||dist(player,t))/12))+"m";}else $("mapDistance").textContent="";
 const p=P(player.x,player.y);ellipse(g,p[0],p[1],3.5,3.5,"#85c6ff","#fff");strokeLine(g,p,[p[0]-Math.cos(player.face)*8,p[1]+Math.sin(player.face)*8],"#d6edff",1.5);
}
function overlayDraw(){
 ctx.setTransform(view.dpr,0,0,view.dpr,0,0);ctx.clearRect(0,0,view.w,view.h);
 if(!renderer)drawFallback();
 if(mode!=="play")return;
 const t=currentTarget();
 if(scene==="sports"){
  const q=(renderer?.project||fallbackProject)?.(300+aim,81,44);if(q&&q[0]>0&&q[0]<view.w&&q[1]>0&&q[1]<view.h){ellipse(ctx,q[0],q[1],9,9,"#102237d6","#ffda91");strokeLine(ctx,[q[0]-4,q[1]],[q[0]+4,q[1]],"#ffda91",1.4);strokeLine(ctx,[q[0],q[1]-4],[q[0],q[1]+4],"#ffda91",1.4);}
 }else if(t){
  let label=t.label,detail=scene==="lab"?"DRIVE THROUGH":Math.max(1,Math.round(dist(player,t)/12))+" m";
  if(!screenMarker(t,label,mission===5?"#ffe0a4":"#a9d4ff",detail))directionIndicator(t);
  if(scene==="campus"&&mission===3&&step===1){for(const n of NPCS)if(n!==t&&!recruits.includes(n.role))screenMarker(n,n.label,"#9fe4bc");}
 }
 const prompt=interactable();$("prompt").hidden=!prompt;
 if(prompt){$("promptText").textContent=prompt.action||"Interact";$("promptPlace").textContent=prompt.label;}
 drawMap();
}
function drawPortfolio(){
 const c=$("portfolio").getContext("2d"),w=920,h=1120;const g=c.createLinearGradient(0,0,w,350);g.addColorStop(0,"#15306c");g.addColorStop(1,"#225be0");
 c.fillStyle="#f8f4e9";c.fillRect(0,0,w,h);c.strokeStyle="#bbb7a8";c.strokeRect(19,19,w-38,h-38);c.fillStyle=g;c.fillRect(20,20,w-40,326);
 for(let i=0;i<8;i++){c.beginPath();c.arc(840,20,60+i*45,0,Math.PI*2);c.strokeStyle="#b9d3ff22";c.stroke();}
 poly2(c,[[54,54],[76,44],[98,54],[98,77],[76,98],[54,77]],"#f0f5ff");
 poly2(c,[[61,66],[76,51],[91,66],[81,67],[76,61],[70,67],[76,78],[87,70],[83,85],[76,79],[68,85]],"#225aca");
 txt(c,"BOSSCODER",113,60,24,"#ffffff","800","left");txt(c,"SCHOOL OF TECHNOLOGY",113,85,11,"#d7e6ff","700","left");txt(c,"CHRISTMAS 2026",855,64,13,"#d1e5ff","800","right");
 txt(c,"FUTURE",53,160,92,"#ffffff","900","left");txt(c,"BUILDER.",50,245,91,"#cfe7ff","900","left");txt(c,"A DAY IN YOUR FUTURE · CAMPUS PASSPORT",57,311,16,"#e2ecfe","800","left");
 txt(c,"PASSPORT HOLDER",56,383,15,"#52709a","800","left");
 let size=48;c.font="800 "+size+"px Arial";while(c.measureText(profile.name).width>796&&size>24){size--;c.font="800 "+size+"px Arial";}
 txt(c,profile.name,53,433,size,"#152a50","800","left");txt(c,"5 experiences completed  ·  "+Math.floor(profile.seconds/60)+"m "+Math.floor(profile.seconds%60)+"s",56,483,19,"#64758b","600","left");
 strokeLine(c,[56,515],[864,515],"#bfb9ab",1.5);txt(c,"YOUR EARNED PASSPORT STAMPS",57,544,15,"#2454ae","800","left");
 STAMPS.forEach((s,i)=>{const x=132+i*164,y=628;c.save();c.translate(x,y);c.rotate((i%2?6:-6)*Math.PI/180);ellipse(c,0,0,54,54,"#e7efe3","#5e9678");c.beginPath();c.arc(0,0,48,0,Math.PI*2);c.strokeStyle="#3b7a5e";c.lineWidth=2;c.stroke();txt(c,s.symbol,0,-5,40,"#327758","800");txt(c,"EARNED",0,30,11,"#387758","900");c.restore();txt(c,s.skill,x,700,15,"#294567","800");});
 strokeLine(c,[56,731],[864,731],"#bfb9ab",1.5);
 txt(c,"YOUR FIRST ROBOT",56,766,15,"#2352a4","800","left");
 // A code-drawn product badge with the robot visual that was used in-game.
 roundRect(c,58,791,227,167,13,"#173351");ellipse(c,171,908,68,13,"#0d203b");
 for(const x of [124,218])for(const y of [872,911])ellipse(c,x,y,19,19,"#29313d","#8194ac");
 roundRect(c,111,850,119,62,10,"#3473cd","#a9c7f3");roundRect(c,139,829,64,36,6,"#d5e6fa","#7c9cc3");roundRect(c,120,867,101,16,4,"#183a6d");ellipse(c,149,875,5,5,"#a6e8cc");ellipse(c,192,875,5,5,"#a6e8cc");strokeLine(c,[171,829],[171,807],"#a1bddc",3);ellipse(c,171,805,5,5,"#ffda93");txt(c,"BST · ROBOT 01",171,937,12,"#bfd5f6");
 txt(c,"Ready for Demo Day.",314,814,26,"#1c365d","800","left");["✓   Calibrated three components","✓   Found hardware & software teammates","✓   Completed the robot test course"].forEach((t,i)=>txt(c,t,314,859+i*33,17,"#2e765a","700","left"));
 c.fillStyle="#16346e";c.fillRect(20,990,w-40,110);txt(c,"Imagine what four years at BST could look like.",53,1027,26,"#fff","700","left");txt(c,"STUDENT-MADE GAME REWARD · NOT AN ADMISSION OFFER",56,1073,11,"#cad9ee","700","left");
}
function showResult(){
 if(!profile||profile.completed!==5)return;profile.finished=true;save();mode="result";$("game").hidden=true;$("result").hidden=false;$("pauseBtn").disabled=true;$("photoBtn").disabled=true;$("resultStatus").textContent="";$("resultName").textContent=profile.name==="Future Builder"?"You are a Future Builder.":profile.name+", you are a Future Builder.";drawPortfolio();window.scrollTo(0,0);
}
function downloadPortfolio(){
 if(mode!=="result"||!profile?.finished)return;drawPortfolio();const a=document.createElement("a");a.download="BST-Future-Portfolio-"+profile.name.replace(/[^a-z0-9]+/gi,"-")+".png";
 a.href=$("portfolio").toDataURL("image/png");document.body.append(a);a.click();a.remove();
}
function campusPhoto(){
 if(mode==="result"||transitioning)return;
 const out=document.createElement("canvas"),g=out.getContext("2d");
 const w=1440,h=Math.round(w*view.h/view.w),footer=126;out.width=w;out.height=h+footer;
 const gradient=g.createLinearGradient(0,0,0,h);gradient.addColorStop(0,night>.5?"#152844":"#95bbd6");gradient.addColorStop(1,night>.5?"#68788a":"#d0e2e5");
 g.fillStyle=gradient;g.fillRect(0,0,w,h);
 // Draw immediately after rendering, before the WebGL back buffer is cleared.
 if(renderer){renderer.draw();g.drawImage($("glCanvas"),0,0,w,h);}else{overlayDraw();g.drawImage(canvas,0,0,w,h);}
 // A campaign-photo cover rather than a raw game screenshot.
 const shade=g.createLinearGradient(0,0,0,Math.min(360,h*.38));shade.addColorStop(0,"#101e35e8");shade.addColorStop(1,"#101e3500");
 g.fillStyle=shade;g.fillRect(0,0,w,Math.min(360,h*.38));
 txt(g,"#LIFEATBST  ·  CHRISTMAS EDITION",50,51,22,"#cae0ff","800","left");
 txt(g,"A day in your future.",47,117,76,"#ffffff","900","left");
 txt(g,"Play today. Live it tomorrow.",51,182,33,"#e0ebff","600","left");
 g.fillStyle="#101e35";g.fillRect(0,h,w,footer);g.fillStyle="#4579e8";g.fillRect(0,h,w,4);
 // Campaign photography watermark, intentionally not an official admission document.
 poly2(g,[[45,h+28],[70,h+17],[95,h+28],[95,h+53],[70,h+75],[45,h+53]],"#3977e2");
 poly2(g,[[50,h+30],[70,h+22],[90,h+30],[90,h+51],[70,h+69],[50,h+51]],"#e6efff");
 poly2(g,[[53,h+40],[70,h+25],[87,h+40],[78,h+40],[70,h+33],[62,h+40],[70,h+49],[86,h+41],[79,h+59],[70,h+53],[61,h+59]],"#2454ae");
 txt(g,"BOSSCODER",109,h+35,30,"#ffffff","900","left");txt(g,"SCHOOL OF TECHNOLOGY",109,h+65,15,"#c4dafc","700","left");
 txt(g,"A DAY IN YOUR FUTURE",w-45,h+39,27,"#ffffff","850","right");
 txt(g,SCENES[scene].name+"  ·  #LIFEATBST",w-45,h+71,16,"#afd0ff","700","right");
 txt(g,"STUDENT-MADE CAMPUS EXPERIENCE",45,h+104,12,"#a0b6d3","600","left");
 txt(g,"CHRISTMAS EDITION",w-45,h+103,12,"#c8daef","800","right");
 photoData=out.toDataURL("image/png");photoFileName="BST-Campus-"+scene+".png";
 $("photoPreview").src=photoData;held.clear();resetStick();actionHeld=false;power=0;showDialog("photoDialog");
}
async function sharePortfolio(){
 if(mode!=="result"||!profile?.finished)return;
 drawPortfolio();const fileName="BST-Future-Portfolio.png";
 try{
  const base64=$("portfolio").toDataURL("image/png").split(",")[1],binary=atob(base64),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const file=new File([bytes],fileName,{type:"image/png"}),data={files:[file],title:"A Day in Your Future",text:"I completed all five BST campus experiences! #LifeAtBST"};
  if(navigator.canShare?.(data)&&navigator.share){await navigator.share(data);$("resultStatus").textContent="Sharing completed.";return;}
 }catch(e){if(e?.name==="AbortError")return;}
 downloadPortfolio();$("resultStatus").textContent="Passport image download requested — ready to post.";
}
/* ===== Inputs and game loop ===== */
const keyMap={w:"up",a:"left",s:"down",d:"right",arrowup:"up",arrowleft:"left",arrowdown:"down",arrowright:"right",q:"lookLeft",r:"lookRight"};
document.addEventListener("keydown",e=>{
 if(e.target.matches("input,textarea")||paused()||mode!=="play")return;
 const k=e.key.toLowerCase();if(keyMap[k]){held.add(keyMap[k]);e.preventDefault();}
 if((k==="e"||k===" ")&&!e.repeat){e.preventDefault();beginAction();}
 if(k==="escape"){showDialog("pauseDialog");held.clear();resetStick();actionHeld=false;power=0;}
});
document.addEventListener("keyup",e=>{const k=e.key.toLowerCase();if(keyMap[k])held.delete(keyMap[k]);if(k==="e"||k===" ")endAction();});
window.addEventListener("blur",()=>{held.clear();resetStick();actionHeld=false;power=0;});
function stickMove(e){
 const r=$("stick").getBoundingClientRect(),lim=r.width*.32;let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,m=length(x,y);if(m>lim){x*=lim/m;y*=lim/m;}
 stick={x:x/lim,y:y/lim};$("knob").style.transform="translate(calc(-50% + "+x+"px),calc(-50% + "+y+"px))";
}
$("stick").addEventListener("pointerdown",e=>{if(mode!=="play")return;e.preventDefault();stickId=e.pointerId;$("stick").setPointerCapture(e.pointerId);stickMove(e);});
$("stick").addEventListener("pointermove",e=>{if(e.pointerId===stickId)stickMove(e);});
for(const e of ["pointerup","pointercancel","lostpointercapture"])$("stick").addEventListener(e,resetStick);
$("action").addEventListener("pointerdown",e=>{e.preventDefault();$("action").setPointerCapture(e.pointerId);beginAction();});
$("action").addEventListener("pointerup",e=>{e.preventDefault();endAction();});
$("action").addEventListener("pointercancel",()=>{actionHeld=false;power=0;});
$("action").addEventListener("click",e=>{if(e.detail===0){beginAction();endAction();}});
for(const [id,k] of [["turnLeft","lookLeft"],["turnRight","lookRight"]]){
 const b=$(id);b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(k);});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,()=>held.delete(k));
}
$("world").addEventListener("pointerdown",e=>{
 if(mode!=="play"||scene==="sports"||e.target.closest("button,input,.stick,.prompt"))return;drag={id:e.pointerId,x:e.clientX};$("world").setPointerCapture(e.pointerId);
});
$("world").addEventListener("pointermove",e=>{if(drag?.id===e.pointerId){yaw-=(e.clientX-drag.x)*.006;drag.x=e.clientX;}});
for(const ev of ["pointerup","pointercancel","lostpointercapture"])$("world").addEventListener(ev,()=>drag=null);
const kick=$("kickButton");
kick.addEventListener("pointerdown",e=>{e.preventDefault();kick.setPointerCapture(e.pointerId);shotBegin();});
kick.addEventListener("pointerup",e=>{e.preventDefault();shotRelease();});
kick.addEventListener("pointercancel",()=>{actionHeld=false;power=0;});
$("prompt").addEventListener("click",interact);
$("startForm").addEventListener("submit",e=>{e.preventDefault();if(readSaved())showDialog("resetDialog");else startDay();});
$("resumeBtn").addEventListener("click",()=>startDay(true));
$("confirmReset").addEventListener("click",()=>{closeDialog("resetDialog");resetProfile();startDay();});
$("cancelReset").addEventListener("click",()=>closeDialog("resetDialog"));
$("helpBtn").addEventListener("click",()=>{held.clear();resetStick();actionHeld=false;power=0;showDialog("helpDialog");});
$("closeHelp").addEventListener("click",()=>closeDialog("helpDialog"));
$("pauseBtn").addEventListener("click",()=>{held.clear();resetStick();actionHeld=false;power=0;showDialog("pauseDialog");});
$("resumeGame").addEventListener("click",()=>closeDialog("pauseDialog"));
$("homeBtn").addEventListener("click",()=>{closeDialog("pauseDialog");home();});
$("claim").addEventListener("click",showResult);
$("downloadPortfolio").addEventListener("click",downloadPortfolio);$("shareBtn").addEventListener("click",sharePortfolio);$("photoBtn").addEventListener("click",campusPhoto);$("closePhoto").addEventListener("click",()=>closeDialog("photoDialog"));$("savePhoto").addEventListener("click",()=>{if(!photoData)return;const a=document.createElement("a");a.download=photoFileName;a.href=photoData;document.body.append(a);a.click();a.remove();});
$("exploreBtn").addEventListener("click",()=>showDialog("exploreDialog"));
$("closeExplore").addEventListener("click",()=>closeDialog("exploreDialog"));
$("again").addEventListener("click",home);
window.addEventListener("resize",resize);window.addEventListener("pagehide",save);
function update(dt){
 if(mode==="play"&&!paused()&&!transitioning&&!document.hidden){
  profile.seconds+=dt;saveTimer+=dt;if(saveTimer>=12){saveTimer=0;save();}
  if(scene==="sports")sportTick(dt);else{movePlayer(dt);if(scene==="lab")labTick();}
  if(mission===5)night=lerp(night,1,dt*.75);
 }
 if(mode==="festival")night=lerp(night,1,dt*.8);
 if(clock>=notifyUntil)$("notification").classList.remove("visible");
 if(clock>=toastUntil)$("milestoneToast").hidden=true;if(clock>=chapterUntil)$("chapterIntro").hidden=true;refreshRoute();
}
let renderClock=0;
function frame(now){
 const dt=Math.min(.06,Math.max(0,(now-lastFrame)/1000||0));lastFrame=now;
 // Clock stops while paused, so shot timing and the moving keeper stay fair.
 if(!paused()&&!document.hidden)clock+=dt;update(dt);
 if(mode!=="result"){
   // Cap rendering to about 40fps on phone; movement remains time-based.
   renderClock+=dt;
   if(renderClock>= (mobile()?1/40:0)||renderClock===0){
     renderClock=0;
     if(renderer){try{if(!renderer.draw())throw Error("Graphics context lost");}catch(e){console.warn("3D fallback:",e.message);renderer=null;$("glCanvas").hidden=true;$("sceneStatus").textContent="2D COMPATIBILITY MODE";}}
     overlayDraw();
   }
 }
 requestAnimationFrame(frame);
}
resize();
try{renderer=createRenderer();}catch(e){console.warn("WebGL unavailable:",e.message);renderer=null;}
$("glCanvas").hidden=!renderer;$("sceneStatus").textContent=renderer?"REAL-TIME 3D · ZERO EXTERNAL ASSETS":"2D COMPATIBILITY MODE";
const existing=readSaved();if(existing&&existing.name!=="Future Builder")$("playerName").value=existing.name;
home();requestAnimationFrame(frame);
