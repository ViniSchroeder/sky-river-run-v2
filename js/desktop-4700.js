import * as THREE from "../vendor/three.module.js";

const WORLD_HALF = 38;
const PLAYER_Z = 6.2;
const TRACK_SPACING = 5.2;
const TRACK_COUNT = 24;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const rand = (min, max) => min + Math.random() * (max - min);

class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }
  ensure() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      if (!this.ctx) this.ctx = new Ctx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    } catch {
      return false;
    }
  }
  tone(freq, duration = 0.08, type = 'square', volume = 0.05, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
  startEngine() {
    if (this.muted || this.engineOsc || !this.ensure()) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 74;
    this.engineGain.gain.value = 0.016;
    this.engineOsc.connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }
  stopEngine() {
    if (!this.engineOsc) return;
    try { this.engineOsc.stop(); } catch {}
    this.engineOsc = null;
    this.engineGain = null;
  }
  startMusic() {
    if (this.muted || this.musicTimer) return;
    const songs = [
      [220,277,330,392,330,277,247,330,196,247,294,370,294,247,220,294],
      [196,233,294,349,294,233,220,262,175,220,262,330,262,220,196,247],
      [262,330,392,523,440,392,330,294,247,294,370,440,392,330,294,262],
      [165,196,247,294,247,196,175,220,147,175,220,262,220,175,165,196],
      [185,220,277,330,277,220,196,247,165,196,247,294,247,196,185,220],
    ];
    const notes = songs[(this.stage - 1) % songs.length];
    const tempo = [170,155,190,145,210][(this.stage - 1) % 5];
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      const note = notes[this.musicStep % notes.length];
      this.tone(note, 0.10, this.stage % 2 === 0 ? 'triangle' : 'square', 0.013);
      if (this.musicStep % 4 === 0) this.tone(note / 2, 0.20, 'triangle', 0.009);
      if (this.stage % 5 === 4 && this.musicStep % 8 === 4) this.tone(note * 1.5, 0.08, 'sine', 0.007);
      this.musicStep += 1;
    }, tempo);
  }
  stopMusic() {
    clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
  shot(level) { this.tone(level >= 4 ? 820 : level >= 2 ? 670 : 520, 0.045, 'square', 0.035); }
  pickup() { this.tone(820, 0.10, 'triangle', 0.09); this.tone(1080, 0.09, 'triangle', 0.06, 0.07); }
  hit() { this.tone(95, 0.17, 'sawtooth', 0.13); }
  explode() { this.tone(58, 0.35, 'sawtooth', 0.18); this.tone(88, 0.24, 'square', 0.07, 0.03); }
  setStage(stage) {
    this.stage = stage;
    if (this.musicTimer) {
      this.stopMusic();
      this.startMusic();
    }
  }
  enemyDestroyed(type) {
    if (type === 'plane') { this.tone(260, .11, 'square', .08); this.tone(120, .18, 'sawtooth', .08, .04); return; }
    if (type === 'helicopter') { this.tone(92, .22, 'sawtooth', .12); this.tone(48, .30, 'square', .08, .05); return; }
    if (type === 'boat') { this.tone(76, .28, 'triangle', .11); this.tone(130, .15, 'square', .06, .05); return; }
    if (type === 'submarine') { this.tone(310, .12, 'sine', .09); this.tone(58, .38, 'sawtooth', .12, .08); return; }
    if (type === 'ufo') { this.tone(920, .10, 'sine', .09); this.tone(460, .20, 'square', .09, .05); return; }
    if (type === 'bird') { this.tone(1250, .06, 'sine', .07); this.tone(1550, .07, 'triangle', .06, .06); return; }
    if (type === 'truck') { this.tone(105, .22, 'square', .11); this.tone(62, .32, 'sawtooth', .10, .04); return; }
    this.explode();
  }
  bridge() { this.tone(82, .30, 'square', .08); this.tone(123, .18, 'triangle', .05, .08); }
  bird() { this.tone(1180, .05, 'sine', .035); this.tone(1440, .06, 'triangle', .03, .05); }
  upgrade() { this.tone(660, .10, 'triangle', .10); this.tone(880, .12, 'triangle', .09, .09); this.tone(1320, .16, 'sine', .08, .18); }
  boss() { this.tone(110, 0.35, 'sawtooth', 0.11); this.tone(82, 0.35, 'square', 0.07, 0.16); }
}

class UI {
  constructor(game) {
    this.game = game;
    this.hud = document.querySelector('#hud');
    this.fuel = document.querySelector('#fuelSegments');
    this.damage = document.querySelector('#damageSegments');
    this.lives = document.querySelector('#lives');
    this.shield = document.querySelector('#shield');
    this.weapon = document.querySelector('#weapon');
    this.bombs = document.querySelector('#bombs');
    this.stageNumber = document.querySelector('#stageNumber');
    this.score = document.querySelector('#score');
    this.menu = document.querySelector('#menu');
    this.pauseOverlay = document.querySelector('#pauseOverlay');
    this.gameOverOverlay = document.querySelector('#gameOverOverlay');
    this.messageEl = document.querySelector('#message');
    this.stageBanner = document.querySelector('#stageBanner');
    this.bossHud = document.querySelector('#bossHud');
    this.bossFill = document.querySelector('#bossFill');
    this.pauseButton = document.querySelector('#pauseButton');
    this.messageTimer = null;
    this.stageTimer = null;
    for (let i = 0; i < 12; i += 1) {
      this.fuel.appendChild(document.createElement('i'));
      this.damage.appendChild(document.createElement('i'));
    }
  }
  start() {
    this.menu.classList.add('hidden');
    this.gameOverOverlay.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.pauseButton.classList.remove('hidden');
  }
  end(score, record) {
    this.hud.classList.add('hidden');
    this.pauseButton.classList.add('hidden');
    this.bossHud.classList.add('hidden');
    document.querySelector('#finalScore').textContent = Math.floor(score);
    document.querySelector('#finalRecord').textContent = `Recorde: ${record}`;
    this.gameOverOverlay.classList.remove('hidden');
  }
  update() {
    const p = this.game.player;
    const active = Math.ceil(clamp(p.fuel, 0, 100) / 100 * 12);
    [...this.fuel.children].forEach((segment, index) => {
      segment.className = '';
      if (index < active) {
        segment.classList.add('on', index < 3 ? 'red' : index < 7 ? 'yellow' : 'green');
      }
    });
    const damaged = Math.ceil(clamp(p.damage, 0, 100) / 100 * 12);
    [...this.damage.children].forEach((segment, index) => {
      segment.className = '';
      if (index < damaged) segment.classList.add('on', index < 4 ? 'yellow' : 'red');
    });
    this.lives.textContent = p.lives;
    this.shield.textContent = p.shield > 0 ? `${Math.ceil(p.shield)}s` : '0';
    this.weapon.textContent = p.weapon;
    this.bombs.textContent = p.bombs;
    this.stageNumber.textContent = this.game.stage;
    this.score.textContent = Math.floor(this.game.score);
    if (this.game.boss) {
      this.bossHud.classList.remove('hidden');
      this.bossFill.style.width = `${clamp(this.game.boss.hp / this.game.boss.maxHp, 0, 1) * 100}%`;
    } else {
      this.bossHud.classList.add('hidden');
    }
  }
  message(text, duration = 900) {
    this.messageEl.textContent = text;
    this.messageEl.style.opacity = '1';
    clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => { this.messageEl.style.opacity = '0'; }, duration);
  }
  stage(text) {
    this.stageBanner.textContent = text;
    this.stageBanner.style.opacity = '1';
    clearTimeout(this.stageTimer);
    this.stageTimer = setTimeout(() => { this.stageBanner.style.opacity = '0'; }, 1500);
  }
  paused(value) { this.pauseOverlay.classList.toggle('hidden', !value); }
  celebrateStage(stage) {
    const banner = this.stageBanner;
    clearTimeout(this.stageTimer);
    banner.textContent = 'FASE ' + stage;
    banner.classList.remove('stage-victory', 'stage-bubble-pop');
    void banner.offsetWidth;
    banner.classList.add('stage-victory');
    banner.style.opacity = '1';

    if (!this.game.audio.muted && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance('Fase ' + stage);
        utterance.lang = 'pt-BR';
        utterance.rate = 0.88;
        utterance.pitch = 1.02;
        utterance.volume = 0.88;
        const voices = window.speechSynthesis.getVoices?.() ?? [];
        const ptVoice = voices.find(voice => String(voice.lang).toLowerCase().startsWith('pt-br'))
          ?? voices.find(voice => String(voice.lang).toLowerCase().startsWith('pt'));
        if (ptVoice) utterance.voice = ptVoice;
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.warn('Voz de passagem de fase indisponível:', error);
      }
    }

    this.stageTimer = setTimeout(() => {
      banner.classList.add('stage-bubble-pop');
      setTimeout(() => {
        banner.style.opacity = '0';
        banner.classList.remove('stage-victory', 'stage-bubble-pop');
      }, 480);
    }, 1550);
  }
}

function makeLabelTexture(label, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(86, 68, 20, 128, 128, 122);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.08, color);
  gradient.addColorStop(1, '#07131c');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(220,248,255,.88)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 106px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 132);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}


function makeTextTexture(text, background = '#ffffff', foreground = '#10202a') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(0,0,0,.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  ctx.fillStyle = foreground;
  ctx.font = '900 60px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createBird() {
  const group = new THREE.Group();
  const bodyMat = material(0x5c4634, { roughness: 0.88 });
  const wingMat = material(0xc7a46b, { roughness: 0.82 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), bodyMat);
  body.scale.set(0.75, 0.55, 1.5);
  body.position.y = 1.3;
  group.add(body);
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.34), wingMat);
  leftWing.position.set(-0.55, 1.3, 0);
  leftWing.rotation.z = 0.22;
  leftWing.name = 'leftWing';
  group.add(leftWing);
  const rightWing = leftWing.clone();
  rightWing.position.x = 0.55;
  rightWing.rotation.z = -0.22;
  rightWing.name = 'rightWing';
  group.add(rightWing);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), material(0xe4ad42, { roughness: 0.65 }));
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 1.3, -0.5);
  group.add(beak);
  group.userData.materials = [bodyMat, wingMat];
  return group;
}

function createFuelCan() {
  const group = new THREE.Group();
  const red = material(0xd84d42, { roughness: 0.45, metalness: 0.18, emissive: 0x45100b, emissiveIntensity: 0.22 });
  const dark = material(0x172532, { roughness: 0.8 });
  const can = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.42), red);
  can.position.y = 1.0;
  group.add(can);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12, Math.PI), dark);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 1.63, 0);
  group.add(handle);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8), dark);
  cap.position.set(0.30, 1.58, 0);
  group.add(cap);
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeTextTexture('FUEL', '#fff3d5', '#9d1f17'), transparent: true, depthTest: false }));
  label.scale.set(0.78, 0.39, 1);
  label.position.set(0, 1.0, 0.24);
  group.add(label);
  group.userData.spinParts = [can, handle];
  return group;
}

function createWrench() {
  const group = new THREE.Group();
  const metal = material(0xc7d1d8, { roughness: 0.26, metalness: 0.75, emissive: 0x18303c, emissiveIntensity: 0.18 });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.35), metal);
  handle.rotation.y = -0.55;
  handle.position.y = 1.05;
  group.add(handle);
  const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 7, 14, Math.PI * 1.35), metal);
  jaw.rotation.x = Math.PI / 2;
  jaw.rotation.z = -0.75;
  jaw.position.set(-0.42, 1.05, -0.55);
  group.add(jaw);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.08, 7, 14), metal);
  eye.rotation.x = Math.PI / 2;
  eye.position.set(0.42, 1.05, 0.55);
  group.add(eye);
  group.userData.spinParts = [handle, jaw, eye];
  return group;
}

function createShieldPickup() {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.62);
  shape.lineTo(0.58, 0.35);
  shape.lineTo(0.47, -0.35);
  shape.quadraticCurveTo(0, -0.78, -0.47, -0.35);
  shape.lineTo(-0.58, 0.35);
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), material(0x4cb8ef, { roughness: 0.18, metalness: 0.55, emissive: 0x166a92, emissiveIntensity: 0.85 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 1.0;
  group.add(mesh);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), material(0xffffff, { emissive: 0x8ee8ff, emissiveIntensity: 1.2 }));
  star.position.set(0, 1.08, 0.13);
  group.add(star);
  group.userData.spinParts = [mesh, star];
  return group;
}

function createCoin() {
  const group = new THREE.Group();
  const gold = material(0xf0bf35, { roughness: 0.22, metalness: 0.72, emissive: 0x6b4500, emissiveIntensity: 0.3 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.11, 18), gold);
  coin.rotation.z = Math.PI / 2;
  coin.position.y = 1.0;
  group.add(coin);
  const mark = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.04, 8, 18), material(0xffef9b, { emissive: 0x7d5c00, emissiveIntensity: 0.4 }));
  mark.rotation.y = Math.PI / 2;
  mark.position.set(0.061, 1.0, 0);
  group.add(mark);
  group.userData.spinParts = [coin, mark];
  return group;
}

function createBombPickup() {
  const group = new THREE.Group();
  const bomb = new THREE.Mesh(new THREE.SphereGeometry(0.43, 12, 8), material(0x263746, { roughness: 0.42, metalness: 0.35 }));
  bomb.position.y = 1.0;
  group.add(bomb);
  const fuse = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.045, 6, 12, Math.PI * 0.8), material(0xe7b44b, { emissive: 0x8b4700, emissiveIntensity: 0.45 }));
  fuse.position.set(0.25, 1.38, 0);
  fuse.rotation.x = Math.PI / 2;
  group.add(fuse);
  group.userData.spinParts = [bomb, fuse];
  return group;
}

