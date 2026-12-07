// AgentSDR landing page. Progressive enhancement only:
// with JS off, failing, or reduced motion on, the page stays fully
// visible and the hero keeps its CSS gradient fallback.

import * as THREE from './vendor/three.module.min.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- scroll reveals ---------- */

function initReveals() {
  const targets = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!targets.length) return;
  if (reducedMotion.matches) return;
  if (!('IntersectionObserver' in window)) return;

  try {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    document.documentElement.classList.add('js');
    for (const el of targets) {
      el.classList.add('reveal');
      observer.observe(el);
    }
  } catch (err) {
    // Never leave content hidden if anything goes wrong.
    for (const el of targets) el.classList.remove('reveal');
    document.documentElement.classList.remove('js');
  }
}

/* ---------- hero scene ---------- */

function webglSupported() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch (err) {
    return false;
  }
}

function makeGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function initHeroScene() {
  const wrap = document.getElementById('hero-scene');
  if (!wrap) return;
  if (reducedMotion.matches) return; // keep the static gradient
  if (!webglSupported()) return;     // keep the static gradient

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-canvas';

  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 16);

    const NODE = new THREE.Vector3(2.4, 0, 0);
    const tmpVec = new THREE.Vector3();
    const glowTexture = makeGlowTexture();

    function makeSprite(color, scale, opacity) {
      const material = new THREE.SpriteMaterial({
        map: glowTexture,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(scale, scale, 1);
      return sprite;
    }

    // Soft violet light washing the panel.
    const washA = makeSprite(0x7c5cf5, 24, 0.07);
    washA.position.set(1.5, 0.3, -5);
    scene.add(washA);
    const washB = makeSprite(0x14b8a6, 12, 0.05);
    washB.position.set(-4.5, -1.5, -4);
    scene.add(washB);

    // The agent node: bright core with a violet halo.
    const nodeGroup = new THREE.Group();
    nodeGroup.position.copy(NODE);
    const haloOuter = makeSprite(0x5932ea, 5.2, 0.3);
    const haloInner = makeSprite(0x9d86ff, 2.1, 0.9);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0x5932ea })
    );
    nodeGroup.add(haloOuter, haloInner, core);
    scene.add(nodeGroup);

    // Lead dots travelling curved paths into the node.
    function respawnLead(lead) {
      const start = new THREE.Vector3(
        -9.5 + Math.random() * 3,
        -5 + Math.random() * 10,
        -1 + Math.random() * 2
      );
      const mid = start.clone().lerp(NODE, 0.5);
      mid.y += (Math.random() - 0.5) * 4;
      mid.z += (Math.random() - 0.5) * 2;
      lead.curve = new THREE.QuadraticBezierCurve3(start, mid, NODE.clone());
      lead.t = 0;
    }

    const leads = [];
    for (let i = 0; i < 30; i++) {
      const sprite = makeSprite(0x8f76ff, 0.3 + Math.random() * 0.25, 0.9);
      scene.add(sprite);
      const lead = { sprite, t: 0, speed: 0.12 + Math.random() * 0.12, wait: 0 };
      respawnLead(lead);
      lead.t = Math.random(); // stagger start positions on load
      leads.push(lead);
    }

    // Reply dots leaving the node in green.
    function respawnReply(reply) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 4.5 + Math.random() * 3;
      const end = new THREE.Vector3(
        NODE.x + Math.cos(angle) * dist,
        NODE.y + Math.sin(angle) * dist * 0.7,
        -0.5 + Math.random()
      );
      const mid = NODE.clone().lerp(end, 0.5);
      mid.y += (Math.random() - 0.5) * 2.5;
      reply.curve = new THREE.QuadraticBezierCurve3(NODE.clone(), mid, end);
      reply.t = 0;
    }

    const replies = [];
    for (let i = 0; i < 6; i++) {
      const sprite = makeSprite(0x14b8a6, 0.34, 0);
      sprite.visible = false;
      scene.add(sprite);
      const reply = { sprite, t: 0, speed: 0.38 + Math.random() * 0.1, wait: 0.5 + i * 1.1 + Math.random() * 2 };
      respawnReply(reply);
      replies.push(reply);
    }

    const clock = new THREE.Clock();

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      for (const lead of leads) {
        if (lead.wait > 0) {
          lead.wait -= dt;
          if (lead.wait <= 0) {
            lead.wait = 0;
            respawnLead(lead);
            lead.sprite.visible = true;
          }
          continue;
        }
        lead.t += lead.speed * dt;
        if (lead.t >= 1) {
          lead.sprite.visible = false;
          lead.wait = 0.4 + Math.random() * 2.2;
          continue;
        }
        lead.curve.getPoint(lead.t, tmpVec);
        lead.sprite.position.copy(tmpVec);
        const fade = Math.min(1, lead.t / 0.08) *
          (lead.t > 0.92 ? Math.max(0, (1 - lead.t) / 0.08) : 1);
        lead.sprite.material.opacity = 0.9 * fade;
      }

      for (const reply of replies) {
        if (!reply.sprite.visible) {
          reply.wait -= dt;
          if (reply.wait <= 0) {
            respawnReply(reply);
            reply.sprite.visible = true;
          }
          continue;
        }
        reply.t += reply.speed * dt;
        if (reply.t >= 1) {
          reply.sprite.visible = false;
          reply.wait = 1 + Math.random() * 4;
          continue;
        }
        reply.curve.getPoint(reply.t, tmpVec);
        reply.sprite.position.copy(tmpVec);
        const fade = Math.min(1, reply.t / 0.15) *
          (reply.t > 0.75 ? Math.max(0, (1 - reply.t) / 0.25) : 1);
        reply.sprite.material.opacity = 0.95 * fade;
      }

      const pulse = 1 + 0.06 * Math.sin(elapsed * 2.1);
      haloInner.scale.set(2.1 * pulse, 2.1 * pulse, 1);
      haloOuter.material.opacity = 0.3 + 0.06 * Math.sin(elapsed * 2.1 + 0.8);

      renderer.render(scene, camera);
    }

    function resize() {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function setRunning(running) {
      if (running) {
        clock.getDelta(); // discard time spent hidden
        renderer.setAnimationLoop(tick);
      } else {
        renderer.setAnimationLoop(null);
      }
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      setRunning(!document.hidden);
    });
    if (typeof reducedMotion.addEventListener === 'function') {
      reducedMotion.addEventListener('change', (event) => {
        if (event.matches) {
          setRunning(false);
        } else if (!document.hidden) {
          setRunning(true);
        }
      });
    }

    wrap.appendChild(canvas);
    resize();
    if (!document.hidden) renderer.setAnimationLoop(tick);
  } catch (err) {
    // Any failure here leaves the CSS gradient in place.
    canvas.remove();
  }
}

initReveals();
initHeroScene();