(() => {
  'use strict';
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap'), mctx = mini.getContext('2d');
  const W = 3600, H = 3600, TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const rand = (a,b) => Math.random() * (b-a) + a;
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];
  const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
  const dist2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2;
  let dpr=1, vw=innerWidth, vh=innerHeight, mode='menu', previousMode='menu', frame=0, last=0;
  let camera={x:W/2,y:H/2,zoom:1}, pointer={x:0,y:0,active:false}, keys={}, touchAim=null, joystick=null, boostHeld=false;
  let player=null, snakes=[], foods=[], rocks=[], worldTime=0, runCoins=0, totalCoins=Number(localStorage.getItem('meadowCoins')||120), selected=localStorage.getItem('meadowSkin')||'Citrus Swirl', owned=new Set(JSON.parse(localStorage.getItem('meadowOwned')||'["Citrus Swirl"]'));
  let soundOn=true, toastTimer=0, powerToastTimer=0, spawnTimer=0;
  const powers=[['Magnet','🧲',25],['Overview','👀',15],['Enologist','🦋',25],['Nectar','🍯',25],['Lightning','⚡',30]];
  const palettes=['#e78d43','#73c785','#e05f59','#8d80d9','#e9c253','#55bec0','#ef8fc1','#a8d16c','#e68a55','#7ba8dc','#d883a3','#b7a05f'];
  const nameParts=['Citrus Swirl','Moss Runner','Berry Bonbon','Moonlit Mint','Sunset Stripe','Honey Hopper','Coral Comet','Fern Flicker','Plum Puddle','Daisy Dash','Peachy Keen','Velvet Viper','Mango Tango','Cloud Dancer','Pepper Pop','Ivy Glider','Frostbite','Ember Coil','Star Sprout','Tidal Twist','Poppy Parade','Midnight Bloom','Prism Pulse','Clover Club','Saffron Spark','Ruby Rumble','Opal Orbit','Aurora Ace','Dragonfruit','Golden Gaze','Devil Darling','Moon Moth','Marble Maze','Thunder Thistle','Wildflower','Fizzy Fig','Cocoa Curl','Lemon Lush','Glacier Glow','Rose Riot','Jade Jester','Cosmic Candy','Pumpkin Patch','Tangerine Dream','Bluebell Bounce','Pistachio','Royal Ribbons','Volcanic Velvet','Stardust','Electric Eel','Queen Bee','Dragon Dance'];
  const rarities=['Common','Common','Common','Common','Common','Common','Common','Common','Common','Common','Common','Common','Common','Common','Common','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Rare','Epic','Epic','Epic','Epic','Epic','Epic','Epic','Epic','Epic','Epic','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary','Legendary'];
  const rarityColor={Common:'#bdc3a7',Rare:'#68b6de',Epic:'#bc8ce9',Legendary:'#e7b958'};
  const skinData=nameParts.map((name,i)=>({name,rarity:rarities[i],color:palettes[(i*7+Math.floor(i/4))%palettes.length],accent:palettes[(i*5+3)%palettes.length],cost:rarities[i]==='Common'?0:rarities[i]==='Rare'?90:rarities[i]==='Epic'?220:460,head:i===30?'horns':i===40?'crown':i===50?'antenna':'normal',pattern:i%4}));
  const skinByName=n=>skinData.find(s=>s.name===n)||skinData[0];
  function resize(){vw=innerWidth;vh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(vw*dpr);canvas.height=Math.floor(vh*dpr);canvas.style.width=vw+'px';canvas.style.height=vh+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
  addEventListener('resize',resize); resize();
  function buildWorld(){
    rocks=[]; foods=[];
    for(let i=0;i<94;i++){const x=rand(110,W-110),y=rand(110,H-110);rocks.push({x,y,r:rand(22,48),tone:rand(-10,10)});}
    for(let i=0;i<240;i++)spawnFood();
    for(let i=0;i<18;i++)spawnCoin();
  }
  function spawnFood(x=rand(90,W-90),y=rand(90,H-90),force){
    const r=Math.random(); let type=force|| (r<.61?'fruit':r<.82?'veg':'insect');
    const fruits=['🍓','🍊','🍇','🍎','🍐','🫐','🍒','🍋','🥝','🍑'];
    const vegs=['🥕','🍄','🌽','🥦','🫛','🍅'];
    const insects=['🪲','🐝','🦋','🐞','🐜'];
    foods.push({x,y,type,emoji:type==='fruit'?pick(fruits):type==='veg'?pick(vegs):pick(insects),r:type==='insect'?rand(7,11):rand(7,12),value:Math.floor(rand(1,51)),pulse:rand(0,6.3)});
  }
  function spawnCoin(){foods.push({x:rand(80,W-80),y:rand(80,H-80),type:'coin',emoji:'◈',r:10,value:Math.floor(rand(5,11)),pulse:rand(0,6.3)});}
  function spawnPower(){const p=pick(powers);foods.push({x:rand(90,W-90),y:rand(90,H-90),type:'power',emoji:p[1],power:p[0],r:15,value:p[2],pulse:rand(0,6.3)});}
  function makeSnake(name,x,y,isPlayer=false,index=0){
    const skin=skinByName(isPlayer?selected:pick(skinData).name), angle=rand(0,TAU), length=isPlayer?12:Math.floor(rand(13,42));
    const body=[]; for(let i=0;i<length;i++)body.push({x:x-Math.cos(angle)*i*11,y:y-Math.sin(angle)*i*11});
    return {name,x,y,angle,target:angle,speed:rand(68,104),baseSpeed:rand(73,98),body,length,isPlayer,skin,alive:true,score:length,boost:false,boostEnergy:1,aiTimer:rand(.2,2),mood:pick(['snack','hunt','dodge','wander']),targetSnake:null,taunt:0,trail:[],index,team:index%6};
  }
  function startRun(){
    if(mode==='playing')return;
    if(mode==='spectating')mode='playing';
    if(!foods.length)buildWorld();
    snakes=snakes.filter(s=>s.alive&&!s.isPlayer);
    player=makeSnake('You',W/2+rand(-140,140),H/2+rand(-140,140),true); snakes.push(player);
    // Keep a lively local population; the radar and standings represent the full meadow league.
    for(let i=0;i<27;i++)snakes.push(makeSnake(pick(['Pip','Mochi','Bramble','Noodle','Fig','Sundae','Tumble','Biscuit','Sprig','Zippy','Pickle','Dewdrop','Bubbles','Crumpet','Doodle','Pesto','Taffy','Wiggles','Miso','Pebble','Toffee','Kiwi','Puddle','Nibbles','Clover','Waffle','Poppy','Chai','Marmalade','Dandelion']),rand(180,W-180),rand(180,H-180),false,i));
    camera.x=player.x;camera.y=player.y;camera.zoom=1;runCoins=0;worldTime=0;mode='playing';
    $('welcome-screen').hidden=true;$('death-screen').hidden=true;$('pause-screen').hidden=true;$('game-hud').hidden=false;$('leaderboard').hidden=false;$('minimap-frame').hidden=false;$('powerbar').hidden=false;$('controls-hint').hidden=innerWidth<760;$('mobile-controls').hidden=innerWidth>=760;
    updateSkinVisual();updateHud();
  }
  function finishRun(){if(!player||!player.alive||mode!=='playing')return;player.alive=false;mode='dead';const rank=calculateRank(player);$('final-score').textContent=Math.floor(player.score)+' segments';$('final-rank').textContent='#'+rank;$('run-coins').textContent='+'+runCoins;$('death-screen').hidden=false;$('game-hud').hidden=true;$('leaderboard').hidden=true;$('minimap-frame').hidden=true;$('powerbar').hidden=true;$('controls-hint').hidden=true;$('mobile-controls').hidden=true;}
  function calculateRank(s){return Math.max(1,Math.min(75,1+snakes.filter(o=>o!==s&&o.alive&&o.score>s.score).length));}
  function respawn(){if(mode==='dead'){startRun();toast('Back in the meadow!');}}
  function goHome(){mode='menu';$('welcome-screen').hidden=false;$('death-screen').hidden=true;$('pause-screen').hidden=true;$('game-hud').hidden=true;$('leaderboard').hidden=true;$('minimap-frame').hidden=true;$('powerbar').hidden=true;$('controls-hint').hidden=true;$('mobile-controls').hidden=true;updateSkinVisual();}
  function pause(){if(mode==='playing'){mode='paused';$('pause-screen').hidden=false;}else if(mode==='paused'){mode='playing';$('pause-screen').hidden=true;}}
  function updateHud(){if(!player)return;$('score-value').textContent=Math.floor(player.score);$('rank-value').textContent='#'+calculateRank(player);$('alive-count').textContent=Math.max(1,75-snakes.filter(s=>!s.alive).length);$('coin-count').textContent=totalCoins;$('shop-coins').textContent=totalCoins;}
  function showToast(text){const t=$('toast');t.textContent=text;t.classList.add('show');toastTimer=2.2;}
  function announcePower(text){const t=$('powerup-toast');t.textContent=text;t.classList.add('show');powerToastTimer=2.2;}
  function collectPower(s,p){const key=p.toLowerCase();s.powers=s.powers||{};s.powers[key]=Math.max(s.powers[key]||0,14);if(s.isPlayer){announcePower(p+' power activated!');updatePowerbar();}}
  function updatePowerbar(){const holder=$('powerbar');if(!player){holder.innerHTML='';return;}holder.innerHTML='';const icons={magnet:'🧲',overview:'👀',enologist:'🦋',nectar:'🍯',lightning:'⚡'};for(const [k,v] of Object.entries(player.powers||{})){if(v>0){const el=document.createElement('span');el.className='power-chip';el.innerHTML=icons[k]+' <small>'+Math.ceil(v)+'s</small>';holder.appendChild(el);}}}
  function updateSkinVisual(){const skin=skinByName(selected);$('welcome-skin-name').textContent=selected.toUpperCase();$('avatar-button').style.background=skin.color;}
  function openShop(){previousMode=mode; if(mode==='playing')mode='paused'; $('shop-modal').hidden=false;renderShop();}
  function closeShop(){ $('shop-modal').hidden=true;if(previousMode==='playing')mode='playing';}
  function renderShop(filter='All'){
    const grid=$('skin-grid');grid.innerHTML='';const list=skinData.filter(s=>filter==='All'||s.rarity===filter);
    list.forEach(s=>{const card=document.createElement('button');const isOwned=owned.has(s.name);card.className='skin-card '+(s.name===selected?'selected ':'')+(!isOwned?'locked':'');card.dataset.cost=s.cost;card.style.setProperty('--skin-color',s.color);card.style.setProperty('--rarity-color',rarityColor[s.rarity]);card.innerHTML=`<div class="skin-preview"><span>${s.head==='horns'?'😈':s.head==='crown'?'👑':s.head==='antenna'?'🐉':'〰'}</span></div><strong>${s.name}</strong><small>${s.rarity.toUpperCase()}</small>`;card.onclick=()=>{document.querySelectorAll('.skin-card').forEach(c=>c.classList.remove('selected'));card.classList.add('selected');$('selected-skin-name').textContent=s.name;$('selected-skin-rarity').textContent=s.rarity.toUpperCase()+(owned.has(s.name)?' · OWNED':' · '+s.cost+' COINS');$('equip-button').textContent=owned.has(s.name)?(selected===s.name?'EQUIPPED ✓':'EQUIP →'):'UNLOCK · '+s.cost+' ◈';$('equip-button').dataset.skin=s.name;};grid.appendChild(card);});
    const current=skinByName(selected);$('selected-skin-name').textContent=current.name;$('selected-skin-rarity').textContent=current.rarity.toUpperCase()+' · '+(owned.has(current.name)?'EQUIPPED':'LOCKED');$('equip-button').textContent='EQUIPPED ✓';$('equip-button').dataset.skin=selected;
  }
  function equipSkin(){const name=$('equip-button').dataset.skin;if(!name)return;const s=skinByName(name);if(!owned.has(name)){if(totalCoins<s.cost){showToast('You need '+(s.cost-totalCoins)+' more coins for '+name+'!');return;}totalCoins-=s.cost;owned.add(name);localStorage.setItem('meadowCoins',totalCoins);localStorage.setItem('meadowOwned',JSON.stringify([...owned]));showToast(name+' unlocked!');}selected=name;localStorage.setItem('meadowSkin',selected);if(player){player.skin=s;}updateSkinVisual();$('coin-count').textContent=totalCoins;$('shop-coins').textContent=totalCoins;renderShop(document.querySelector('.filter.active')?.dataset.rarity||'All');}
  function nearestFood(s){let best=null,bd=Infinity;for(const f of foods){if(f.type==='power'&&s.powers?.[f.power.toLowerCase()]>0)continue;const d=dist2(s,f);if(d<bd){bd=d;best=f;}}return best;}
  function steerAI(s,dt){s.aiTimer-=dt;if(s.aiTimer<=0){s.aiTimer=rand(.45,1.3);let prey=null,pd=Infinity;for(const other of snakes){if(!other.alive||other===s||other.team===s.team&&Math.random()<.6)continue;const d=dist2(s,other);if(d<pd&&d<620**2){pd=d;prey=other;}}
      const obstacle=rocks.find(r=>dist2(s,r)<(r.r+90)**2);if(obstacle&&Math.random()<.7){s.target=Math.atan2(s.y-obstacle.y,s.x-obstacle.x)+rand(-.55,.55);s.mood='dodge';}
      else if(prey&&pd<370**2&&Math.random()<.35){s.target=Math.atan2(prey.y-s.y,prey.x-s.x);s.targetSnake=prey;s.mood='hunt';}
      else{const food=nearestFood(s);if(food&&Math.random()<.74){s.target=Math.atan2(food.y-s.y,food.x-s.x);s.mood='snack';}else{s.target+=rand(-1.6,1.6);s.mood='wander';}}
      // stay within arena, evade the outer boundary
      const margin=250;if(s.x<margin)s.target=rand(-.7,.7);if(s.x>W-margin)s.target=Math.PI+rand(-.7,.7);if(s.y<margin)s.target=Math.PI/2+rand(-.8,.8);if(s.y>H-margin)s.target=-Math.PI/2+rand(-.8,.8);
      if(s.mood==='hunt'&&Math.random()<.18)s.taunt=1.2;
    }
    let diff=((s.target-s.angle+Math.PI*3)%TAU)-Math.PI;s.angle+=clamp(diff,-dt*2.7,dt*2.7);s.boost=s.mood==='hunt'&&Math.random()<.045||s.score>55&&Math.random()<.025;
  }
  function turnPlayer(dt){let target=null;
    if(touchAim)target=touchAim;
    else{let dx=0,dy=0;if(keys.ArrowLeft||keys.a)dx--;if(keys.ArrowRight||keys.d)dx++;if(keys.ArrowUp||keys.w)dy--;if(keys.ArrowDown||keys.s)dy++;if(dx||dy)target=Math.atan2(dy,dx);else if(pointer.active){const sx=vw/2,sy=vh/2;target=Math.atan2(pointer.y-sy,pointer.x-sx);}}
    if(target!==null){let diff=((target-player.angle+Math.PI*3)%TAU)-Math.PI;player.angle+=clamp(diff,-dt*3.7,dt*3.7);}
    player.boost=!!(keys.Space||boostHeld);
  }
  function moveSnake(s,dt){if(!s.alive)return;if(s.isPlayer)turnPlayer(dt);else steerAI(s,dt);
    s.powers=s.powers||{};for(const k in s.powers)s.powers[k]=Math.max(0,s.powers[k]-dt);
    const boost=s.boost&&s.boostEnergy>0.08;const speed=(s.baseSpeed||s.speed)*(boost?1.62:1);if(boost)s.boostEnergy=Math.max(0,s.boostEnergy-dt*.3);else s.boostEnergy=Math.min(1,s.boostEnergy+dt*.11);
    if(boost&&!s.powers.lightning&&Math.random()<dt*1.6&&s.body.length>7){s.body.pop();s.score=Math.max(6,s.score-.12);if(Math.random()<.35)spawnFood(s.x,s.y,'fruit');}
    s.x=clamp(s.x+Math.cos(s.angle)*speed*dt,35,W-35);s.y=clamp(s.y+Math.sin(s.angle)*speed*dt,35,H-35);
    s.body.unshift({x:s.x,y:s.y});const desired=Math.max(8,Math.floor(s.score));while(s.body.length>desired)s.body.pop();
    s.length=s.body.length;s.trail.push({x:s.x,y:s.y});if(s.trail.length>8)s.trail.shift();
  }
  function collideWorld(s){const head={x:s.x,y:s.y};for(const r of rocks){const rr=r.r*.75;if((s.x-r.x)**2+(s.y-r.y)**2<(rr+8)**2){if(s.isPlayer)finishRun();else killSnake(s,null);return;}}
    // Food is gathered within a short head radius. Magnetic pull is applied separately.
    for(let i=foods.length-1;i>=0;i--){const f=foods[i];if(dist2(head,f)<(f.r+10)**2){if(f.type==='coin'){if(s.isPlayer){runCoins+=f.value;totalCoins+=f.value;localStorage.setItem('meadowCoins',totalCoins);}s.score+=1.2;}
        else if(f.type==='power'){collectPower(s,f.power);s.score+=1.2;}
        else {let amount=f.value; if(f.type==='insect'&&s.powers?.enologist>0)amount=Math.round(amount*1.25);if(s.powers?.nectar>0)amount=Math.round(amount*1.25);s.score+=Math.max(1,amount*.13);}
        foods.splice(i,1);if(Math.random()<.78)spawnFood();if(f.type==='coin'&&Math.random()<.3)spawnCoin();if(s.isPlayer)updateHud();
      }}
    for(const other of snakes){if(!other.alive||other===s)continue;let headD=dist2(s,other);if(headD<15**2){if(s.isPlayer){if(s.score>other.score*1.2){killSnake(other,s);}else finishRun();}else if(other.isPlayer){if(other.score>s.score*1.2)killSnake(s,other);else finishRun();}else if(s.score>other.score*1.15)killSnake(other,s);else if(other.score>s.score*1.15)killSnake(s,other);else if(Math.random()<.5)killSnake(s,other);else killSnake(other,s);return;}
      for(let j=7;j<other.body.length;j+=2){const b=other.body[j];if((s.x-b.x)**2+(s.y-b.y)**2<9**2){if(s.isPlayer)finishRun();else killSnake(s,other);return;}}
    }
    for(let j=8;j<s.body.length;j+=2){const b=s.body[j];if((s.x-b.x)**2+(s.y-b.y)**2<7**2){if(s.isPlayer)finishRun();else killSnake(s,null);return;}}
  }
  function killSnake(s,killer){if(!s.alive)return;s.alive=false;for(let i=2;i<s.body.length;i+=3){const p=s.body[i];spawnFood(p.x+rand(-6,6),p.y+rand(-6,6),Math.random()<.22?'insect':'fruit');}if(killer?.isPlayer){runCoins+=5;totalCoins+=5;localStorage.setItem('meadowCoins',totalCoins);showToast('Bot outsmarted! +5 coins');updateHud();}if(s.isPlayer)finishRun();}
  function update(dt){worldTime+=dt;frame++;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show');}if(powerToastTimer>0){powerToastTimer-=dt;if(powerToastTimer<=0)$('powerup-toast').classList.remove('show');}
    if(mode==='playing'&&player?.alive){for(const s of snakes){if(!s.alive)continue;moveSnake(s,dt);collideWorld(s);if(mode!=='playing')break;}
      camera.x+=(player.x-camera.x)*Math.min(1,dt*4);camera.y+=(player.y-camera.y)*Math.min(1,dt*4);const overview=player.powers?.overview>0;camera.zoom+=( (overview?.78:1)-camera.zoom)*Math.min(1,dt*2);
      // Magnetic food attraction within 150 world units.
      if(player.powers?.magnet>0)for(const f of foods){if(f.type==='fruit'||f.type==='veg'||f.type==='insect'){const d=Math.sqrt(dist2(player,f));if(d<180){f.x+=(player.x-f.x)*dt*2.6;f.y+=(player.y-f.y)*dt*2.6;}}}
      spawnTimer-=dt;if(spawnTimer<=0){spawnTimer=1.15;if(foods.length<320)spawnFood();if(Math.random()<.30)spawnCoin();if(Math.random()<.30)spawnPower();}
      if(frame%8===0){updateHud();updatePowerbar();}
    }else if(mode==='spectating'){
      if(!snakes.some(s=>s.alive&&!s.isPlayer)){for(let i=0;i<8;i++)snakes.push(makeSnake(pick(['Pip','Mochi','Bramble','Noodle','Fig','Sundae','Tumble','Biscuit']),rand(200,W-200),rand(200,H-200),false,i));}
      for(const s of snakes){if(s.alive){moveSnake(s,dt);collideWorld(s);}}
      let target=snakes.find(s=>s.alive&&!s.isPlayer);if(target){camera.x+=(target.x-camera.x)*dt*1.4;camera.y+=(target.y-camera.y)*dt*1.4;}
    }
  }
  function hexPath(c,x,y,r){c.beginPath();for(let i=0;i<6;i++){const a=Math.PI/3*i+Math.PI/6;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();}
  function drawGround(){ctx.fillStyle='#69563a';ctx.fillRect(0,0,vw,vh);const z=camera.zoom,scale=1.02*z;const worldLeft=camera.x-vw/(2*scale),worldTop=camera.y-vh/(2*scale);const size=35;let colStart=Math.floor(worldLeft/(size*1.5))-1,rowStart=Math.floor(worldTop/(size*1.73))-1;const cols=Math.ceil(vw/(size*1.5*scale))+4,rows=Math.ceil(vh/(size*1.73*scale))+4;
    for(let row=rowStart;row<rowStart+rows;row++){for(let col=colStart;col<colStart+cols;col++){const wx=col*size*1.5,wy=row*size*1.73+(col%2)*size*.865;const sx=(wx-camera.x)*scale+vw/2,sy=(wy-camera.y)*scale+vh/2;hexPath(ctx,sx,sy,size*scale*.94);const n=(Math.sin(col*71.8+row*23.4)*.5+.5);ctx.fillStyle=n>.5?'#715d3f':'#665337';ctx.fill();ctx.strokeStyle='rgba(43,37,25,.16)';ctx.lineWidth=1;ctx.stroke();if(n>.92){ctx.fillStyle='rgba(218,190,126,.19)';ctx.beginPath();ctx.arc(sx-8*scale,sy+3*scale,1.3*scale,0,TAU);ctx.fill();}}}
    // world perimeter
    const left=(0-camera.x)*scale+vw/2,top=(0-camera.y)*scale+vh/2;ctx.strokeStyle='rgba(223,186,96,.38)';ctx.lineWidth=2;ctx.strokeRect(left,top,W*scale,H*scale);
  }
  function drawRock(r){const x=(r.x-camera.x)*camera.zoom+vw/2,y=(r.y-camera.y)*camera.zoom+vh/2,rr=r.r*camera.zoom;if(x<-rr-30||x>vw+rr+30||y<-rr-30||y>vh+rr+30)return;ctx.save();ctx.translate(x,y);ctx.shadowColor='#281e12';ctx.shadowBlur=12;ctx.shadowOffsetY=7;hexPath(ctx,0,0,rr);ctx.fillStyle='#463d2e';ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='#857452';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.moveTo(-rr*.65,-rr*.1);ctx.lineTo(-rr*.08,-rr*.72);ctx.lineTo(rr*.35,-rr*.56);ctx.strokeStyle='rgba(213,190,138,.22)';ctx.lineWidth=3;ctx.stroke();ctx.restore();}
  function drawFood(f){const x=(f.x-camera.x)*camera.zoom+vw/2,y=(f.y-camera.y)*camera.zoom+vh/2,r=f.r*camera.zoom;if(x<-30||x>vw+30||y<-30||y>vh+30)return;const pulse=1+Math.sin(worldTime*3+f.pulse)*.09;ctx.save();ctx.translate(x,y);ctx.scale(pulse,pulse);if(f.type==='coin'){ctx.shadowColor='#f3c94f';ctx.shadowBlur=15;ctx.fillStyle='#f6cc5b';ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.fillStyle='#986b24';ctx.font=`bold ${r*1.2}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('◈',0,1);}else if(f.type==='power'){ctx.shadowColor='#efd16d';ctx.shadowBlur=18;ctx.fillStyle='rgba(255,235,157,.25)';ctx.beginPath();ctx.arc(0,0,r+5,0,TAU);ctx.fill();ctx.font=`${r*1.8}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(f.emoji,0,1);}else{ctx.shadowColor=f.type==='insect'?'#ffdc71':'#facb6b';ctx.shadowBlur=7;ctx.font=`${r*1.55}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(f.emoji,0,1);}ctx.restore();}
  function drawSnake(s){if(!s.alive)return;const z=camera.zoom,skin=s.skin||skinByName(selected);const visible= (s.x-camera.x)**2+(s.y-camera.y)**2 < (Math.max(vw,vh)/z*.8)**2;if(!visible)return;
    // soft path shadow
    for(let i=s.body.length-1;i>=0;i--){const p=s.body[i],x=(p.x-camera.x)*z+vw/2,y=(p.y-camera.y)*z+vh/2,rad=(i===0?12:10)*z*(1-i/s.body.length*.13);if(x<-30||x>vw+30||y<-30||y>vh+30)continue;ctx.beginPath();ctx.arc(x+1.5*z,y+3*z,rad,0,TAU);ctx.fillStyle='rgba(29,25,18,.32)';ctx.fill();ctx.beginPath();ctx.arc(x,y,rad,0,TAU);let grad=ctx.createRadialGradient(x-rad*.35,y-rad*.5,rad*.15,x,y,rad);grad.addColorStop(0,skin.accent);grad.addColorStop(.38,skin.color);grad.addColorStop(1,shade(skin.color,.68));ctx.fillStyle=grad;ctx.fill();if(i%3===0){ctx.strokeStyle='rgba(255,247,205,.28)';ctx.lineWidth=1.2*z;ctx.beginPath();ctx.arc(x-rad*.2,y-rad*.25,rad*.67,3.8,5.1);ctx.stroke();}if(skin.pattern===1&&i%2===0){ctx.fillStyle=skin.accent;ctx.beginPath();ctx.arc(x,y,rad*.37,0,TAU);ctx.fill();}}
    const hx=(s.x-camera.x)*z+vw/2,hy=(s.y-camera.y)*z+vh/2,hr=12*z;ctx.save();ctx.translate(hx,hy);ctx.rotate(s.angle);ctx.fillStyle=skin.color;ctx.beginPath();ctx.ellipse(0,0,hr*1.2,hr*.94,0,0,TAU);ctx.fill();ctx.strokeStyle=skin.accent;ctx.lineWidth=2*z;ctx.stroke();if(skin.head==='horns'){ctx.fillStyle='#f2dfaf';ctx.beginPath();ctx.moveTo(-4*z,-8*z);ctx.lineTo(-9*z,-18*z);ctx.lineTo(1*z,-12*z);ctx.fill();ctx.beginPath();ctx.moveTo(-4*z,8*z);ctx.lineTo(-9*z,18*z);ctx.lineTo(1*z,12*z);ctx.fill();}
    ctx.fillStyle='#f4eacb';ctx.beginPath();ctx.arc(4*z,-5*z,4*z,0,TAU);ctx.arc(4*z,5*z,4*z,0,TAU);ctx.fill();ctx.fillStyle='#24251d';ctx.beginPath();ctx.arc(5*z,-5*z,1.8*z,0,TAU);ctx.arc(5*z,5*z,1.8*z,0,TAU);ctx.fill();ctx.fillStyle='rgba(255,245,210,.62)';ctx.beginPath();ctx.ellipse(12*z,0,3*z,4*z,0,0,TAU);ctx.fill();ctx.restore();
    if(s.isPlayer||Math.sqrt((s.x-camera.x)**2+(s.y-camera.y)**2)<390){ctx.font=`700 ${s.isPlayer?10:8}px 'DM Sans'`;ctx.textAlign='center';ctx.fillStyle='rgba(27,27,19,.78)';const label=s.isPlayer?'YOU':s.name;const tw=ctx.measureText(label).width+14;roundRect(ctx,hx-tw/2,hy-34*z,tw,15*z,6);ctx.fill();ctx.fillStyle=s.isPlayer?'#d9edaa':'#f0e5c7';ctx.fillText(label,hx,hy-23*z);}
  }
  function shade(hex,f){const n=parseInt(hex.slice(1),16);return `rgb(${Math.floor((n>>16)*f)},${Math.floor(((n>>8)&255)*f)},${Math.floor((n&255)*f)})`;}
  function roundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
  function drawMinimap(){if($('minimap-frame').hidden)return;const w=mini.width,h=mini.height;mctx.clearRect(0,0,w,h);mctx.fillStyle='#6b583b';mctx.fillRect(0,0,w,h);mctx.strokeStyle='rgba(230,197,122,.35)';mctx.lineWidth=2;mctx.strokeRect(2,2,w-4,h-4);for(const r of rocks){const x=r.x/W*w,y=r.y/H*h;hexPath(mctx,x,y,Math.max(1,r.r/W*w));mctx.fillStyle='#928066';mctx.fill();}for(const s of snakes){if(!s.alive)continue;const x=s.x/W*w,y=s.y/H*h;mctx.beginPath();mctx.arc(x,y,s.isPlayer?3.5:2,0,TAU);mctx.fillStyle=s.isPlayer?'#ee6655':'#d7ad64';mctx.fill();}if(player?.alive){mctx.beginPath();mctx.arc(player.x/W*w,player.y/H*h,5,0,TAU);mctx.strokeStyle='#fff5cb';mctx.lineWidth=1.5;mctx.stroke();}}
  function drawLeaderboard(){if($('leaderboard').hidden)return;const sorted=snakes.filter(s=>s.alive).sort((a,b)=>b.score-a.score).slice(0,5);const ol=$('leader-list');ol.innerHTML='';sorted.forEach((s,i)=>{const li=document.createElement('li');if(s.isPlayer)li.className='me';li.innerHTML=`<span class="lb-rank">${i===0?'♛':String(i+1).padStart(2,'0')}</span><span class="lb-emoji">${s.isPlayer?'🐍':'〰'}</span><span>${s.isPlayer?'You':s.name}</span><span class="lb-score">${Math.floor(s.score)}</span>`;ol.appendChild(li);});}
  function drawHero(){ctx.clearRect(0,0,vw,vh);const cx=vw*.72,cy=vh*.53,scale=Math.min(1,vw/1200);ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);const skin=skinByName(selected);ctx.strokeStyle='rgba(236,196,104,.14)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,300,230,0,0,TAU);ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,380,290,0,0,TAU);ctx.stroke();ctx.shadowColor='#17170f';ctx.shadowBlur=20;ctx.shadowOffsetY=14;
    const pts=[];for(let i=0;i<37;i++){const t=i/36*TAU*1.24;pts.push({x:Math.cos(t)*220+Math.sin(t*2)*22,y:Math.sin(t)*154});}for(let i=pts.length-1;i>=0;i--){const p=pts[i],r=28-i*.25;ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);const g=ctx.createRadialGradient(p.x-r*.3,p.y-r*.4,2,p.x,p.y,r);g.addColorStop(0,skin.accent);g.addColorStop(.5,skin.color);g.addColorStop(1,shade(skin.color,.62));ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='rgba(255,244,204,.18)';ctx.lineWidth=2;ctx.stroke();}ctx.shadowColor='transparent';const head=pts[0];ctx.translate(head.x,head.y);ctx.rotate(-.08);ctx.fillStyle=skin.color;ctx.beginPath();ctx.ellipse(0,0,33,27,0,0,TAU);ctx.fill();ctx.strokeStyle=skin.accent;ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#fff4d8';ctx.beginPath();ctx.arc(7,-10,8,0,TAU);ctx.arc(7,10,8,0,TAU);ctx.fill();ctx.fillStyle='#27251b';ctx.beginPath();ctx.arc(10,-10,3.5,0,TAU);ctx.arc(10,10,3.5,0,TAU);ctx.fill();ctx.restore();
    const sparkles=[[-9,-10,3],[10,-5,2],[-16,18,2],[13,13,3]];sparkles.forEach(([x,y,r])=>{ctx.fillStyle='#e7c96f';ctx.beginPath();ctx.arc(vw*.72+x*scale,vh*.53+y*scale,r,0,TAU);ctx.fill();});}
  function render(){if(mode==='menu'){drawHero();}else{ctx.clearRect(0,0,vw,vh);drawGround();for(const r of rocks)drawRock(r);for(const f of foods)drawFood(f);for(const s of snakes)drawSnake(s);drawMinimap();if(frame%30===0)drawLeaderboard();if(mode==='dead'||mode==='paused'){} } }
  function loop(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;update(dt);render();requestAnimationFrame(loop);}
  function worldPoint(clientX,clientY){const s=camera.zoom;return{x:(clientX-vw/2)/s+camera.x,y:(clientY-vh/2)/s+camera.y};}
  addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Space'].includes(e.key))e.preventDefault();keys[e.key===' '?'Space':e.key]=true;if(e.key==='Escape'){if(!$('shop-modal').hidden)closeShop();else pause();}});
  addEventListener('keyup',e=>{keys[e.key===' '?'Space':e.key]=false;});
  canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){pointer={x:e.clientX,y:e.clientY,active:true};}});
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&mode==='playing'){pointer={x:e.clientX,y:e.clientY,active:true};if(e.button===2)boostHeld=true;}});canvas.addEventListener('contextmenu',e=>e.preventDefault());
  const joy=$('joystick'),knob=$('joy-knob');let joyPointer=null;
  joy.addEventListener('pointerdown',e=>{e.preventDefault();joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);updateJoy(e);});joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)updateJoy(e);});joy.addEventListener('pointerup',e=>{if(e.pointerId===joyPointer){joyPointer=null;touchAim=null;knob.style.transform='translate(0,0)';}});joy.addEventListener('pointercancel',()=>{joyPointer=null;touchAim=null;knob.style.transform='translate(0,0)';});
  function updateJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,mag=Math.hypot(dx,dy),max=39;const x=dx/Math.max(1,mag)*Math.min(max,mag),y=dy/Math.max(1,mag)*Math.min(max,mag);knob.style.transform=`translate(${x}px,${y}px)`;if(mag>6)touchAim=Math.atan2(dy,dx);}
  $('boost-button').addEventListener('pointerdown',e=>{e.preventDefault();boostHeld=true;$('boost-button').setPointerCapture(e.pointerId);});$('boost-button').addEventListener('pointerup',()=>boostHeld=false);$('boost-button').addEventListener('pointercancel',()=>boostHeld=false);
  $('play-button').onclick=startRun;$('respawn-button').onclick=respawn;$('home-button').onclick=goHome;$('pause-button').onclick=pause;$('resume-button').onclick=pause;$('pause-home').onclick=goHome;
  $('spectate-button').onclick=()=>{mode='spectating';$('death-screen').hidden=true;$('game-hud').hidden=false;$('leaderboard').hidden=false;$('minimap-frame').hidden=false;$('pause-button').hidden=true;$('mobile-controls').hidden=true;$('controls-hint').hidden=true;showToast('Spectating the meadow · click Play Meadow to rejoin');};
  $('open-shop').onclick=openShop;$('welcome-shop').onclick=openShop;$('close-shop').onclick=closeShop;$('equip-button').onclick=equipSkin;$('shop-filters').addEventListener('click',e=>{const f=e.target.closest('.filter');if(!f)return;document.querySelectorAll('.filter').forEach(b=>b.classList.remove('active'));f.classList.add('active');renderShop(f.dataset.rarity);});
  $('sound-toggle').onclick=()=>{soundOn=!soundOn;$('sound-toggle').textContent=soundOn?'♫':'♩';showToast(soundOn?'Meadow sounds on':'Meadow sounds off');};
  $('shop-modal').addEventListener('click',e=>{if(e.target===$('shop-modal'))closeShop();});
  buildWorld();renderShop();updateSkinVisual();requestAnimationFrame(loop);
})();