function createHeartPickup() {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.58);
  shape.bezierCurveTo(-0.82, -0.08, -0.76, 0.72, -0.24, 0.78);
  shape.bezierCurveTo(0, 0.80, 0, 0.52, 0, 0.42);
  shape.bezierCurveTo(0, 0.52, 0, 0.80, 0.24, 0.78);
  shape.bezierCurveTo(0.76, 0.72, 0.82, -0.08, 0, -0.58);
  const red = material(0xe72f43, { roughness: 0.24, metalness: 0.18, emissive: 0x7b0715, emissiveIntensity: 0.75 });
  const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.20, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }), red);
  heart.rotation.x = -Math.PI / 2;
  heart.position.y = 1.0;
  heart.scale.setScalar(0.82);
  group.add(heart);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), material(0xffffff, { emissive: 0xffdce2, emissiveIntensity: 1.3 }));
  shine.position.set(-0.24, 1.26, 0.14);
  group.add(shine);
  group.userData.spinParts = [heart];
  return group;
}

function createGenericPickup(type, texture) {
  const group = new THREE.Group();
  const colors = { weapon: 0xbf68e6, life: 0xe4587a };
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), material(colors[type], { emissive: colors[type], emissiveIntensity: 0.75, roughness: 0.2, metalness: 0.3 }));
  core.position.y = 1.0;
  group.add(core);
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  label.scale.set(0.82, 0.82, 1);
  label.position.set(0, 1.28, 0);
  group.add(label);
  group.userData.spinParts = [core];
  return group;
}

// Procedural textures: no external assets or network dependencies.
function seededNoise(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
}
function createSkyReflection() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#395d85'); sky.addColorStop(.38,'#9ec6e5');
  sky.addColorStop(.49,'#e1e0d0'); sky.addColorStop(.58,'#777d70'); sky.addColorStop(1,'#353c35');
  ctx.fillStyle = sky; ctx.fillRect(0,0,512,256);
  const sun = ctx.createRadialGradient(115,65,2,115,65,67);
  sun.addColorStop(0,'#ffffff'); sun.addColorStop(.12,'#fff7d6'); sun.addColorStop(1,'rgba(255,243,205,0)');
  ctx.fillStyle=sun; ctx.fillRect(0,0,512,256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
function makeTerrainTexture() {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'), noise=seededNoise(1837), image=ctx.createImageData(512,512);
  for(let y=0;y<512;y++) for(let x=0;x<512;x++){
    const i=(y*512+x)*4;
    const v=Math.max(110,Math.min(245,190+24*Math.sin(x*.055+Math.sin(y*.041)*2)+14*Math.sin(y*.083+x*.013)+(noise()-.5)*57));
    image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(3,1); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8;
  return tex;
}
function makeWaterTexture() {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'), noise=seededNoise(741), image=ctx.createImageData(512,512);
  for(let y=0;y<512;y++) for(let x=0;x<512;x++){
    const i=(y*512+x)*4;
    const w=Math.sin(y*.17+2.4*Math.sin(x*.043)+Math.sin(x*.11-y*.025))*.56+Math.sin(y*.29-x*.018+Math.sin(x*.061)*1.8)*.25;
    const ridge=Math.pow(Math.max(0,w),5);
    const v=Math.max(72,Math.min(244,159+w*23+ridge*82+(noise()-.5)*13));
    image.data[i]=v; image.data[i+1]=Math.min(255,v+8); image.data[i+2]=Math.min(255,v+13); image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(6,20);
  tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8;
  return tex;
}

function shadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,.56)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.52,
    metalness: options.metalness ?? 0.08,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    flatShading: false,
  });
}

function makeShadow(scaleX = 2.8, scaleZ = 1.2) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 }));
  sprite.scale.set(scaleX, scaleZ, 1);
  sprite.rotation.x = -Math.PI / 2;
  return sprite;
}

function makeAirfoil(span, chord, thickness) {
  const s = new THREE.Shape(), h = span / 2, c = chord / 2;
  s.moveTo(-h*.99, c*.25); s.quadraticCurveTo(-h*1.05,-c*.43,-h*.84,-c*.53);
  s.lineTo(-h*.25,-c*.95); s.lineTo(h*.25,-c*.95); s.lineTo(h*.84,-c*.53);
  s.quadraticCurveTo(h*1.05,-c*.43,h*.99,c*.25); s.lineTo(h*.75,c*.68);
  s.lineTo(-h*.75,c*.68); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:true,bevelThickness:.025,bevelSize:.035,bevelSegments:2,steps:1,curveSegments:10});
  geo.translate(0,0,-thickness/2); return geo;
}

function createPlaneModel(colors = { body: 0xe24a3f, trim: 0xffcf57 }, player = false) {
  const group = new THREE.Group();
  const bodyMat = material(colors.body, { roughness: 0.35, metalness: 0.54 });
  const trimMat = material(colors.trim, { roughness: 0.42 });
  const darkMat = material(0x172532, { roughness: 0.7 });
  const glassMat = material(player ? 0x406b83 : 0x536d7a, { roughness: 0.12, metalness: 0.24, emissive: 0x0c3144, emissiveIntensity: 0.18 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 2.8, 28, 3), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.y = 1.25;
  group.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.82, 28), trimMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 1.25, -1.78);
  group.add(nose);

  const wing = new THREE.Mesh(makeAirfoil(3.25, 0.72, 0.15), bodyMat);
  wing.rotation.x = Math.PI / 2;
  wing.position.set(0, 1.15, -0.16);
  group.add(wing);

  const wingStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.74), trimMat);
  wingStripeL.position.set(-1.05, 1.17, -0.16);
  group.add(wingStripeL);
  const wingStripeR = wingStripeL.clone();
  wingStripeR.position.x = 1.05;
  group.add(wingStripeR);

  const tailWing = new THREE.Mesh(makeAirfoil(1.55, 0.48, 0.10), bodyMat);
  tailWing.rotation.x = Math.PI / 2;
  tailWing.position.set(0, 1.18, 1.1);
  group.add(tailWing);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.75, 0.62), bodyMat);
  fin.position.set(0, 1.56, 1.05);
  group.add(fin);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.37, 28, 20), glassMat);
  canopy.scale.set(0.72, 0.52, 1.25);
  canopy.position.set(0, 1.55, -0.42);
  group.add(canopy);

  const propeller = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), darkMat);
  propeller.add(hub);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.13), darkMat);
  propeller.add(blade1);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.13), darkMat);
  propeller.add(blade2);
  propeller.position.set(0, 1.25, -2.18);
  group.add(propeller);

  const shadow = makeShadow(player ? 3.4 : 2.8, player ? 1.5 : 1.2);
  shadow.position.set(0, 0.10, 0.35);
  group.add(shadow);

  const detailing = new THREE.Group();
  const metal = material(0x8897a2,{roughness:.3,metalness:.65});
  const seam = material(0x303e44,{roughness:.72,metalness:.15});
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.36,.033,8,28),metal);
  ring.position.set(0,1.25,-1.38); detailing.add(ring);
  for(const side of [-1,1]){
    const aileron=new THREE.Mesh(new THREE.BoxGeometry(.78,.035,.085),seam);
    aileron.position.set(side*1.08,1.25,.07); detailing.add(aileron);
    for(let i=0;i<3;i++){
      const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.049,.056,.17,10),metal);
      exhaust.rotation.x=Math.PI/2; exhaust.position.set(side*.35,1.27,-.86+i*.2); detailing.add(exhaust);
    }
    const navColor=side<0?0xcf3030:0x39bd6f;
    const nav=new THREE.Mesh(new THREE.SphereGeometry(.058,12,8),material(navColor,{emissive:navColor,emissiveIntensity:.9}));
    nav.position.set(side*1.57,1.18,-.11); detailing.add(nav);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(.036,.025,.48),metal);
    frame.position.set(side*.155,1.73,-.42); detailing.add(frame);
  }
  group.add(detailing);
  group.userData.propeller = propeller;
  group.userData.materials = [bodyMat, trimMat, glassMat, metal, seam];
  return group;
}

function createHelicopter() {
  const group = new THREE.Group();
  const green = material(0x486f42, { roughness: 0.58 });
  const dark = material(0x172532, { roughness: 0.8 });
  const glass = material(0x62c8ea, { emissive: 0x123241, emissiveIntensity: 0.25, roughness: 0.18 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), green);
  body.scale.set(1.15, 0.72, 1.5);
  body.position.y = 1.15;
  group.add(body);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 16), glass);
  cockpit.scale.set(0.9, 0.72, 0.75);
  cockpit.position.set(0, 1.23, -0.65);
  group.add(cockpit);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.25), green);
  tail.position.set(0, 1.18, 1.45);
  group.add(tail);
  const rotor = new THREE.Group();
  const rotorA = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 0.13), dark);
  const rotorB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 3.6), dark);
  rotor.add(rotorA, rotorB);
  rotor.position.y = 1.92;
  group.add(rotor);
  const tailRotor = new THREE.Group();
  const trA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.12), dark);
  const trB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.05), dark);
  tailRotor.add(trA, trB);
  tailRotor.position.set(0.14, 1.25, 2.58);
  group.add(tailRotor);
  const shadow = makeShadow(2.4, 1.15);
  shadow.position.y = 0.10;
  group.add(shadow);
  const skidMat = material(0x3c4349,{roughness:.38,metalness:.56});
  for(const x of [-.48,.48]){
    const skid=new THREE.Mesh(new THREE.CylinderGeometry(.047,.047,1.65,12),skidMat);
    skid.rotation.x=Math.PI/2;skid.position.set(x,.48,.05);group.add(skid);
    for(const z of [-.46,.55]){
      const strut=new THREE.Mesh(new THREE.CylinderGeometry(.038,.038,.52,10),skidMat);
      strut.position.set(x,.69,z);strut.rotation.z=x>0?-.27:.27;group.add(strut);
    }
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,.42,16),skidMat);
  mast.position.y=1.72;group.add(mast);
  group.userData.rotor = rotor;
  group.userData.tailRotor = tailRotor;
  group.userData.materials = [green, glass];
  return group;
}

function createBoat() {
  const group = new THREE.Group();
  const hullMat = material(0xf0f3f4, { roughness: 0.36, metalness: 0.08 });
  const lowerMat = material(0x1f4f72, { roughness: 0.45, metalness: 0.12 });
  const redMat = material(0xd5443f, { roughness: 0.42 });
  const darkMat = material(0x142531, { roughness: 0.72 });
  const chromeMat = material(0xbccbd4, { roughness: 0.22, metalness: 0.7 });

  const outline = new THREE.Shape();
  outline.moveTo(0, -1.85);
  outline.lineTo(0.88, -0.82);
  outline.lineTo(0.72, 1.28);
  outline.quadraticCurveTo(0, 1.72, -0.72, 1.28);
  outline.lineTo(-0.88, -0.82);
  outline.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.34, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), hullMat);
  hull.rotation.x = -Math.PI / 2;
  hull.position.set(0, 0.18, 0.18);
  group.add(hull);

  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.32, 2.45), lowerMat);
  lowerHull.position.set(0, 0.22, 0.20);
  lowerHull.scale.x = 0.82;
  group.add(lowerHull);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.92), redMat);
  cabin.position.set(0, 0.78, 0.22);
  group.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.28, 0.08), darkMat);
  windshield.position.set(0, 0.85, -0.27);
  group.add(windshield);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.10, 1.02), chromeMat);
  roof.position.set(0, 1.10, 0.22);
  group.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8), chromeMat);
  mast.position.set(0, 1.50, 0.25);
  group.add(mast);
  const bowRail = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 6, 14, Math.PI), chromeMat);
  bowRail.rotation.x = Math.PI / 2;
  bowRail.position.set(0, 0.66, -1.03);
  group.add(bowRail);

  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xdaf7ff, transparent: true, opacity: 0.48, depthWrite: false });
  const wakeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 1.55), wakeMat);
  wakeL.position.set(-0.68, 0.05, 1.28);
  wakeL.rotation.y = -0.18;
  group.add(wakeL);
  const wakeR = wakeL.clone();
  wakeR.position.x = 0.68;
  wakeR.rotation.y = 0.18;
  group.add(wakeR);

  group.userData.materials = [hullMat, lowerMat, redMat];
  return group;
}

function createSubmarine() {
  const group = new THREE.Group();
  const hullMat = material(0x344957, { roughness: 0.38, metalness: 0.38 });
  const darkMat = material(0x172630, { roughness: 0.58, metalness: 0.28 });
  const accentMat = material(0x667b87, { roughness: 0.34, metalness: 0.48 });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.54, 2.45, 8, 14), hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.28;
  group.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.53, 0.72, 14), hullMat);
  bow.rotation.x = -Math.PI / 2;
  bow.position.set(0, 0.28, -1.92);
  group.add(bow);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.70, 12), darkMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.28, 1.86);
  group.add(tail);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.58, 0.72), accentMat);
  tower.position.set(0, 0.78, -0.05);
  group.add(tower);
  const scopeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 8), darkMat);
  scopeStem.position.set(0, 1.27, -0.02);
  group.add(scopeStem);
  const scopeTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.10), darkMat);
  scopeTop.position.set(0.15, 1.56, -0.02);
  group.add(scopeTop);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.52), accentMat);
  fin.position.set(0, 0.28, 1.45);
  group.add(fin);
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.74, 0.50), accentMat);
  rudder.position.set(0, 0.55, 1.52);
  group.add(rudder);
  const propeller = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), darkMat);
  propeller.add(hub);
  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.07, 0.12), darkMat);
  propeller.add(bladeA);
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.90, 0.12), darkMat);
  propeller.add(bladeB);
  propeller.position.set(0, 0.28, 2.28);
  group.add(propeller);

  group.userData.propeller = propeller;
  group.userData.materials = [hullMat, darkMat, accentMat];
  return group;
}

