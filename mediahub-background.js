/* CyberALFA Media Hub — HELIOS-style deep 3D particle background.
   Decorative shared layer only: does not access app data, Firebase, auth or page controls. */
(() => {
  'use strict';

  if (window.__CYBERALFA_HELIOS_BACKGROUND__) return;
  window.__CYBERALFA_HELIOS_BACKGROUND__ = true;

  const canvas = document.createElement('canvas');
  canvas.id = 'cyberalfa-3d-background';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');
  document.body.prepend(canvas);

  const cursorGlow = document.createElement('div');
  cursorGlow.id = 'cyberalfa-bg-cursor-glow';
  cursorGlow.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cursorGlow);

  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const reducedMotion = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isMobile = !!(window.matchMedia &&
    window.matchMedia('(max-width: 720px)').matches);
  const PARTICLE_COUNT = 15500;
  const STAR_COUNT = 2600;

  const THEME = {
    accent: '#00ff7f',
    accentSoft: '#6ee7b7',
    core: 0x00ff7f
  };

  let renderer = null;
  let scene = null;
  let camera = null;
  let frameId = 0;
  let disposed = false;

  function loadThree(onReady) {
    if (window.THREE) {
      onReady();
      return;
    }

    const existing = document.querySelector('script[data-cyberalfa-three]');
    if (existing) {
      existing.addEventListener('load', onReady, { once: true });
      existing.addEventListener('error', startFallback2D, { once: true });
      return;
    }

    const loader = document.createElement('script');
    loader.src = THREE_URL;
    loader.async = true;
    loader.dataset.cyberalfaThree = 'true';
    loader.onload = onReady;
    loader.onerror = startFallback2D;
    document.head.appendChild(loader);
  }

  function startFallback2D() {
    if (disposed) return;
    let ctx;
    try {
      ctx = canvas.getContext('2d');
    } catch (_) {
      canvas.style.display = 'none';
      return;
    }
    if (!ctx) {
      canvas.style.display = 'none';
      return;
    }

    const points = [];
    const count = isMobile ? 560 : 900;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.pow(Math.random(), 1.45) *
        Math.min(window.innerWidth, window.innerHeight) * 0.48;
      points.push({
        angle,
        radius,
        size: 0.45 + Math.random() * 1.65,
        speed: 0.00018 + Math.random() * 0.00042,
        depth: 0.35 + Math.random() * 0.65
      });
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.7);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStatic();
    }

    function drawStatic() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      for (const point of points) {
        const x = cx + Math.cos(point.angle) * point.radius;
        const y = cy + Math.sin(point.angle) * point.radius * 0.48;
        ctx.fillStyle = `rgba(0,255,127,${0.22 + point.depth * 0.48})`;
        ctx.beginPath();
        ctx.arc(x, y, point.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    let last = 0;
    function draw(time) {
      if (disposed || document.hidden) {
        frameId = 0;
        return;
      }
      frameId = requestAnimationFrame(draw);
      if (time - last < (isMobile ? 34 : 18)) return;
      last = time;
      for (const point of points) point.angle += point.speed * 16;
      drawStatic();
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    if (!reducedMotion) frameId = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (!document.hidden && !reducedMotion && !frameId) {
        frameId = requestAnimationFrame(draw);
      }
    });
    window.addEventListener('beforeunload', () => { disposed = true; }, { once: true });
  }

  function startScene() {
    if (disposed || !window.THREE) return startFallback2D();

    const THREE = window.THREE;
    const COLORS = {
      inner: new THREE.Color('#efffd6'),
      mid: new THREE.Color('#86ef3c'),
      outer: new THREE.Color('#00ff88'),
      star: new THREE.Color('#ffffff')
    };
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile,
        alpha: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.45 : 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.setClearColor(0x000000, 0);
    } catch (error) {
      startFallback2D();
      return;
    }

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.011);
    camera = new THREE.PerspectiveCamera(
      window.innerWidth < 640 ? 64 : (window.innerWidth < 1024 ? 61 : 58),
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      260
    );
    camera.position.set(0, 8.5, 27.5);

    function createGlowTexture(innerColor, midColor) {
      const textureCanvas = document.createElement('canvas');
      textureCanvas.width = textureCanvas.height = 128;
      const context = textureCanvas.getContext('2d');
      const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.22, innerColor);
      gradient.addColorStop(0.5, midColor);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
      const texture = new THREE.CanvasTexture(textureCanvas);
      texture.needsUpdate = true;
      return texture;
    }

    const galaxyPos = new Float32Array(PARTICLE_COUNT * 3);
    const spherePos = new Float32Array(PARTICLE_COUNT * 3);
    const terrainPos = new Float32Array(PARTICLE_COUNT * 3);
    const galaxyColors = new Float32Array(PARTICLE_COUNT * 3);
    const neutralColors = new Float32Array(PARTICLE_COUNT * 3);
    const seeds = new Float32Array(PARTICLE_COUNT);
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const t = Math.pow(Math.random(), 1.55);
      const radius = t * 21.5;
      const armIndex = i % 4;
      const branchAngle = (armIndex / 4) * Math.PI * 2;
      const spinAngle = radius * 0.56;
      const scatter = 0.35 + radius * 0.12;
      const rx = (Math.random() - 0.5) * 2;
      const ry = (Math.random() - 0.5) * 2;
      const rz = (Math.random() - 0.5) * 2;

      galaxyPos[i3] = Math.cos(branchAngle + spinAngle) * radius +
        rx * Math.abs(rx) * scatter * 1.65;
      galaxyPos[i3 + 1] = ry * ry * (Math.random() < 0.5 ? 1 : -1) *
        (2.6 * Math.exp(-radius * 0.15) + 0.55) - 2.2;
      galaxyPos[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius +
        rz * Math.abs(rz) * scatter * 1.65;

      const u = Math.random();
      const v = Math.random();
      const theta = u * 2 * Math.PI;
      const phi = Math.acos(2 * v - 1);
      const shellRadius = 9.2 + Math.pow(Math.random(), 2.2) * 5.8 +
        (Math.random() - 0.5) * 1.4;
      spherePos[i3] = shellRadius * Math.sin(phi) * Math.cos(theta);
      spherePos[i3 + 1] = shellRadius * Math.sin(phi) * Math.sin(theta);
      spherePos[i3 + 2] = shellRadius * Math.cos(phi);

      terrainPos[i3] = (Math.random() - 0.5) * 110;
      terrainPos[i3 + 1] = -8.5;
      terrainPos[i3 + 2] = (Math.random() - 0.5) * 88;
      seeds[i] = Math.random() * Math.PI * 2;
      sizes[i] = Math.random() < 0.08
        ? (1.8 + Math.random() * 1.8)
        : (0.55 + Math.random() * 1.15);

      const r = Math.sqrt(galaxyPos[i3] ** 2 + galaxyPos[i3 + 2] ** 2) / 21;
      const color = new THREE.Color();
      if (r < 0.22) color.copy(COLORS.inner).lerp(COLORS.mid, r / 0.22);
      else if (r < 0.65) color.copy(COLORS.mid).lerp(COLORS.outer, (r - 0.22) / 0.43);
      else color.copy(COLORS.outer).lerp(COLORS.star, Math.min(1, (r - 0.65) / 0.45) * 0.55);
      if (i % 7 === 0) color.lerp(COLORS.star, 0.72);
      galaxyColors[i3] = color.r;
      galaxyColors[i3 + 1] = color.g;
      galaxyColors[i3 + 2] = color.b;

      const neutral = new THREE.Color(0xffffff);
      if (i % 5 === 0) neutral.lerp(COLORS.outer, 0.42);
      else neutral.multiplyScalar(0.75 + (i % 10) * 0.025);
      neutralColors[i3] = neutral.r;
      neutralColors[i3 + 1] = neutral.g;
      neutralColors[i3 + 2] = neutral.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(galaxyPos, 3));
    geometry.setAttribute('aSphere', new THREE.BufferAttribute(spherePos, 3));
    geometry.setAttribute('aTerrain', new THREE.BufferAttribute(terrainPos, 3));
    geometry.setAttribute('aGalaxyColor', new THREE.BufferAttribute(galaxyColors, 3));
    geometry.setAttribute('aNeutralColor', new THREE.BufferAttribute(neutralColors, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const mainMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uToSphere: { value: 0 },
        uToTerrain: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isMobile ? 1.45 : 2) },
        uGlowScale: { value: 1 },
        uWarpBoost: { value: 0 }
      },
      vertexShader: `
        attribute vec3 aSphere;
        attribute vec3 aTerrain;
        attribute vec3 aGalaxyColor;
        attribute vec3 aNeutralColor;
        attribute float aSeed;
        attribute float aSize;

        uniform float uTime;
        uniform float uToSphere;
        uniform float uToTerrain;
        uniform float uPixelRatio;
        uniform float uGlowScale;
        uniform float uWarpBoost;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float gAngle = uTime * 0.14;
          mat2 gRot = mat2(cos(gAngle), -sin(gAngle), sin(gAngle), cos(gAngle));
          vec3 gPos = position;
          gPos.xz = gRot * gPos.xz;
          float tilt = 0.24;
          mat2 gTilt = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt));
          gPos.yz = gTilt * gPos.yz;

          float sAngle = uTime * 0.11;
          mat2 sRot = mat2(cos(sAngle), -sin(sAngle), sin(sAngle), cos(sAngle));
          vec3 sPos = aSphere;
          sPos.xz = sRot * sPos.xz;
          float breathe = 1.0 + sin(uTime * 1.15 + aSeed) * 0.045;
          sPos *= breathe;

          vec3 tPos = aTerrain;
          float wave1 = sin(tPos.x * 0.095 + uTime * 0.55) * 3.1;
          float wave2 = cos(tPos.z * 0.11 - uTime * 0.42) * 2.7;
          float wave3 = sin((tPos.x + tPos.z) * 0.055 + uTime * 0.35) * 1.8;
          tPos.y += wave1 + wave2 + wave3;

          vec3 mixedPos = mix(gPos, sPos, uToSphere);
          mixedPos = mix(mixedPos, tPos, uToTerrain);
          mixedPos.y += sin(uTime * 0.9 + aSeed * 2.0) * 0.14;

          float colorMix = clamp(uToSphere * 0.85 + uToTerrain * 0.15, 0.0, 1.0);
          vColor = mix(aGalaxyColor, aNeutralColor, colorMix);

          vec4 mvPosition = modelViewMatrix * vec4(mixedPos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dist = max(-mvPosition.z, 1.0);
          float twinkle = 0.72 + 0.28 * sin(uTime * 2.1 + aSeed * 5.0);
          float warpSize = 1.0 + uWarpBoost * 0.9;
          gl_PointSize = (aSize * 82.0 * uPixelRatio * uGlowScale * warpSize) / dist;
          gl_PointSize = clamp(gl_PointSize, 1.1, 34.0);
          float depthFade = 1.0 - smoothstep(22.0, 135.0, dist);
          vAlpha = (0.35 + 0.65 * twinkle) * depthFade;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float core = 1.0 - smoothstep(0.0, 0.22, d);
          float halo = 1.0 - smoothstep(0.04, 0.5, d);
          float strength = halo * 0.7 + core * 0.9;
          vec3 finalColor = mix(vColor, vec3(1.0), core * 0.55);
          gl_FragColor = vec4(finalColor, strength * vAlpha);
        }
      `
    });

    const mainPoints = new THREE.Points(geometry, mainMaterial);
    scene.add(mainPoints);

    const starPositions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 180;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 120;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({
      size: 0.42,
      color: 0xdff5ea,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const starPoints = new THREE.Points(starGeometry, starMaterial);
    scene.add(starPoints);

    const coreTexture = createGlowTexture(
      'rgba(195,255,215,0.95)',
      'rgba(0,255,127,0.35)'
    );
    const coreMaterial = new THREE.SpriteMaterial({
      map: coreTexture,
      color: THEME.core,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const coreSprite = new THREE.Sprite(coreMaterial);
    coreSprite.position.set(0, -1.6, 0);
    coreSprite.scale.set(14, 14, 1);
    scene.add(coreSprite);

    const ringGeometry1 = new THREE.RingGeometry(2.6, 2.74, 96);
    const ringMaterial1 = new THREE.MeshBasicMaterial({
      color: THEME.core,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMesh1 = new THREE.Mesh(ringGeometry1, ringMaterial1);
    scene.add(ringMesh1);

    const ringGeometry2 = new THREE.RingGeometry(3.8, 3.9, 96);
    const ringMesh2 = new THREE.Mesh(ringGeometry2, ringMaterial1.clone());
    ringMesh2.rotation.x = Math.PI * 0.36;
    ringMesh2.rotation.y = Math.PI * 0.14;
    scene.add(ringMesh2);

    const state = {
      scrollProgress: 0,
      smoothScroll: 0,
      mouseX: 0,
      mouseY: 0,
      smoothMouseX: 0,
      smoothMouseY: 0,
      speed: 1,
      glow: 1,
      depth: 1
    };

    let smoothSphere = 0;
    let smoothTerrain = 0;
    let smoothWarp = 0;
    let smoothCamX = 0;
    let smoothCamY = 8.5;
    let smoothCamZ = 27.5;
    let smoothLookY = -1.5;
    let lastRender = 0;
    const clock = new THREE.Clock();

    function clamp01(value) {
      return Math.max(0, Math.min(1, value));
    }

    function easeInOutCubic(value) {
      return value < 0.5
        ? 4 * value * value * value
        : 1 - Math.pow(-2 * value + 2, 3) / 2;
    }

    function updateScrollProgress() {
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      state.scrollProgress = maxScroll > 0
        ? clamp01(window.scrollY / maxScroll)
        : 0;
    }

    function handleResize() {
      const width = window.innerWidth;
      const height = Math.max(window.innerHeight, 1);
      camera.aspect = width / height;
      camera.fov = width < 640 ? 64 : (width < 1024 ? 61 : 58);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.45 : 2);
      renderer.setPixelRatio(pixelRatio);
      mainMaterial.uniforms.uPixelRatio.value = pixelRatio;
      updateScrollProgress();
    }

    function renderFrame() {
      if (disposed || document.hidden) {
        frameId = 0;
        return;
      }

      frameId = requestAnimationFrame(renderFrame);
      const now = performance.now();
      if (now - lastRender < (isMobile ? 33 : 16)) return;
      lastRender = now;

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const dScroll = 1 - Math.exp(-5.2 * dt);
      const dMouse = 1 - Math.exp(-4.5 * dt);
      const dMorph = 1 - Math.exp(-4.2 * dt);
      const dCamera = 1 - Math.exp(-4.8 * dt);

      state.smoothScroll += (state.scrollProgress - state.smoothScroll) * dScroll;
      state.smoothMouseX += (state.mouseX - state.smoothMouseX) * dMouse;
      state.smoothMouseY += (state.mouseY - state.smoothMouseY) * dMouse;

      const progress = state.smoothScroll;
      const targetSphere = easeInOutCubic(clamp01((progress - 0.10) / 0.18));
      const targetTerrain = easeInOutCubic(clamp01((progress - 0.44) / 0.18));
      const warpIn = clamp01((progress - 0.32) / 0.10);
      const warpOut = 1 - clamp01((progress - 0.42) / 0.10);
      const targetWarp = warpIn * warpOut;

      smoothSphere += (targetSphere - smoothSphere) * dMorph;
      smoothTerrain += (targetTerrain - smoothTerrain) * dMorph;
      smoothWarp += (targetWarp - smoothWarp) * dMorph;

      mainMaterial.uniforms.uTime.value = elapsed;
      mainMaterial.uniforms.uToSphere.value = smoothSphere;
      mainMaterial.uniforms.uToTerrain.value = smoothTerrain;
      mainMaterial.uniforms.uGlowScale.value = state.glow;
      mainMaterial.uniforms.uWarpBoost.value = smoothWarp;

      const px = state.smoothMouseX * 4.2 * state.depth;
      const py = -state.smoothMouseY * 2.6 * state.depth;
      const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      const portraitBoost = aspect < 1
        ? (1 - aspect) * 26
        : (aspect < 1.35 ? (1.35 - aspect) * 10 : 0);

      const galaxyCameraY = 8.5;
      const galaxyCameraZ = 27.5 + portraitBoost;
      const sphereCameraY = 0.5;
      const sphereCameraZ = 25 + portraitBoost * 0.85;
      const terrainCameraY = 5.5;
      const terrainCameraZ = 34 + portraitBoost * 0.45;

      let targetCameraY = THREE.MathUtils.lerp(galaxyCameraY, sphereCameraY, smoothSphere);
      targetCameraY = THREE.MathUtils.lerp(targetCameraY, terrainCameraY, smoothTerrain) + py;
      let targetCameraZ = THREE.MathUtils.lerp(galaxyCameraZ, sphereCameraZ, smoothSphere);
      targetCameraZ = THREE.MathUtils.lerp(targetCameraZ, terrainCameraZ, smoothTerrain);
      targetCameraZ -= smoothWarp * (18.5 + portraitBoost * 0.35);

      smoothCamX += (px - smoothCamX) * dCamera;
      smoothCamY += (targetCameraY - smoothCamY) * dCamera;
      smoothCamZ += (targetCameraZ - smoothCamZ) * dCamera;
      camera.position.set(smoothCamX, smoothCamY, smoothCamZ);

      const lookY = THREE.MathUtils.lerp(-1.5, 0, smoothSphere);
      const targetLookY = THREE.MathUtils.lerp(lookY, -4.2, smoothTerrain);
      smoothLookY += (targetLookY - smoothLookY) * dCamera;
      camera.lookAt(0, smoothLookY, 0);

      starPoints.rotation.y = elapsed * 0.015;
      starPoints.rotation.x = Math.sin(elapsed * 0.02) * 0.04;

      const coreScale = THREE.MathUtils.lerp(13.5, 9.2, smoothSphere) +
        Math.sin(elapsed * 2.1) * 1.1;
      const coreFade = (1 - smoothTerrain) * (1 - smoothWarp * 0.25);
      coreSprite.position.y = THREE.MathUtils.lerp(-1.6, 0, smoothSphere);
      coreSprite.scale.set(
        coreScale + smoothWarp * 9,
        coreScale + smoothWarp * 9,
        1
      );
      coreSprite.material.opacity = clamp01(coreFade * 0.92);

      const ringOpacity = clamp01(
        (smoothSphere * 0.35 + smoothWarp * 0.55) * (1 - smoothTerrain)
      );
      ringMesh1.material.opacity = ringOpacity;
      ringMesh2.material.opacity = ringOpacity * 0.72;
      const ringExpand = 1 + smoothWarp * 2.6 + Math.sin(elapsed * 1.4) * 0.06;
      ringMesh1.scale.set(ringExpand, ringExpand, 1);
      ringMesh2.scale.set(ringExpand * 1.18, ringExpand * 1.18, 1);
      ringMesh1.rotation.z = elapsed * 0.28;
      ringMesh2.rotation.z = -elapsed * 0.22;

      renderer.render(scene, camera);
    }

    function resume() {
      if (!reducedMotion && !frameId && !disposed) {
        lastRender = 0;
        frameId = requestAnimationFrame(renderFrame);
      }
    }

    updateScrollProgress();
    window.addEventListener('scroll', updateScrollProgress, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch' || reducedMotion) return;
      state.mouseX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      state.mouseY = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      cursorGlow.style.left = event.clientX + 'px';
      cursorGlow.style.top = event.clientY + 'px';
      cursorGlow.classList.add('visible');
    }, { passive: true });

    document.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') cursorGlow.classList.remove('visible');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
      } else {
        updateScrollProgress();
        if (reducedMotion) renderer.render(scene, camera);
        else resume();
      }
    });

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
    }, false);

    window.addEventListener('beforeunload', () => {
      disposed = true;
      if (frameId) cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', updateScrollProgress);
      window.removeEventListener('resize', handleResize);
      geometry.dispose();
      mainMaterial.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      coreTexture.dispose();
      coreMaterial.dispose();
      ringGeometry1.dispose();
      ringMesh1.material.dispose();
      ringGeometry2.dispose();
      ringMesh2.material.dispose();
      renderer.dispose();
    }, { once: true });

    handleResize();

    // Render one frame immediately. Respect reduced-motion preferences by staying static.
    renderer.render(scene, camera);
    if (!reducedMotion) resume();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => loadThree(startScene), { once: true });
  } else {
    loadThree(startScene);
  }
})();