function createUfo() {
  const group = new THREE.Group();
  const metalMat = material(0xaab7c0, { roughness: 0.18, metalness: 0.82 });
  const glowMat = material(0x74edff, { emissive: 0x32c9e8, emissiveIntensity: 1.2, roughness: 0.1 });
  const disk = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 10), metalMat);
  disk.scale.y = 0.28;
  disk.position.y = 1.1;
  group.add(disk);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 8), glowMat);
  dome.scale.y = 0.58;
  dome.position.y = 1.34;
  group.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.09, 8, 20), glowMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.0;
  group.add(ring);
  const shadow = makeShadow(2.4, 1.15);
  shadow.position.y = 0.10;
  group.add(shadow);
  group.userData.materials = [metalMat, glowMat];
  return group;
}

function createTruck() {
  const group = new THREE.Group();
  const orange = material(0xe8892f, { roughness: 0.42, metalness: 0.12, emissive: 0x3a1602, emissiveIntensity: 0.12 });
  const white = material(0xf0f4f6, { roughness: 0.34, metalness: 0.16 });
  const dark = material(0x15232f, { roughness: 0.78 });
  const glass = material(0x66b8d7, { roughness: 0.12, metalness: 0.34, emissive: 0x103e55, emissiveIntensity: 0.22 });
  const chrome = material(0xb8c3ca, { roughness: 0.24, metalness: 0.78 });
  const headlight = material(0xfff1a6, { emissive: 0xffc843, emissiveIntensity: 2.3, roughness: 0.08 });
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.92, 1.06), orange);
  cargo.position.set(-0.50, 0.84, 0);
  group.add(cargo);
  for (const x of [-1.18, -0.78, -0.38, 0.02]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.98, 1.10), chrome);
    rib.position.set(x, 0.85, 0);
    group.add(rib);
  }
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 1.02), white);
  cab.position.set(0.94, 0.81, 0);
  group.add(cab);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.40, 0.76), glass);
  windshield.position.set(1.42, 0.96, 0);
  group.add(windshield);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.30, 0.64), chrome);
  grille.position.set(1.43, 0.58, 0);
  group.add(grille);
  for (const z of [-0.34, 0.34]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), headlight);
    lamp.position.set(1.47, 0.72, z);
    group.add(lamp);
  }
  const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.20, 12);
  for (const x of [-0.95, -0.15, 0.88]) {
    for (const z of [-0.55, 0.55]) {
      const wheel = new THREE.Mesh(wheelGeo, dark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.35, z);
      group.add(wheel);
    }
  }
  const shadow = makeShadow(1.9, 0.85);
  shadow.position.y = 0.08;
  group.add(shadow);
  group.userData.materials = [orange, white, glass, chrome, headlight];
  return group;
}

function createBridge() {
  const group = new THREE.Group();
  const span = new THREE.Group();
  group.add(span);
  const deckMat = material(0x737c83, { roughness: 0.62, metalness: 0.16 });
  const railMat = material(0xb4c0c7, { roughness: 0.5, metalness: 0.35 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1, 0.28, 1.7), deckMat);
  deck.position.y = 0.48;
  span.add(deck);
  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.18, 0.12), railMat);
  rail1.position.set(0, 0.82, -0.78);
  span.add(rail1);
  const rail2 = rail1.clone();
  rail2.position.z = 0.78;
  span.add(rail2);
  const supports = new THREE.Group();
  for (let i = -5; i <= 5; i += 1) {
    const support = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.22), railMat);
    support.position.set(i, -0.1, 0);
    supports.add(support);
  }
  span.add(supports);
  group.userData.span = span;
  group.userData.deck = deck;
  group.userData.rails = [rail1, rail2];
  return group;
}

function createBoss() {
  const group = createPlaneModel({ body: 0x7d858d, trim: 0xb43f3f }, false);
  group.scale.set(2.6, 2.1, 2.6);
  const engineMat = material(0x26343f, { roughness: 0.5, metalness: 0.22 });
  for (const x of [-1.2, 1.2]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 1.25, 10), engineMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(x, 1.1, -0.15);
    group.add(nacelle);
  }
  group.userData.materials.push(engineMat);
  return group;
}

function setFlash(object, active) {
  if (!object) return;
  const seen = new Set();
  const apply = (mat) => {
    if (!mat || seen.has(mat)) return;
    seen.add(mat);
    if (mat.emissive && typeof mat.emissive.set === 'function') {
      mat.emissive.set(active ? 0xffffff : 0x000000);
      if ('emissiveIntensity' in mat) mat.emissiveIntensity = active ? 1.4 : 0;
    }
  };
  for (const mat of object.userData?.materials ?? []) apply(mat);
  object.traverse?.((child) => {
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of materials) apply(mat);
  });
}
class Game {
  constructor() {
    this.host = document.querySelector('#game');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.03;
    this.host.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ed8ee);
    this.scene.fog = new THREE.Fog(0x8fcbe1, 42, 112);
    this.scene.environment = createSkyReflection();
    this.scene.environmentIntensity = 0.65;

    this.camera = new THREE.OrthographicCamera(-10, 10, 15, -15, 0.1, 180);
    this.camera.position.set(0, 19.5, 21.5);
    this.camera.lookAt(0, 0, -5);

    const hemi = new THREE.HemisphereLight(0xc8e5f9, 0x4e463b, 1.48);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff1cf, 3.4);
    this.sun.position.set(-10, 23, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 3;
    this.sun.shadow.camera.left = -22;
    this.sun.shadow.camera.right = 22;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -24;
    this.scene.add(this.sun);

    this.audio = new RetroAudio();
    this.ui = new UI(this);
    this.clock = new THREE.Clock();
    this.keys = new Set();
    this.mouseControl = { active: false, x: 0, z: PLAYER_Z };
    this.mouseRaycaster = new THREE.Raycaster();
    this.mousePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.mousePoint = new THREE.Vector3();
    this.firing = false;
    this.running = false;
    this.paused = false;
    this.record = Number(localStorage.getItem('sky-river-run-3d-record') || 0);
    document.querySelector('#recordText').textContent = this.record ? `Recorde: ${this.record}` : '';

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.effectRoot = new THREE.Group();
    this.scene.add(this.effectRoot);

    this.waterTexture = makeWaterTexture();
    const waterMaterial = new THREE.MeshStandardMaterial({
      map: this.waterTexture,
      color: 0x9fe5ff,
      bumpMap: this.waterTexture,
      bumpScale: 0.18,
      roughness: 0.29,
      metalness: 0.22,
      transparent: false,
    });
    this.waterMaterial = waterMaterial;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF * 2, 170), waterMaterial);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(0, 0, -45);
    this.water.receiveShadow = true;
    this.scene.add(this.water);

    this.groundMaterial = material(0x617748, { roughness: 0.93 });
    this.groundMaterial.map = makeTerrainTexture();
    this.groundMaterial.bumpMap = this.groundMaterial.map;
    this.groundMaterial.bumpScale = 0.18;
    this.groundSideMaterial = material(0x246c34, { roughness: 0.86 });
    this.treeTrunkMaterial = material(0x78543a, { roughness: 0.9 });
    this.treeLeafMaterials = [material(0x227c39, { roughness: 0.9 }), material(0x31944a, { roughness: 0.9 }), material(0x186a31, { roughness: 0.9 })];

    this.trackSegments = [];
    this.futureCenter = 0;
    this.futureWidth = 38;
    this.makeTrack();

    this.playerObject = createPlaneModel({ body: 0x496473, trim: 0xc9a15d }, true);
    this.playerObject.position.set(0, 0, PLAYER_Z);
    this.scene.add(this.playerObject);
    this.player = {
      x: 0,
      targetX: 0,
      z: PLAYER_Z,
      targetZ: PLAYER_Z,
      fuel: 100,
      damage: 0,
      lives: 3,
      shield: 0,
      bombs: 0,
      weapon: 1,
      invulnerable: 0,
      damageCooldown: 0,
      respawnTimer: 0,
    };

    this.enemyPlanePrototype = createPlaneModel({ body: 0x6f483e, trim: 0xc9c4a0 }, false);
    this.helicopterPrototype = createHelicopter();
    this.boatPrototype = createBoat();
    this.submarinePrototype = createSubmarine();
    this.ufoPrototype = createUfo();
    this.birdPrototype = createBird();
    this.truckPrototype = createTruck();
    this.bossPrototype = createBoss();
    for (const model of [this.playerObject, this.enemyPlanePrototype, this.helicopterPrototype, this.boatPrototype, this.submarinePrototype, this.ufoPrototype, this.birdPrototype, this.truckPrototype, this.bossPrototype]) {
      model.traverse(part => { if (part.isMesh && !part.material?.transparent) { part.castShadow = true; part.receiveShadow = true; } });
    }

    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 22, 14),
      new THREE.MeshBasicMaterial({ color: 0x60d9ff, transparent: true, opacity: 0.20, wireframe: false, depthWrite: false, side: THREE.DoubleSide })
    );
    this.shieldBubble.position.y = 1.15;
    this.shieldBubble.visible = false;
    this.playerObject.add(this.shieldBubble);

    this.biome = 'forest';
    this.weatherMode = 'clear';
    this.weatherOverlay = document.querySelector('#weatherOverlay');
    this.desertWind = 0;
    this.desertWindTarget = 0;
    this.desertWindTimer = 0;
    this.createWeatherSystem();

    this.playerBullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.items = [];
    this.bridges = [];
    this.clouds = [];
    this.coinRowTimer = 10;
    this.birdSpawnTimer = 2.5;
    this.crossingSpawnTimer = 3.2;
    this.explosions = [];
    this.boss = null;
    this.ufoKills = 0;
    this.bossKills = 0;
    this.starUpgradeActive = false;
    this.truckUpgradeEarned = false;
    this.birdUpgradeEarned = false;
    this.birdRewardStage = 0;
    this.lifeSpawnedStage = 0;
    this.stageItemPlan = [];
    this.stageItemCursor = 0;
    this.stageUfoPlan = [];
    this.stageUfoCursor = 0;

    this.bulletGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.75, 8);
    this.bulletGeometry.rotateX(Math.PI / 2);
    this.enemyBulletGeometry = new THREE.SphereGeometry(0.13, 8, 6);
    this.explosionParticleGeometry = new THREE.SphereGeometry(0.16, 6, 4);
    this.cloudSphereGeometry = new THREE.SphereGeometry(1, 10, 7);
    this.playerBulletMaterials = [
      material(0xfff3a0, { emissive: 0xff4b32, emissiveIntensity: 1.5, roughness: 0.12 }),
      material(0xffffff, { emissive: 0xffb139, emissiveIntensity: 1.7, roughness: 0.08 }),
      material(0xffffff, { emissive: 0x35dfff, emissiveIntensity: 2.0, roughness: 0.05 }),
    ];
    this.enemyBulletMaterial = material(0xff5c42, { emissive: 0xff2600, emissiveIntensity: 1.8, roughness: 0.08 });

    this.itemTypes = {
      fuel: { label: 'FUEL', color: '#ef5e4f', message: 'COMBUSTÍVEL' },
      shield: { label: 'S', color: '#50b8ec', message: 'ESCUDO' },
      repair: { label: '🔧', color: '#65c85d', message: 'REPARO' },
      bomb: { label: 'B', color: '#6b70df', message: 'BOMBA' },
      coin: { label: '$', color: '#e3b832', message: '+100' },
      weapon: { label: 'W', color: '#bf68e6', message: 'UPGRADE' },
      life: { label: '♥', color: '#e72f43', message: 'VIDA EXTRA' },
      star: { label: '★', color: '#ffd84d', message: 'SUPER ESTRELA' },
    };
    this.itemTextures = {};
    for (const [type, def] of Object.entries(this.itemTypes)) this.itemTextures[type] = makeLabelTexture(def.label, def.color);

    this.bindControls();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(() => this.loop());
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  resize() {
    const aspect = innerWidth / Math.max(1, innerHeight);
    const viewHeight = Math.max(29, 42 / aspect);
    this.camera.top = viewHeight / 2;
    this.camera.bottom = -viewHeight / 2;
    this.camera.left = -viewHeight * aspect / 2;
    this.camera.right = viewHeight * aspect / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    this.renderer.setSize(innerWidth, innerHeight);
  }

  bindControls() {
    const clearInput = () => {
      this.keys.clear();
      this.firing = false;
      this.mouseControl.active = false;
    };
    addEventListener('keydown', event => {
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(event.code)) event.preventDefault();
      this.keys.add(event.code);
      if (event.code === 'Space') this.firing = true;
      if (event.code === 'KeyB' && !event.repeat) this.useBomb();
      if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) this.togglePause();
    });
    addEventListener('keyup', event => {
      this.keys.delete(event.code);
      if (event.code === 'Space') this.firing = false;
    });
    addEventListener('blur', clearInput);
    document.querySelector('#playButton').onclick = () => { clearInput(); this.start(); };
    document.querySelector('#restartButton').onclick = () => { clearInput(); this.start(); };
    document.querySelector('#pauseButton').onclick = () => { clearInput(); this.togglePause(); };
    document.querySelector('#resumeButton').onclick = () => { clearInput(); this.togglePause(false); };
    document.querySelector('#fullscreenButton').onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
      else document.documentElement.requestFullscreen?.()?.catch?.(() => {});
    };
    document.querySelector('#soundButton').onclick = event => {
      this.audio.muted = !this.audio.muted;
      event.currentTarget.textContent = this.audio.muted ? '🔇' : '🔊';
      if (this.audio.muted) {
        this.audio.stopEngine();
        this.audio.stopMusic();
        window.speechSynthesis?.cancel?.();
      } else if (this.running && !this.paused) {
        this.audio.startEngine();
        this.audio.startMusic();
      }
    };
    const canvas = this.renderer.domElement;
    canvas.style.cursor = 'crosshair';
    const aim = event => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      if (!this.running || this.paused) return;
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      this.mouseRaycaster.setFromCamera(ndc, this.camera);
      if (this.mouseRaycaster.ray.intersectPlane(this.mousePlane, this.mousePoint)) {
        this.mouseControl.active = true;
        this.mouseControl.x = this.mousePoint.x;
        this.mouseControl.z = clamp(this.mousePoint.z, -15.5, 12.2);
      }
    };
    canvas.addEventListener('pointermove', aim);
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      aim(event);
      if (event.button === 0 && this.running && !this.paused) this.firing = true;
      if (event.button === 2) event.preventDefault();
    });
    addEventListener('pointerup', event => { if (event.button === 0) this.firing = false; });
    canvas.addEventListener('pointerleave', () => { this.firing = false; });
    canvas.addEventListener('contextmenu', event => { event.preventDefault(); this.useBomb(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearInput();
        if (this.running && !this.paused) this.togglePause(true);
      }
    });
  }

  createWeatherSystem() {
    const count = 380;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = rand(-30, 30);
      positions[i * 3 + 1] = rand(2, 20);
      positions[i * 3 + 2] = rand(-80, 24);
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const weatherMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.76, depthWrite: false });
    this.weatherPoints = new THREE.Points(geometry, weatherMaterial);
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);
  }

  applyStageTheme() {
    const themes = [
      { name: 'FLORESTA', biome: 'forest', ground: 0x647d46, side: 0x807358, leaves: [0x335835, 0x49713c, 0x284d39], sky: 0x9ed8ee, fog: 0x8fcbe1, water: 0x588d91, sun: 3.4, weather: 'clear', fogNear: 42, fogFar: 112 },
      { name: 'DESERTO · VENTOS LATERAIS', biome: 'desert', ground: 0xd3a657, side: 0x9c7035, leaves: [0x77913d, 0x8a7838, 0x627735], sky: 0xf1c68d, fog: 0xe7b477, water: 0x548d8a, sun: 4.0, weather: 'desert', fogNear: 38, fogFar: 105 },
      { name: 'NEVE INTENSA', biome: 'snow', ground: 0xe9f4f7, side: 0xa9c4cd, leaves: [0xbfdce2, 0xd7eaee, 0x9ebdc7], sky: 0xc8e6f2, fog: 0xc5dfe9, water: 0x7899aa, sun: 2.2, weather: 'snow', fogNear: 20, fogFar: 58 },
      { name: 'TEMPESTADE', biome: 'rain', ground: 0x2f6945, side: 0x183f31, leaves: [0x1f5636, 0x2a6740, 0x183f2b], sky: 0x486676, fog: 0x506c79, water: 0x36576b, sun: 1.2, weather: 'rain', fogNear: 25, fogFar: 72 },
      { name: 'NEBLINA · BANCOS LOCALIZADOS', biome: 'fog', ground: 0x607665, side: 0x35483d, leaves: [0x506b58, 0x637b68, 0x425a4a], sky: 0xaebfc2, fog: 0xb8c5c3, water: 0x648388, sun: 1.75, weather: 'fog', fogNear: 18, fogFar: 70 },
    ];
    const theme = themes[(this.stage - 1) % themes.length];
    this.biome = theme.biome;
    this.weatherMode = theme.weather;
    this.groundMaterial.color.setHex(theme.ground);
    this.groundSideMaterial.color.setHex(theme.side);
    this.treeLeafMaterials.forEach((mat, index) => mat.color.setHex(theme.leaves[index % theme.leaves.length]));
    this.scene.background.setHex(theme.sky);
    this.scene.fog.color.setHex(theme.fog);
    this.scene.fog.near = theme.fogNear;
    this.scene.fog.far = theme.fogFar;
    this.waterMaterial.color.setHex(theme.water);
    this.sun.intensity = theme.sun;
    this.weatherPoints.visible = theme.weather === 'snow' || theme.weather === 'rain';
    this.weatherPoints.material.color.setHex(theme.weather === 'snow' ? 0xffffff : 0xb9e5ff);
    this.weatherPoints.material.size = theme.weather === 'snow' ? 0.20 : 0.09;
    this.weatherPoints.material.opacity = theme.weather === 'snow' ? 0.92 : 0.72;
    this.weatherOverlay.className = `weather-overlay weather-${theme.weather}`;
    this.desertWindTimer = 0;
    this.desertWind = 0;
    this.desertWindTarget = 0;
    this.audio.setStage(this.stage);
    this.ui.stage(`FASE ${this.stage} · ${theme.name}`);
    for (const segment of this.trackSegments) this.configureSegment(segment, segment.center, segment.width);
    if (theme.weather === 'rain' || theme.weather === 'fog') this.cloudSpawnTimer = Math.min(this.cloudSpawnTimer, 2.2);
  }

  updateWeather(dt) {
    if (this.weatherMode === 'desert') {
      this.desertWindTimer -= dt;
      if (this.desertWindTimer <= 0) {
        this.desertWindTimer = rand(2.4, 4.8);
        this.desertWindTarget = (Math.random() < 0.5 ? -1 : 1) * rand(2.2, 4.2);
      }
      this.desertWind = lerp(this.desertWind, this.desertWindTarget, Math.min(1, dt * 0.9));
    } else {
      this.desertWind = lerp(this.desertWind, 0, Math.min(1, dt * 2.2));
    }
    if (!this.weatherPoints.visible) return;
    const positions = this.weatherPoints.geometry.attributes.position.array;
    const snow = this.weatherMode === 'snow';
    const fall = snow ? 5.8 : 20;
    const drift = snow ? 1.7 : -8.5;
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] += drift * dt;
      positions[i + 1] -= fall * dt;
      positions[i + 2] += (snow ? 2.8 : 7.0) * dt;
      if (positions[i + 1] < 0 || positions[i + 2] > 26 || positions[i] < -34 || positions[i] > 34) {
        positions[i] = rand(-30, 30);
        positions[i + 1] = rand(14, 22);
        positions[i + 2] = rand(-82, -8);
      }
    }
    this.weatherPoints.geometry.attributes.position.needsUpdate = true;
  }

  resetStageSpawnPlan() {
    this.stageItemPlan = [
      { time: 4.0, type: 'bomb' },
      { time: 11.0, type: 'fuel' },
      { time: 17.0, type: 'bomb' },
      { time: 23.0, type: 'life' },
      { time: 29.0, type: 'repair' },
      { time: 36.0, type: 'bomb' },
    ];
    this.stageItemCursor = 0;
    this.stageUfoPlan = [2.5, 8.5, 14.5, 21.5, 28.5, 35.0];
    this.stageUfoCursor = 0;
    this.lifeSpawnedStage = 0;
  }

  updateGuaranteedSpawns() {
    while (!this.boss && this.stageItemCursor < this.stageItemPlan.length && this.stageTime >= this.stageItemPlan[this.stageItemCursor].time) {
      const entry = this.stageItemPlan[this.stageItemCursor++];
      if (entry.type === 'life') {
        if (this.lifeSpawnedStage !== this.stage) {
          this.spawnItem(null, -38, 'life');
          this.lifeSpawnedStage = this.stage;
        }
      } else {
        this.spawnItem(null, -38, entry.type);
      }
    }
    while (!this.boss && this.stageUfoCursor < this.stageUfoPlan.length && this.stageTime >= this.stageUfoPlan[this.stageUfoCursor]) {
      this.stageUfoCursor += 1;
      if (this.enemies.filter(enemy => enemy.type === 'ufo' && !enemy.dead).length < 2) this.spawnEnemy('ufo');
    }
  }

  makeTree() {
    const group = new THREE.Group();
    this.treeGeo ??= { trunk:new THREE.CylinderGeometry(.075,.15,1.45,9), crown:new THREE.IcosahedronGeometry(.68,1) };
    const trunk=new THREE.Mesh(this.treeGeo.trunk,this.treeTrunkMaterial);
    trunk.position.y=.85;trunk.castShadow=true;group.add(trunk);
    const treeSize=rand(.8,1.18);
    for(let i=0;i<4;i++){
      const crown=new THREE.Mesh(this.treeGeo.crown,this.treeLeafMaterials[i%this.treeLeafMaterials.length]);
      const a=i*2.4;
      crown.position.set(Math.cos(a)*.22,1.5+i*.23,Math.sin(a)*.22);
      crown.scale.set(treeSize*(1-i*.12),treeSize*(.85-i*.09),treeSize*(1-i*.12));
      crown.castShadow=true;crown.receiveShadow=true;group.add(crown);
    }
    return group;
  }

  makeTrackSegment(z, center, width) {
    const group = new THREE.Group();
    group.position.z = z;
    this.world.add(group);
    const left = new THREE.Mesh(new THREE.BoxGeometry(1, 0.78, TRACK_SPACING + 0.5), this.groundMaterial);
    const right = new THREE.Mesh(new THREE.BoxGeometry(1, 0.78, TRACK_SPACING + 0.5), this.groundMaterial);
    left.receiveShadow = right.receiveShadow = true;
    left.castShadow = right.castShadow = false;
    group.add(left, right);
    const trees = [];
    for (let i = 0; i < 3; i += 1) {
      const tree = this.makeTree();
      group.add(tree);
      trees.push(tree);
    }
    this.bankGeometry ??= new THREE.BoxGeometry(.52,.095,TRACK_SPACING+.05);
    this.rockGeometry ??= new THREE.IcosahedronGeometry(.36,1);
    this.rockMaterial ??= material(0x6c7168,{roughness:.96});
    const banks=[], rocks=[];
    for(const side of [-1,1]){
      const bank=new THREE.Mesh(this.bankGeometry,this.groundSideMaterial);bank.receiveShadow=true;group.add(bank);banks.push({mesh:bank,side});
      for(let i=0;i<3;i++){
        const rock=new THREE.Mesh(this.rockGeometry,this.rockMaterial); rock.castShadow=true;rock.receiveShadow=true;
        group.add(rock);rocks.push({mesh:rock,side});
      }
    }
    const segment = { group, left, right, trees, banks, rocks, center, width };
    this.configureSegment(segment, center, width);
    return segment;
  }

  configureSegment(segment, center, width) {
    segment.center = center;
    segment.width = width;
    const leftBound = center - width / 2;
    const rightBound = center + width / 2;
    const leftWidth = Math.max(0.2, WORLD_HALF + leftBound);
    const rightWidth = Math.max(0.2, WORLD_HALF - rightBound);
    segment.left.scale.x = leftWidth;
    segment.left.position.set((-WORLD_HALF + leftBound) / 2, 0.39, 0);
    segment.right.scale.x = rightWidth;
    segment.right.position.set((rightBound + WORLD_HALF) / 2, 0.39, 0);
    segment.banks.forEach(({mesh,side})=>{
      const edge=side<0?leftBound:rightBound;
      mesh.position.set(edge+side*.28,.81,0);
    });
    segment.rocks.forEach(({mesh,side})=>{
      const edge=side<0?leftBound:rightBound;
      mesh.position.set(edge+side*rand(.85,5.2),.85,rand(-2.25,2.25));
      mesh.scale.set(rand(.7,1.7),rand(.45,1.2),rand(.7,1.6));
      mesh.rotation.y=rand(0,Math.PI*2);mesh.visible=Math.random()>.22;
    });
    segment.trees.forEach((tree, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const boundary = side < 0 ? leftBound : rightBound;
      const visibilityChance = this.biome === 'desert' ? 0.18 : this.biome === 'snow' ? 0.72 : 0.85;
      tree.visible = Math.random() < visibilityChance;
      tree.position.set(boundary + side * rand(1.0, 5.8), 0, rand(-TRACK_SPACING * 0.42, TRACK_SPACING * 0.42));
      tree.scale.setScalar(rand(0.78, 1.28));
    });
  }

  makeTrack() {
    let center = 0;
    let width = 38;
    for (let i = 0; i < TRACK_COUNT; i += 1) {
      const z = 18 - i * TRACK_SPACING;
      center = clamp(center + rand(-0.78, 0.78), -8.0, 8.0);
      width = clamp(width + rand(-1.3, 1.3), 25, 48);
      this.trackSegments.push(this.makeTrackSegment(z, center, width));
    }
  }

  riverAt(z) {
    let nearest = this.trackSegments[0];
    let distance = Infinity;
    for (const segment of this.trackSegments) {
      const d = Math.abs(segment.group.position.z - z);
      if (d < distance) {
        distance = d;
        nearest = segment;
      }
    }
    return { center: nearest.center, width: nearest.width, left: nearest.center - nearest.width / 2, right: nearest.center + nearest.width / 2 };
  }

  recycleTrack() {
    for (const segment of this.trackSegments) {
      if (segment.group.position.z <= 22) continue;
      let farthest = this.trackSegments[0];
      for (const candidate of this.trackSegments) if (candidate.group.position.z < farthest.group.position.z) farthest = candidate;
      segment.group.position.z = farthest.group.position.z - TRACK_SPACING;
      const targetBias = Math.sin((this.stage + this.time * 0.012) * 1.7) * 0.4;
      const nextCenter = clamp(farthest.center + rand(-1.15, 1.15) + targetBias, -8.5, 8.5);
      const narrowingChance = Math.random() < 0.24 ? rand(-5.0, -1.4) : rand(-1.8, 1.8);
      const nextWidth = clamp(farthest.width + narrowingChance, 24, 49);
      this.configureSegment(segment, nextCenter, nextWidth);
    }
  }
  cloneRenderable(prototype) {
    const clone = prototype.clone(true);
    const materials = [];
    clone.traverse(child => {
      if (!child.isMesh) return;
      child.castShadow = false;
      child.receiveShadow = false;
      if (Array.isArray(child.material)) child.material = child.material.map(mat => mat.clone());
      else child.material = child.material.clone();
      if (Array.isArray(child.material)) materials.push(...child.material);
      else materials.push(child.material);
    });
    clone.userData = { ...clone.userData, materials };
    let rotor = null;
    let tailRotor = null;
    let propeller = null;
    clone.traverse(child => {
      if (!child.isGroup) return;
      if (child.children.length === 3 && child.position.z < -1.5) propeller = child;
    });
    if (prototype.userData.rotor) {
      rotor = clone.children.find(child => child.isGroup && child.position.y > 1.7) ?? null;
      tailRotor = clone.children.find(child => child.isGroup && child.position.z > 2.2) ?? null;
    }
    clone.userData.rotor = rotor;
    clone.userData.tailRotor = tailRotor;
    clone.userData.propeller = propeller;
    clone.userData.leftWing = clone.getObjectByName('leftWing');
    clone.userData.rightWing = clone.getObjectByName('rightWing');
    return clone;
  }

  clearEntities() {
    for (const list of [this.enemies, this.items, this.playerBullets, this.enemyBullets, this.bridges, this.clouds, this.explosions]) {
      for (const entity of list) {
        const root = entity.root ?? entity.mesh ?? entity.group;
        if (root?.parent) root.parent.remove(root);
      }
      list.length = 0;
    }
    if (this.boss?.root?.parent) this.boss.root.parent.remove(this.boss.root);
    this.boss = null;
  }

  start() {
    this.clearEntities();
    this.running = true;
    this.paused = false;
    this.time = 0;
    this.stage = 1;
    this.stageTime = 0;
    this.score = 0;
    this.fireTimer = 0;
    this.enemySpawnTimer = 0.7;
    this.itemSpawnTimer = 2.5;
    this.bridgeSpawnTimer = 8;
    this.cloudSpawnTimer = 6;
    this.coinRowTimer = 9;
    this.birdSpawnTimer = 2.2;
    this.crossingSpawnTimer = 3.4;
    this.bossSpawned = false;
    this.shake = 0;
    this.ufoKills = 0;
    this.bossKills = 0;
    this.starUpgradeActive = false;
    this.truckUpgradeEarned = false;
    this.birdUpgradeEarned = false;
    this.birdRewardStage = 0;
    this.lifeSpawnedStage = 0;
    this.resetStageSpawnPlan();
    this.mouseControl.active = false;
    this.playerObject.scale.setScalar(1);
    if (this.playerObject.userData.superGuns) {
      for (const gun of this.playerObject.userData.superGuns) gun.parent?.remove(gun);
      delete this.playerObject.userData.superGuns;
    }
    Object.assign(this.player, {
      x: 0,
      targetX: 0,
      z: PLAYER_Z,
      targetZ: PLAYER_Z,
      fuel: 100,
      damage: 0,
      lives: 3,
      shield: 0,
      bombs: 0,
      weapon: 1,
      invulnerable: 0,
      damageCooldown: 0,
      respawnTimer: 0,
    });
    this.playerObject.position.set(0, 0, PLAYER_Z);
    this.playerObject.rotation.set(0, 0, 0);
    this.playerObject.visible = true;
    this.ui.start();
    this.applyStageTheme();
    this.ui.update();
    this.audio.startEngine();
    this.audio.startMusic();
    this.clock.getDelta();
  }

  togglePause(forcePause) {
    if (!this.running) return;
    this.paused = typeof forcePause === 'boolean' ? forcePause : !this.paused;
    this.ui.paused(this.paused);
    if (this.paused) {
      this.audio.stopEngine();
      this.audio.stopMusic();
    } else {
      this.audio.startEngine();
      this.audio.startMusic();
      this.clock.getDelta();
    }
  }

  spawnPlayerBullet(xOffset, zOffset, level) {
    const damage = Math.min(4, 1 + Math.floor((level - 1) / 2));
    const materialIndex = level >= 4 ? 2 : level >= 2 ? 1 : 0;
    const mesh = new THREE.Mesh(this.bulletGeometry, this.playerBulletMaterials[materialIndex]);
    mesh.scale.setScalar(level >= 5 ? 1.75 : level >= 3 ? 1.3 : 1);
    mesh.position.set(this.player.x + xOffset, 1.25, this.player.z - 1.4 + zOffset);
    mesh.castShadow = false;
    this.scene.add(mesh);
    this.playerBullets.push({ mesh, damage, speed: 23 + level * 0.8, dead: false });
  }

  firePlayer() {
    const level = this.player.weapon;
    const patterns = {
      1: [[0, 0]],
      2: [[-0.38, 0], [0.38, 0]],
      3: [[-0.55, 0], [0, -0.08], [0.55, 0]],
      4: [[-0.68, 0], [-0.22, -0.1], [0.22, -0.1], [0.68, 0]],
      5: [[-0.8, 0], [-0.4, -0.08], [0, -0.16], [0.4, -0.08], [0.8, 0]],
      6: [[-1.38, 0.05], [-0.92, -0.02], [-0.46, -0.10], [0, -0.20], [0.46, -0.10], [0.92, -0.02], [1.38, 0.05]],
    };
    for (const [x, z] of patterns[level] ?? patterns[6]) this.spawnPlayerBullet(x, z, level);
    this.audio.shot(level);
  }

  spawnEnemyBullet(x, z, velocityX, velocityZ, scale = 1, damageOverride = null) {
    const mesh = new THREE.Mesh(this.enemyBulletGeometry, this.enemyBulletMaterial);
    mesh.scale.setScalar(scale);
    mesh.position.set(x, 1.1, z);
    this.scene.add(mesh);
    this.enemyBullets.push({ mesh, vx: velocityX, vz: velocityZ, damage: damageOverride ?? (12 + scale * 3), dead: false });
  }

  spawnEnemy(type = null) {
    if (this.boss) return;
    let z = rand(-70, -48);
    const river = this.riverAt(z);
    const roll = Math.random();
    const chosen = type ?? (roll < 0.25 ? 'plane' : roll < 0.43 ? 'helicopter' : roll < 0.63 ? 'boat' : roll < 0.78 ? 'submarine' : roll < 0.88 ? 'bird' : 'ufo');
    if (chosen === 'bird' || chosen === 'helicopter') {
      const upperCrossingChance = 0.76;
      z = Math.random() < upperCrossingChance ? rand(-25, -11) : rand(-9, 1.5);
    }
    if (chosen === 'ufo') z = rand(-30, -18);
    let root;
    let hp;
    let radius;
    let points;
    let altitude = 0;
    let crossing = false;
    let crossDirection = Math.random() < 0.5 ? -1 : 1;
    if (chosen === 'plane') {
      root = this.cloneRenderable(this.enemyPlanePrototype);
      hp = 2 + Math.floor(this.stage * 0.35);
      radius = 0.85;
      points = 90;
    } else if (chosen === 'helicopter') {
      root = this.cloneRenderable(this.helicopterPrototype);
      hp = 6 * Math.min(4, Math.max(1, this.player.weapon));
      radius = 0.9;
      points = 500;
      crossing = true;
      root.position.x = crossDirection > 0 ? -WORLD_HALF - 5 : WORLD_HALF + 5;
      root.rotation.y = crossDirection > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.scale.setScalar(1.18);
    } else if (chosen === 'boat') {
      root = this.cloneRenderable(this.boatPrototype);
      hp = 3 + Math.floor(this.stage * 0.35);
      radius = 0.9;
      points = 120;
      root.position.x = crossDirection > 0 ? river.left + 1.4 : river.right - 1.4;
      root.rotation.y = crossDirection > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.scale.setScalar(1.22);
    } else if (chosen === 'submarine') {
      root = this.cloneRenderable(this.submarinePrototype);
      hp = 5 + Math.floor(this.stage * 0.5);
      radius = 0.88;
      points = 230;
      root.position.y = -0.22;
      root.scale.set(1.20, 0.35, 1.20);
    } else if (chosen === 'bird') {
      root = this.cloneRenderable(this.birdPrototype);
      hp = 1;
      radius = 0.82;
      points = 100;
      crossing = true;
      root.position.x = crossDirection > 0 ? -WORLD_HALF - 3 : WORLD_HALF + 3;
      root.rotation.y = crossDirection > 0 ? -Math.PI / 2 : Math.PI / 2;
      altitude = 1;
      root.scale.setScalar(1.78);
    } else {
      root = this.cloneRenderable(this.ufoPrototype);
      hp = 7 + this.stage;
      radius = 0.9;
      points = 800;
    }
    if (!crossing && chosen !== 'boat') root.position.x = rand(river.left + 1.4, river.right - 1.4);
    root.position.z = z;
    if (!crossing && chosen !== 'boat') root.rotation.y = Math.PI;
    this.scene.add(root);
    if (chosen === 'bird') this.audio.bird();
    this.enemies.push({
      type: chosen,
      root,
      hp,
      maxHp: hp,
      radius,
      points,
      phase: rand(0, Math.PI * 2),
      lateral: rand(-0.7, 0.7),
      crossDirection,
      crossing,
      crossSpeed: chosen === 'bird' ? rand(12.5, 16.0) : chosen === 'helicopter' ? rand(5.8, 8.0) : rand(2.6, 4.0),
      shootTimer: chosen === 'bird' ? 999 : rand(1.3, 3.1),
      emergeTimer: chosen === 'submarine' ? rand(1.4, 3.4) : 0,
      emerged: chosen !== 'submarine',
      flash: 0,
      dead: false,
      altitude,
    });
  }

  makeItemRoot(type) {
    let group;
    if (type === 'fuel') group = createFuelCan();
    else if (type === 'repair') group = createWrench();
    else if (type === 'shield') group = createShieldPickup();
    else if (type === 'coin') group = createCoin();
    else if (type === 'bomb') group = createBombPickup();
    else if (type === 'life') group = createHeartPickup();
    else {
      group = createGenericPickup(type, this.itemTextures[type]);
      if (type === 'star') {
        group.scale.setScalar(1.55);
        const glow = new THREE.PointLight(0xffd84d, 5.5, 8, 2);
        glow.position.y = 1.2;
        group.add(glow);
      }
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(type === 'coin' ? 0.57 : 0.70, 0.045, 8, 24),
      material(0xe8fbff, { emissive: 0x86e6ff, emissiveIntensity: 0.75, roughness: 0.12, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.0;
    group.add(ring);
    group.userData.ring = ring;
    group.userData.spinParts = group.userData.spinParts ?? [];
    return group;
  }

  spawnItem(x = null, z = -58, forcedType = null) {
    const river = this.riverAt(z);
    const roll = Math.random();
    const type = forcedType ?? (roll < 0.13 ? 'fuel' : roll < 0.29 ? 'shield' : roll < 0.39 ? 'repair' : roll < 0.54 ? 'bomb' : 'coin');
    const root = this.makeItemRoot(type);
    root.position.set(x ?? rand(river.left + 1.15, river.right - 1.15), 0, z);
    this.scene.add(root);
    this.items.push({ type, root, phase: rand(0, Math.PI * 2), dead: false });
  }

  spawnCoinRow() {
    const baseZ = -62;
    const river = this.riverAt(baseZ);
    const horizontal = Math.random() < 0.55;
    const count = 6 + Math.floor(Math.random() * 3);
    if (horizontal) {
      const span = Math.min(river.width - 4, count * 1.35);
      for (let i = 0; i < count; i += 1) {
        const x = river.center - span / 2 + i * (span / Math.max(1, count - 1));
        this.spawnItem(x, baseZ, 'coin');
      }
    } else {
      const x = rand(river.left + 2.2, river.right - 2.2);
      for (let i = 0; i < count; i += 1) this.spawnItem(x, baseZ - i * 1.65, 'coin');
    }
  }

  spawnBridge() {
    if (this.boss || this.bridges.length > 0) return;
    const z = -72;
    const river = this.riverAt(z);
    const root = createBridge();
    root.position.set(river.center, 0, z);
    root.userData.span.scale.x = river.width + 3.2;
    this.scene.add(root);
    const truck = this.cloneRenderable(this.truckPrototype);
    truck.scale.setScalar(1.12);
    truck.position.set(-river.width / 2 - 1.0, 0.56, 0);
    root.add(truck);
    this.bridges.push({
      root,
      truck,
      truckHp: 4,
      truckDirection: 1,
      width: river.width,
      health: 20,
      destroyed: false,
      passedPlayer: false,
      soundPlayed: false,
      dead: false,
    });
  }

  spawnCloud() {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: rand(0.58, 0.78), depthWrite: false });
    for (let i = 0; i < 12; i += 1) {
      const radius = rand(1.2, 2.1);
      const sphere = new THREE.Mesh(this.cloudSphereGeometry, cloudMat);
      sphere.scale.set(radius, radius * rand(0.55, 0.82), radius);
      sphere.position.set(rand(-2.8, 2.8), rand(-0.3, 0.5), rand(-1.2, 1.2));
      group.add(sphere);
    }
    group.position.set(rand(-18, 18), rand(4.8, 6.3), -78);
    group.scale.setScalar(rand(2.2, 3.4));
    this.scene.add(group);
    this.clouds.push({ root: group, drift: rand(-0.75, 0.75), dead: false });
  }

  spawnBoss() {
    if (this.boss) return;
    const root = this.cloneRenderable(this.bossPrototype);
    const tier = (this.stage - 1) % 5;
    const stageScale = 1 + Math.min(0.72, (this.stage - 1) * 0.055);
    root.scale.setScalar(stageScale);
    root.position.set(0, 0.25, -32);
    root.rotation.y = Math.PI;

    const armorColors = [0x8f3d35, 0x325f9b, 0x6f4f98, 0x3f7c5b, 0xb06a2f];
    const armorMat = material(armorColors[tier], {
      roughness: 0.28,
      metalness: 0.72,
      emissive: armorColors[tier],
      emissiveIntensity: 0.12 + tier * 0.04,
    });
    const coreMat = material(0xffb83d, {
      roughness: 0.10,
      metalness: 0.45,
      emissive: 0xff5c1f,
      emissiveIntensity: 1.6 + tier * 0.25,
    });

    const podCount = tier === 0 ? 0 : tier * 2;
    for (let i = 0; i < podCount; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.72 + row * 0.16, 0.48, 1.35), armorMat);
      pod.position.set(side * (2.25 + row * 0.58), 0.72 + row * 0.15, -0.35 + row * 0.32);
      root.add(pod);
    }

    if (tier >= 1) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(6.4 + tier * 0.55, 0.20, 0.72), armorMat);
      wing.position.set(0, 0.58, 0.05);
      root.add(wing);
    }
    if (tier >= 2) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18 + tier * 0.12, 0.13, 10, 30), armorMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 1.22, -0.45);
      root.add(ring);
    }
    if (tier >= 3) {
      for (const side of [-1, 1]) {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 1.75, 10), armorMat);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.set(side * 2.55, 0.88, 0.55);
        root.add(cannon);
      }
    }
    if (tier >= 4) {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 12), coreMat);
      core.position.set(0, 1.35, -0.45);
      root.add(core);
      const glow = new THREE.PointLight(0xff7b2f, 5.5, 9, 2);
      glow.position.copy(core.position);
      root.add(glow);
    }

    for (const mat of root.userData.materials ?? []) {
      if (mat.color && typeof mat.color.offsetHSL === 'function') {
        mat.color.offsetHSL((this.stage % 7) * 0.018, Math.min(0.12, this.stage * 0.008), -Math.min(0.18, this.stage * 0.012));
      }
      if ('metalness' in mat) mat.metalness = Math.min(0.9, (mat.metalness ?? 0) + this.stage * 0.018);
    }
    root.userData.materials = [...(root.userData.materials ?? []), armorMat, coreMat];

    this.scene.add(root);
    const maxHp = 520 + this.stage * 210 + this.stage * this.stage * 36;
    this.boss = {
      root,
      hp: maxHp,
      maxHp,
      phase: 0,
      attackTimer: Math.max(2.8, 4.9 - this.stage * 0.14),
      aimedTimer: 999,
      volley: 0,
      flash: 0,
      radius: 2.25 * stageScale,
      dead: false,
      dying: false,
      deathTimer: 0,
      burstTimer: 0,
      damageStages: [false, false, false],
      modelTier: tier,
    };
    this.audio.boss();
    this.ui.stage('CHEFE NÍVEL ' + this.stage);
  }
  spawnExplosion(x, z, size = 1) {
    const group = new THREE.Group();
    const colors = [0xfff3a7, 0xffbd3c, 0xff6a38, 0x59443c, 0x9c8b81];
    const particles = [];
    for (let i = 0; i < 22; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: colors[Math.floor(Math.random() * colors.length)], transparent: true, opacity: 1 });
      const particleScale = rand(0.55, 1.35) * size;
      const mesh = new THREE.Mesh(this.explosionParticleGeometry, mat);
      mesh.scale.setScalar(particleScale);
      mesh.position.set(0, 1.0, 0);
      const direction = new THREE.Vector3(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(1.8, 5.5) * size);
      group.add(mesh);
      particles.push({ mesh, velocity: direction, life: rand(0.42, 0.82) });
    }
    const light = new THREE.PointLight(0xff7b3d, 8 * size, 8 * size, 2);
    light.position.y = 1.2;
    group.add(light);
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.explosions.push({ root: group, particles, light, life: 0.8, maxLife: 0.8 });
  }

  destroyEntity(entity) {
    entity.dead = true;
    if (entity.root?.parent) entity.root.parent.remove(entity.root);
  }

  spawnFeathers(x, z) {
    const group = new THREE.Group();
    const particles = [];
    const featherGeometry = new THREE.PlaneGeometry(0.16, 0.42);
    const colors = [0xffffff, 0xf6e7c7, 0xd7c39b, 0xc9d7df];
    for (let i = 0; i < 22; i += 1) {
      const featherMaterial = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(featherGeometry, featherMaterial);
      mesh.position.set(0, 1.1, 0);
      mesh.rotation.set(rand(0, Math.PI), rand(0, Math.PI), rand(0, Math.PI));
      mesh.scale.setScalar(rand(0.7, 1.4));
      const direction = new THREE.Vector3(rand(-1, 1), rand(0.35, 1.6), rand(-1, 1)).normalize().multiplyScalar(rand(2.2, 5.8));
      group.add(mesh);
      particles.push({ mesh, velocity: direction, life: rand(0.65, 1.05) });
    }
    const light = new THREE.PointLight(0xfff1cf, 0.8, 3.5, 2);
    light.position.y = 1.2;
    group.add(light);
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.explosions.push({ root: group, particles, light, life: 1.05, maxLife: 1.05 });
  }

  refreshWeaponProgression() {
    if (this.player.weapon === 1 && this.ufoKills >= 3) {
      this.player.weapon = 2;
      this.ui.message('DISPARO DUPLO', 1400);
      this.audio.upgrade();
    }
  }

  damageEnemy(enemy, damage) {
    enemy.hp -= damage;
    enemy.flash = 0.10;
    setFlash(enemy.root, true);
    if (enemy.hp > 0) return;

    enemy.dead = true;
    this.score += enemy.points;
    if (enemy.type === 'bird') this.spawnFeathers(enemy.root.position.x, enemy.root.position.z);
    else this.spawnExplosion(enemy.root.position.x, enemy.root.position.z, enemy.type === 'ufo' ? 1.2 : 0.9);
    this.audio.enemyDestroyed(enemy.type);

    if (enemy.type !== 'bird' && Math.random() < 0.24) this.spawnItem(enemy.root.position.x, enemy.root.position.z);

    if (enemy.type === 'ufo') {
      this.ufoKills += 1;
      this.ui.message('DISCOS VOADORES ' + Math.min(this.ufoKills, 3) + '/3', 900);
      this.refreshWeaponProgression();
    }

    if (enemy.type === 'bird') {
      if (this.player.weapon === 3 && this.birdRewardStage !== this.stage) {
        this.birdRewardStage = this.stage;
        this.player.weapon = 4;
        this.ui.message('DISPARO QUÁDRUPLO', 1400);
        this.audio.upgrade();
      } else {
        this.ui.message('AVE ABATIDA', 650);
      }
    }

    enemy.root.parent?.remove(enemy.root);
  }

  damageBoss(damage) {
    if (!this.boss || this.boss.dead || this.boss.dying) return;
    const boss = this.boss;
    boss.hp -= damage;
    boss.flash = 0.12;
    setFlash(boss.root, true);
    boss.root.position.z += 0.08;
    this.shake = Math.max(this.shake, 0.28);
    const ratio = clamp(boss.hp / boss.maxHp, 0, 1);
    const thresholds = [0.72, 0.46, 0.22];
    thresholds.forEach((threshold, index) => {
      if (ratio <= threshold && !boss.damageStages[index]) {
        boss.damageStages[index] = true;
        const side = index === 1 ? 1 : -1;
        this.spawnExplosion(boss.root.position.x + side * (1.0 + index * 0.55), boss.root.position.z + rand(-0.5, 0.9), 0.85 + index * 0.18);
        const removable = [boss.root.children[10], boss.root.children[11], boss.root.children[3 + index]];
        const part = removable[index];
        if (part) part.visible = false;
        for (const mat of boss.root.userData.materials ?? []) {
          mat.roughness = Math.min(1, mat.roughness + 0.12);
          mat.color.multiplyScalar(0.88);
        }
      }
    });
    if (boss.hp > 0) return;
    boss.hp = 0;
    boss.dying = true;
    boss.deathTimer = 0;
    boss.burstTimer = 0;
    boss.attackTimer = 999;
    boss.aimedTimer = 999;
    this.score += 5000 + this.stage * 800;
    this.ui.message('CHEFE EM COLAPSO', 1500);
  }

  finishStage() {
    const retainedWeapon = this.player.weapon;
    const retainedStar = this.starUpgradeActive;
    this.bossKills += 1;
    const grantStar = this.bossKills === 5 && !this.starUpgradeActive;
    this.stage += 1;
    this.stageTime = 0;
    this.bossSpawned = false;
    this.birdRewardStage = 0;
    this.lifeSpawnedStage = 0;
    this.resetStageSpawnPlan();
    this.player.fuel = Math.min(100, this.player.fuel + 35);
    this.player.damage = Math.max(0, this.player.damage - 28);
    this.applyStageTheme();
    this.player.weapon = retainedWeapon;
    this.starUpgradeActive = retainedStar;
    this.ui.celebrateStage(this.stage);
    if (grantStar) {
      this.spawnItem(null, -24, 'star');
      setTimeout(() => this.ui.message('SUPER ESTRELA LIBERADA', 2200), 2050);
    }
  }

  useBomb() {
    if (!this.running || this.paused || this.player.bombs < 1) return;
    this.player.bombs -= 1;
    for (const enemy of this.enemies) {
      if (!enemy.dead) this.damageEnemy(enemy, 999);
    }
    for (const bullet of this.enemyBullets) bullet.dead = true;
    if (this.boss) {
      const bombDamage = Math.min(260, 95 + this.stage * 22);
      this.damageBoss(bombDamage);
      this.spawnExplosion(this.boss.root.position.x, this.boss.root.position.z, 1.35);
      this.ui.message('BOMBA · DANO PESADO', 700);
    }
    const bridge = this.bridges.find(entry => !entry.destroyed && entry.root.position.z < this.player.z && entry.root.position.z > -25);
    if (bridge) this.destroyBridge(bridge);
    this.audio.explode();
    this.shake = 1.3;
    navigator.vibrate?.(80);
  }

  destroyBridge(bridge) {
    if (bridge.destroyed) return;
    bridge.destroyed = true;
    bridge.health = 0;
    this.spawnExplosion(bridge.root.position.x, bridge.root.position.z, 1.5);
    this.audio.bridge();
    bridge.root.rotation.z = 0.16;
    bridge.root.rotation.x = -0.20;
    bridge.root.position.y = -0.35;
    bridge.truck.visible = false;
    this.score += 700;
    this.ui.message('PONTE DESTRUÍDA');
  }

  hitPlayer(damage) {
    if (this.player.invulnerable > 0 || !this.running) return;
    if (this.player.shield > 0) {
      this.player.invulnerable = 0.18;
      this.ui.message('ESCUDO ATIVO', 450);
      this.audio.hit();
      return;
    }
    this.player.damage = Math.min(100, this.player.damage + damage);
    this.player.invulnerable = 0.85;
    this.spawnExplosion(this.player.x, this.player.z, 0.75);
    this.audio.hit();
    this.shake = 0.8;
    navigator.vibrate?.(55);
    if (this.player.damage >= 100) this.loseLife();
  }

  loseLife() {
    const deathX = this.player.x;
    const deathZ = this.player.z;
    this.player.lives -= 1;
    this.spawnExplosion(deathX, deathZ, 1.65);
    this.audio.explode();
    this.shake = Math.max(this.shake, 1.45);

    this.player.weapon = 1;
    this.ufoKills = 0;
    this.truckUpgradeEarned = false;
    this.birdUpgradeEarned = false;
    this.birdRewardStage = 0;
    this.starUpgradeActive = false;
    if (this.playerObject.userData.superGuns) {
      for (const gun of this.playerObject.userData.superGuns) gun.parent?.remove(gun);
      delete this.playerObject.userData.superGuns;
    }

    if (this.player.lives <= 0) {
      this.endGame();
      return;
    }
    this.player.fuel = 100;
    this.player.damage = 0;
    this.player.shield = 0;
    this.player.x = 0;
    this.player.targetX = 0;
    this.player.z = PLAYER_Z;
    this.player.targetZ = PLAYER_Z;
    this.player.invulnerable = 3.0;
    this.player.respawnTimer = 2.6;
    this.firing = false;
    this.playerObject.position.set(0, 0, PLAYER_Z);
    this.playerObject.scale.setScalar(0.72);
    this.playerObject.visible = false;
    this.ui.message('NOVO AVIÃO · ARMAMENTO REINICIADO · VIDAS ' + this.player.lives, 1800);
  }

  endGame() {
    this.running = false;
    this.audio.stopEngine();
    this.audio.stopMusic();
    if (this.score > this.record) {
      this.record = Math.floor(this.score);
      localStorage.setItem('sky-river-run-3d-record', String(this.record));
    }
    this.ui.end(this.score, this.record);
  }

  collectItem(item) {
    const type = item.type;
    if (type === 'fuel') this.player.fuel = Math.min(100, this.player.fuel + 42);
    if (type === 'shield') this.player.shield = 5;
    if (type === 'repair') this.player.damage = Math.max(0, this.player.damage - 38);
    if (type === 'bomb') this.player.bombs = Math.min(5, this.player.bombs + 1);
    if (type === 'coin') this.score += 100;
    if (type === 'weapon') this.score += 250;
    if (type === 'life') this.player.lives = Math.min(5, this.player.lives + 1);
    if (type === 'star') {
      this.starUpgradeActive = true;
      this.player.weapon = 6;
      this.playerObject.scale.setScalar(1.28);
      if (!this.playerObject.userData.superGuns) {
        const gunMat = material(0xffd84d, { roughness: 0.18, metalness: 0.65, emissive: 0x7a4a00, emissiveIntensity: 0.65 });
        const guns = [];
        for (const x of [-1.34, 1.34]) {
          const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 0.95, 10), gunMat);
          pod.rotation.x = Math.PI / 2;
          pod.position.set(x, 0.95, -0.35);
          this.playerObject.add(pod);
          guns.push(pod);
        }
        this.playerObject.userData.superGuns = guns;
      }
      this.audio.upgrade();
      this.ui.message('SUPER ESTRELA · CANHÕES DE ASA', 2200);
    } else {
      this.ui.message(type === 'shield' ? 'ESCUDO 5 SEGUNDOS' : this.itemTypes[type].message);
      this.audio.pickup();
    }
    item.dead = true;
    item.root.parent?.remove(item.root);
  }

  bossAttack() {
    if (!this.boss) return;
    const boss = this.boss;
    const origin = boss.root.position;
    boss.volley += 1;
    const volley = boss.volley;
    const rings = 1 + Math.min(2, Math.floor((this.stage - 1) / 3));
    const count = Math.min(28, 11 + this.stage * 2 + Math.floor(volley * 0.7));
    const damage = Math.min(64, 18 + this.stage * 3.6 + volley * 2.8);
    const baseSpeed = 5.8 + this.stage * 0.42 + volley * 0.22;
    const baseScale = Math.min(3.6, 0.48 + volley * 0.17 + this.stage * 0.035);

    for (let ringIndex = 0; ringIndex < rings; ringIndex += 1) {
      const speed = baseSpeed + ringIndex * 1.25;
      const offset = volley * 0.31 + ringIndex * (Math.PI / count);
      for (let i = 0; i < count; i += 1) {
        const angle = offset + i / count * Math.PI * 2;
        const size = baseScale * (0.88 + ringIndex * 0.16);
        this.spawnEnemyBullet(
          origin.x + Math.sin(angle) * 0.65,
          origin.z + Math.cos(angle) * 0.65,
          Math.sin(angle) * speed,
          Math.cos(angle) * speed,
          size,
          damage + ringIndex * 4
        );
      }
    }

    const dx = this.player.x - origin.x;
    const dz = this.player.z - origin.z;
    const aimedAngle = Math.atan2(dx, dz);
    for (const spread of [-0.24, -0.12, 0, 0.12, 0.24]) {
      const angle = aimedAngle + spread;
      const speed = baseSpeed + 2.6;
      this.spawnEnemyBullet(
        origin.x,
        origin.z + 0.9,
        Math.sin(angle) * speed,
        Math.cos(angle) * speed,
        Math.min(4.0, baseScale * (spread === 0 ? 1.42 : 1.12)),
        damage + (spread === 0 ? 10 : 5)
      );
    }
    this.ui.message('RAJADA OMNIDIRECIONAL ' + volley, 700);
  }

  bossAimedAttack() {
    if (!this.boss) return;
    const origin = this.boss.root.position;
    const dx = this.player.x - origin.x;
    const dz = this.player.z - origin.z;
    const len = Math.hypot(dx, dz) || 1;
    for (const spread of [-0.18, 0, 0.18]) {
      const angle = Math.atan2(dx, dz) + spread;
      this.spawnEnemyBullet(origin.x, origin.z + 1.4, Math.sin(angle) * 8.8, Math.cos(angle) * 8.8, spread === 0 ? 1.35 : 1.0);
    }
  }

  updateTrack(dt, scrollSpeed) {
    for (const segment of this.trackSegments) segment.group.position.z += scrollSpeed * dt;
    this.recycleTrack();
  }

  updatePlayer(dt) {
  let dx = 0;
  let dz = 0;
  if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dx -= 1;
  if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
  if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) dz -= 1;
  if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dz += 1;

  const inputMagnitude = Math.hypot(dx, dz);
  if (inputMagnitude > 0.012) {
    this.mouseControl.active = false;

      const len = inputMagnitude || 1;
      this.player.targetX += dx / len * 27.5 * dt;
      this.player.targetZ += dz / len * 18.5 * dt;

  } else if (this.mouseControl.active) {
    this.player.targetX = this.mouseControl.x;
    this.player.targetZ = this.mouseControl.z;
    dx = clamp((this.player.targetX - this.player.x) * 0.18, -1, 1);
    dz = clamp((this.player.targetZ - this.player.z) * 0.18, -1, 1);
  }

  if (this.weatherMode === 'desert') {
    this.player.targetX += this.desertWind * dt;
    dx += clamp(this.desertWind * 0.12, -0.45, 0.45);
  }

  this.player.targetZ = clamp(this.player.targetZ, -15.5, 12.2);
  const targetRiver = this.riverAt(this.player.targetZ);
  const margin = 0.95;
  this.player.targetX = clamp(this.player.targetX, targetRiver.left + margin, targetRiver.right - margin);

  const positionBlend = 1 - Math.exp(-dt * 20);
  this.player.x = lerp(this.player.x, this.player.targetX, positionBlend);
  this.player.z = lerp(this.player.z, this.player.targetZ, positionBlend);
  this.player.invulnerable = Math.max(0, this.player.invulnerable - dt);
  this.player.shield = Math.max(0, this.player.shield - dt);
  this.shieldBubble.visible = this.player.shield > 0;
  if (this.shieldBubble.visible) {
    const pulse = 1 + Math.sin(this.time * 8) * 0.06;
    this.shieldBubble.scale.setScalar(pulse);
    this.shieldBubble.material.opacity = 0.16 + Math.sin(this.time * 9) * 0.04;
  }

  this.player.damageCooldown = Math.max(0, this.player.damageCooldown - dt);
  const currentRiver = this.riverAt(this.player.z);
  if (this.player.x < currentRiver.left + 0.72 || this.player.x > currentRiver.right - 0.72) {
    if (this.player.damageCooldown <= 0) {
      this.hitPlayer(10);
      this.player.damageCooldown = 0.42;
    }
    this.player.x = clamp(this.player.x, currentRiver.left + 0.58, currentRiver.right - 0.58);
    this.player.targetX = this.player.x;
  }

  this.playerObject.position.x = this.player.x;
  this.playerObject.position.z = this.player.z;
  this.playerObject.rotation.z = lerp(this.playerObject.rotation.z, -dx * 0.22, 1 - Math.exp(-dt * 9));
  this.playerObject.rotation.x = lerp(this.playerObject.rotation.x, dz * 0.08, 1 - Math.exp(-dt * 7));
  if (this.playerObject.userData.propeller) this.playerObject.userData.propeller.rotation.z += dt * 34;

  if ((this.player.respawnTimer ?? 0) > 0) {
    this.player.respawnTimer = Math.max(0, this.player.respawnTimer - dt);
    const respawnProgress = 1 - this.player.respawnTimer / 2.6;
    this.playerObject.scale.setScalar(0.72 + respawnProgress * 0.28);
    const blinkRate = 8 + respawnProgress * 13;
    this.playerObject.visible = this.player.respawnTimer < 0.32 || Math.floor((2.6 - this.player.respawnTimer) * blinkRate) % 2 === 0;
  } else {
    this.playerObject.scale.setScalar(this.starUpgradeActive ? 1.28 : 1);
    this.playerObject.visible = !(this.player.invulnerable > 0 && Math.floor(this.player.invulnerable * 16) % 2);
  }
  }

  updateBullets(dt) {
    for (const bullet of this.playerBullets) {
      bullet.mesh.position.z -= bullet.speed * dt;
      if (bullet.mesh.position.z < -88) bullet.dead = true;
      for (const enemy of this.enemies) {
        if (bullet.dead || enemy.dead || !enemy.emerged) continue;
        const dx = bullet.mesh.position.x - enemy.root.position.x;
        const dz = bullet.mesh.position.z - enemy.root.position.z;
        if (dx * dx + dz * dz < enemy.radius * enemy.radius) {
          bullet.dead = true;
          this.damageEnemy(enemy, enemy.type === 'helicopter' ? 1 : bullet.damage);
        }
      }
      if (!bullet.dead && this.boss) {
        const dx = bullet.mesh.position.x - this.boss.root.position.x;
        const dz = bullet.mesh.position.z - this.boss.root.position.z;
        if (dx * dx + dz * dz < this.boss.radius * this.boss.radius) {
          bullet.dead = true;
          this.damageBoss(bullet.damage);
        }
      }
      for (const bridge of this.bridges) {
        if (bullet.dead || bridge.destroyed || bridge.truckHp <= 0 || !bridge.truck.visible) continue;
        const worldTruck = new THREE.Vector3();
        bridge.truck.getWorldPosition(worldTruck);
        const dx = bullet.mesh.position.x - worldTruck.x;
        const dz = bullet.mesh.position.z - worldTruck.z;
        if (dx * dx + dz * dz < 0.75) {
          bullet.dead = true;
          bridge.truckHp -= bullet.damage;
          if (bridge.truckHp <= 0) {
            this.spawnExplosion(worldTruck.x, worldTruck.z, 0.95);
            this.audio.enemyDestroyed('truck');
            bridge.truck.visible = false;
            this.score += 1000;
            this.player.damage = Math.max(0, this.player.damage - 12);
            if (this.player.weapon === 2) {
              this.player.weapon = 3;
              this.ui.message('DISPARO TRIPLO', 1400);
              this.audio.upgrade();
            } else {
              this.ui.message('MÓDULO TRIPLO EXIGE DISPARO DUPLO', 1500);
            }
          }
        }
      }
    }
    for (const bullet of this.enemyBullets) {
      bullet.mesh.position.x += bullet.vx * dt;
      bullet.mesh.position.z += bullet.vz * dt;
      const dx = bullet.mesh.position.x - this.player.x;
      const dz = bullet.mesh.position.z - this.player.z;
      if (dx * dx + dz * dz < 0.48) {
        bullet.dead = true;
        this.hitPlayer(bullet.damage);
      }
      if (Math.abs(bullet.mesh.position.x) > 22 || bullet.mesh.position.z > 24 || bullet.mesh.position.z < -90) bullet.dead = true;
    }
    this.playerBullets = this.playerBullets.filter(bullet => {
      if (!bullet.dead) return true;
      bullet.mesh.parent?.remove(bullet.mesh);
      return false;
    });
    this.enemyBullets = this.enemyBullets.filter(bullet => {
      if (!bullet.dead) return true;
      bullet.mesh.parent?.remove(bullet.mesh);
      return false;
    });
  }
  updateEnemies(dt, scrollSpeed) {
    for (const enemy of this.enemies) {
      enemy.phase += dt;
      enemy.root.position.z += (enemy.crossing ? scrollSpeed * 0.12 : scrollSpeed) * dt;
      const river = this.riverAt(enemy.root.position.z);
      if (enemy.type === 'plane') {
        enemy.root.position.x += Math.sin(enemy.phase * 1.8) * 0.9 * dt + enemy.lateral * dt;
        enemy.root.position.x = clamp(enemy.root.position.x, river.left + 1.2, river.right - 1.2);
        if (enemy.root.userData.propeller) enemy.root.userData.propeller.rotation.z += dt * 29;
      } else if (enemy.type === 'helicopter') {
        enemy.root.position.x += enemy.crossDirection * enemy.crossSpeed * dt;
        enemy.root.position.y = 0.15 + Math.sin(enemy.phase * 4) * 0.12;
        if (enemy.root.userData.rotor) enemy.root.userData.rotor.rotation.y += dt * 23;
        if (enemy.root.userData.tailRotor) enemy.root.userData.tailRotor.rotation.x += dt * 28;
        if ((enemy.crossDirection > 0 && enemy.root.position.x > WORLD_HALF + 7) || (enemy.crossDirection < 0 && enemy.root.position.x < -WORLD_HALF - 7)) enemy.dead = true;
      } else if (enemy.type === 'bird') {
        enemy.root.position.x += enemy.crossDirection * enemy.crossSpeed * dt;
        enemy.root.position.y = 0.55 + Math.sin(enemy.phase * 6) * 0.28;
        const flap = Math.sin(enemy.phase * 12) * 0.7;
        if (enemy.root.userData.leftWing) enemy.root.userData.leftWing.rotation.z = 0.22 + flap;
        if (enemy.root.userData.rightWing) enemy.root.userData.rightWing.rotation.z = -0.22 - flap;
        if ((enemy.crossDirection > 0 && enemy.root.position.x > WORLD_HALF + 5) || (enemy.crossDirection < 0 && enemy.root.position.x < -WORLD_HALF - 5)) enemy.dead = true;
      } else if (enemy.type === 'boat') {
        enemy.root.position.x += enemy.crossDirection * enemy.crossSpeed * dt;
        if (enemy.root.position.x >= river.right - 1.2) {
          enemy.root.position.x = river.right - 1.2;
          enemy.crossDirection = -1;
        } else if (enemy.root.position.x <= river.left + 1.2) {
          enemy.root.position.x = river.left + 1.2;
          enemy.crossDirection = 1;
        }
        enemy.root.rotation.y = enemy.crossDirection > 0 ? -Math.PI / 2 : Math.PI / 2;
        enemy.root.rotation.z = Math.sin(enemy.phase * 3.5) * 0.04;
      } else if (enemy.type === 'submarine') {
        if (enemy.root.userData.propeller) enemy.root.userData.propeller.rotation.z += dt * 9;
        if (!enemy.emerged) {
          enemy.emergeTimer -= dt;
          enemy.root.position.y = -0.24;
          enemy.root.scale.y = 0.32;
          if (enemy.emergeTimer <= 0) enemy.emerged = true;
        } else {
          enemy.root.position.y = lerp(enemy.root.position.y, 0, Math.min(1, dt * 2.8));
          enemy.root.scale.y = lerp(enemy.root.scale.y, 1, Math.min(1, dt * 2.8));
        }
      } else if (enemy.type === 'ufo') {
        enemy.root.position.x += Math.sin(enemy.phase * 3.0) * 2.0 * dt;
        enemy.root.position.x = clamp(enemy.root.position.x, river.left + 1.2, river.right - 1.2);
        enemy.root.rotation.y += dt * 2.5;
      }

      enemy.shootTimer -= dt;
      if (enemy.type !== 'bird' && enemy.emerged && enemy.root.position.z > -32 && enemy.root.position.z < 1 && enemy.shootTimer <= 0) {
        const dx = this.player.x - enemy.root.position.x;
        const dz = this.player.z - enemy.root.position.z;
        const len = Math.hypot(dx, dz) || 1;
        const shotSpeed = enemy.type === 'ufo' ? 8.2 : 6.8;
        this.spawnEnemyBullet(enemy.root.position.x, enemy.root.position.z + 0.8, dx / len * shotSpeed, dz / len * shotSpeed, enemy.type === 'ufo' ? 1.15 : 0.8);
        enemy.shootTimer = enemy.type === 'ufo' ? rand(0.9, 1.5) : rand(1.8, 3.2);
      }

      if (enemy.flash > 0) {
        enemy.flash -= dt;
        if (enemy.flash <= 0) setFlash(enemy.root, false);
      }

      const dx = enemy.root.position.x - this.player.x;
      const dz = enemy.root.position.z - this.player.z;
      if (enemy.emerged && dx * dx + dz * dz < (enemy.radius + 0.58) ** 2) {
        enemy.dead = true;
        this.hitPlayer(enemy.type === 'ufo' ? 28 : enemy.type === 'submarine' ? 24 : enemy.type === 'bird' ? 12 : 18);
        this.spawnExplosion(enemy.root.position.x, enemy.root.position.z, 0.9);
      }
      if (!enemy.crossing && enemy.root.position.z > 22) enemy.dead = true;
    }
    this.enemies = this.enemies.filter(enemy => {
      if (!enemy.dead) return true;
      enemy.root.parent?.remove(enemy.root);
      return false;
    });
  }

  updateItems(dt, scrollSpeed) {
    for (const item of this.items) {
      item.root.position.z += scrollSpeed * dt;
      item.phase += dt;
      const river = this.riverAt(item.root.position.z);
      item.root.position.x = clamp(item.root.position.x, river.left + 0.95, river.right - 0.95);
      item.root.position.y = 0.12 + Math.sin(item.phase * 3.5) * 0.22;
      item.root.rotation.y += dt * 1.8;
      for (const part of item.root.userData.spinParts ?? []) part.rotation.y += dt * 1.35;
      if (item.root.userData.ring) item.root.userData.ring.rotation.z += dt * 1.9;
      const dx = item.root.position.x - this.player.x;
      const dz = item.root.position.z - this.player.z;
      if (dx * dx + dz * dz < 0.78) this.collectItem(item);
      if (item.root.position.z > 22) item.dead = true;
    }
    this.items = this.items.filter(item => {
      if (!item.dead) return true;
      item.root.parent?.remove(item.root);
      return false;
    });
  }

  updateBridges(dt, scrollSpeed) {
    for (const bridge of this.bridges) {
      bridge.root.position.z += scrollSpeed * dt;
      const river = this.riverAt(bridge.root.position.z);
      bridge.root.position.x = river.center;
      bridge.root.userData.span.scale.x = river.width + 3.2;
      bridge.width = river.width;
      if (!bridge.soundPlayed && bridge.root.position.z > -24) {
        bridge.soundPlayed = true;
        this.audio.bridge();
      }
      if (!bridge.destroyed && bridge.truck.visible) {
        bridge.truck.position.x += bridge.truckDirection * dt * 3.8;
        const limit = bridge.width / 2 + 1.0;
        if (bridge.truck.position.x > limit || bridge.truck.position.x < -limit) bridge.truckDirection *= -1;
        bridge.truck.rotation.y = bridge.truckDirection > 0 ? 0 : Math.PI;
      }
      if (!bridge.destroyed && !bridge.passedPlayer && bridge.root.position.z > this.player.z - 0.5) {
        bridge.passedPlayer = true;
        this.hitPlayer(58);
        this.player.targetZ = Math.max(2.8, this.player.targetZ - 1.5);
        this.ui.message('AVARIA GRAVE · USE BOMBA');
      }
      if (bridge.root.position.z > 24) bridge.dead = true;
    }
    this.bridges = this.bridges.filter(bridge => {
      if (!bridge.dead) return true;
      bridge.root.parent?.remove(bridge.root);
      return false;
    });
  }

  updateClouds(dt, scrollSpeed) {
    for (const cloud of this.clouds) {
      cloud.root.position.z += (scrollSpeed * 0.72 + 1.8) * dt;
      cloud.root.position.x += cloud.drift * dt;
      if (cloud.root.position.z > 26) cloud.dead = true;
    }
    this.clouds = this.clouds.filter(cloud => {
      if (!cloud.dead) return true;
      cloud.root.parent?.remove(cloud.root);
      return false;
    });
  }

  updateExplosions(dt) {
    for (const explosion of this.explosions) {
      explosion.life -= dt;
      for (const particle of explosion.particles) {
        particle.life -= dt;
        particle.velocity.y -= dt * 3.2;
        particle.mesh.position.addScaledVector(particle.velocity, dt);
        particle.mesh.material.opacity = clamp(particle.life / 0.82, 0, 1);
        particle.mesh.scale.multiplyScalar(1 + dt * 0.8);
      }
      explosion.light.intensity = 8 * clamp(explosion.life / explosion.maxLife, 0, 1);
      if (explosion.life <= 0) explosion.dead = true;
    }
    this.explosions = this.explosions.filter(explosion => {
      if (!explosion.dead) return true;
      explosion.root.parent?.remove(explosion.root);
      return false;
    });
  }

  updateBoss(dt) {
    if (!this.boss) return;
    const boss = this.boss;
    if (boss.dying) {
      boss.deathTimer += dt;
      boss.burstTimer -= dt;
      boss.root.rotation.z += dt * 0.55;
      boss.root.position.y -= dt * 0.12;
      if (boss.burstTimer <= 0) {
        boss.burstTimer = 0.16;
        this.spawnExplosion(boss.root.position.x + rand(-2.3, 2.3), boss.root.position.z + rand(-1.5, 1.5), rand(0.55, 1.15));
        this.audio.explode();
      }
      if (boss.deathTimer >= 1.65) {
        this.spawnExplosion(boss.root.position.x, boss.root.position.z, 2.7);
        this.spawnExplosion(boss.root.position.x - 2.1, boss.root.position.z + 0.7, 1.5);
        this.spawnExplosion(boss.root.position.x + 2.1, boss.root.position.z + 0.7, 1.5);
        boss.root.parent?.remove(boss.root);
        this.boss = null;
        this.finishStage();
      }
      return;
    }
    boss.fuelSupplyTimer = (boss.fuelSupplyTimer ?? 20) - dt;
    boss.bombSupplyTimer = (boss.bombSupplyTimer ?? 15) - dt;
    if (boss.fuelSupplyTimer <= 0) {
      boss.fuelSupplyTimer += 20;
      this.spawnItem(null, -36, 'fuel');
      this.ui.message('SUPRIMENTO DE COMBUSTÍVEL', 850);
    }
    if (boss.bombSupplyTimer <= 0) {
      boss.bombSupplyTimer += 15;
      this.spawnItem(null, -34, 'bomb');
      this.ui.message('BOMBA DE APOIO', 850);
    }
    boss.repairSupplyTimer = (boss.repairSupplyTimer ?? 25) - dt;
    if (boss.repairSupplyTimer <= 0) {
      boss.repairSupplyTimer += 25;
      this.spawnItem(null, -32, 'repair');
      this.ui.message('REPARO DE APOIO', 850);
    }
    boss.phase += dt;
    boss.root.position.z = lerp(boss.root.position.z, -9.5, Math.min(1, dt * 1.7));
    boss.root.position.x = Math.sin(boss.phase * (0.72 + this.stage * 0.035)) * Math.min(15, 6.5 + this.stage * 0.72);
    boss.root.rotation.z = Math.sin(boss.phase * 0.72) * -0.12;
    if (boss.root.userData.propeller) boss.root.userData.propeller.rotation.z += dt * 31;
    boss.attackTimer -= dt;
    boss.aimedTimer -= dt;
    if (boss.attackTimer <= 0) {
      this.bossAttack();
      boss.attackTimer = Math.max(2.6, 5.0 - this.stage * 0.18);
    }
    if (boss.aimedTimer <= 0) {
      this.bossAimedAttack();
      boss.aimedTimer = 999;
    }
    if (boss.flash > 0) {
      boss.flash -= dt;
      if (boss.flash <= 0) setFlash(boss.root, false);
    }
  }

  update(dt) {
    if (this.playerObject.userData.propeller) this.playerObject.userData.propeller.rotation.z += dt * 34;
    if (!this.running || this.paused) return;
    this.waterTexture.offset.y -= dt * (0.26 + this.stage * 0.012);
    this.waterTexture.offset.x += dt * .014;
    this.time += dt;
    this.stageTime += dt;
    this.score += dt * 14;
    const starSpeedBoost = this.starUpgradeActive ? 1.4 + this.stage * 0.42 + this.bossKills * 0.16 : 0;
    const scrollSpeed = Math.min(this.starUpgradeActive ? 19.5 : 14.2, 7.6 + this.stage * 0.62 + this.time * 0.012 + starSpeedBoost);
    this.player.fuel -= dt * (2.7 + this.stage * 0.22);
    if (this.player.fuel <= 0) this.loseLife();
    this.updateWeather(dt);
    this.updateTrack(dt, scrollSpeed);
    this.updatePlayer(dt);
    this.updateGuaranteedSpawns();

    this.fireTimer -= dt;
    if (this.firing && this.fireTimer <= 0) {
      this.firePlayer();
      this.fireTimer = Math.max(0.085, 0.18 - this.player.weapon * 0.018);
    }
    this.enemySpawnTimer -= dt;
    if (!this.boss && this.enemySpawnTimer <= 0 && this.enemies.length < 16) {
      this.spawnEnemy();
      this.enemySpawnTimer = Math.max(0.58, 1.12 - this.stage * 0.055) + rand(0.18, 0.66);
    }
    this.itemSpawnTimer -= dt;
    if (!this.boss && this.itemSpawnTimer <= 0 && this.items.length < 24) {
      this.spawnItem();
      this.itemSpawnTimer = rand(7.5, 10.5);
    }
    this.bridgeSpawnTimer -= dt;
    if (!this.boss && this.bridgeSpawnTimer <= 0) {
      this.spawnBridge();
      this.bridgeSpawnTimer = rand(13, 18);
    }
    this.cloudSpawnTimer -= dt;
    if (this.cloudSpawnTimer <= 0 && this.clouds.length < 4) {
      this.spawnCloud();
      this.cloudSpawnTimer = this.biome === 'rain' || this.biome === 'fog' ? rand(4, 7) : rand(9, 14);
    }
    this.coinRowTimer -= dt;
    if (!this.boss && this.coinRowTimer <= 0 && this.items.length < 18) {
      this.spawnCoinRow();
      this.coinRowTimer = rand(12, 18);
    }
    this.birdSpawnTimer -= dt;
    if (!this.boss && this.birdSpawnTimer <= 0) {
      this.spawnEnemy('bird');
      this.birdSpawnTimer = rand(3.0, 5.0);
    }
    this.crossingSpawnTimer -= dt;
    if (!this.boss && this.crossingSpawnTimer <= 0) {
      this.spawnEnemy(Math.random() < 0.56 ? 'helicopter' : 'boat');
      this.crossingSpawnTimer = rand(4.2, 6.8);
    }
    if (this.stageTime > 46 && !this.boss && !this.bossSpawned) {
      this.bossSpawned = true;
      this.spawnBoss();
    }

    this.updateBullets(dt);
    this.updateEnemies(dt, scrollSpeed);
    this.updateItems(dt, scrollSpeed);
    this.updateBridges(dt, scrollSpeed);
    this.updateClouds(dt, scrollSpeed);
    this.updateExplosions(dt);
    this.updateBoss(dt);
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.ui.update();
  }

  render() {
    const shakeAmount = this.shake * 0.22;
    this.camera.position.x = (Math.random() - 0.5) * shakeAmount;
    this.camera.position.y = 19.5 + (Math.random() - 0.5) * shakeAmount;
    this.camera.lookAt(0, 0, -5);
    this.renderer.render(this.scene, this.camera);
  }

  loop() {
    const dt = Math.min(0.04, this.clock.getDelta());
    try {
      this.update(dt);
      this.render();
    } catch (error) {
      console.error('Sky River Run loop error:', error);
      this.paused = true;
      this.ui.message('ERRO DE EXECUÇÃO · RECARREGUE A PÁGINA', 5000);
    }
  }
}


try {
  new Game();
} catch (error) {
  console.error('Falha ao iniciar Sky River Run Desktop:', error);
  const message = document.createElement('p');
  message.textContent = 'Não foi possível iniciar o motor 3D. Verifique a aceleração gráfica do navegador. ' + error.message;
  document.querySelector('.menu-card')?.appendChild(message);
}
