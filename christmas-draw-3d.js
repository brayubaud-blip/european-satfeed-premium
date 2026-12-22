/* EUROPEAN SATFEED PREMIUM — true 3D Christmas draw stage (Three.js/WebGL).
   If WebGL or the CDN is unavailable, the original scene remains as a fallback. */
(() => {
  "use strict";
  const CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
  let THREE_PROMISE;
  const loadThree = () => THREE_PROMISE ||= import(CDN);

  function makePaperTexture(THREE, label) {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 256;
    const c = canvas.getContext("2d");
    c.fillStyle = "#f4e8c9"; c.fillRect(0,0,512,256);
    c.fillStyle = "#d5c29e"; c.fillRect(0,0,512,12); c.fillRect(0,244,512,12);
    c.fillStyle = "#5b4630"; c.font = "bold 34px Georgia"; c.textAlign = "center";
    c.fillText(label,256,145);
    c.strokeStyle = "#b69b6b"; c.lineWidth = 3; c.strokeRect(12,12,488,232);
    return new THREE.CanvasTexture(canvas);
  }

  async function mount(sceneRoot) {
    const stage = sceneRoot.querySelector(".esp-draw-stage");
    if (!stage || stage.dataset.webglMounted) return;
    stage.dataset.webglMounted = "loading";
    try {
      const THREE = await loadThree();
      if (!stage.isConnected) return;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
      camera.position.set(0, 1.05, 8.6);
      camera.lookAt(0, .35, 0);

      const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, powerPreference:"high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.className = "esp-webgl-canvas";
      stage.append(renderer.domElement);
      stage.classList.add("esp-webgl-ready");

      scene.add(new THREE.HemisphereLight(0xe5f5ff,0x382116,2.1));
      const key = new THREE.DirectionalLight(0xffe6bd,3.2); key.position.set(-3,6,5); scene.add(key);
      const rim = new THREE.PointLight(0x9bd9ff,38,12); rim.position.set(-3,2,1); scene.add(rim);
      const warm = new THREE.PointLight(0xffbd62,32,12); warm.position.set(3,3,2); scene.add(warm);

      const gold = new THREE.MeshPhysicalMaterial({color:0xd9ae5d,metalness:.82,roughness:.22,clearcoat:.8});
      const brightGold = new THREE.MeshPhysicalMaterial({color:0xffe4a0,metalness:.72,roughness:.18,clearcoat:1});
      const red = new THREE.MeshPhysicalMaterial({color:0x9d1526,metalness:.16,roughness:.26,clearcoat:1,clearcoatRoughness:.16});
      const redSide = new THREE.MeshPhysicalMaterial({color:0x5c0b18,metalness:.12,roughness:.32,clearcoat:.65});
      const glass = new THREE.MeshPhysicalMaterial({color:0xd8f6ec,metalness:0,roughness:.055,transmission:.94,thickness:.22,ior:1.47,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false});
      const glassEdge = new THREE.MeshPhysicalMaterial({color:0xc9f0e2,metalness:.04,roughness:.08,transmission:.75,thickness:.12,transparent:true,opacity:.48});
      const paperMat = new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,"SATFEED DRAW"),roughness:.84,side:THREE.DoubleSide});

      // Jar: open glass cylinder with a thick base, rolled rim and visible paper slips.
      const jar = new THREE.Group(); jar.position.set(-1.45,.05,0); scene.add(jar);
      const jarWall = new THREE.Mesh(new THREE.CylinderGeometry(.78,.78,2.12,72,1,true),glass);
      jarWall.position.y=1.08; jar.add(jarWall);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.78,.78,.12,72),glassEdge); base.position.y=.04; jar.add(base);
      const rimRing = new THREE.Mesh(new THREE.TorusGeometry(.78,.075,16,72),glassEdge); rimRing.rotation.x=Math.PI/2; rimRing.position.y=2.14; jar.add(rimRing);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(.69,.69,.16,72),glassEdge); neck.position.y=2.15; jar.add(neck);
      const lid = new THREE.Group(); lid.position.y=2.28; jar.add(lid);
      const lidDisk = new THREE.Mesh(new THREE.CylinderGeometry(.73,.73,.13,72),gold); lid.add(lidDisk);
      const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(.69,.73,.035,72),brightGold); lidTop.position.y=.082; lid.add(lidTop);
      const lidBand = new THREE.Mesh(new THREE.TorusGeometry(.71,.035,12,72),brightGold); lidBand.rotation.x=Math.PI/2; lidBand.position.y=-.055; lid.add(lidBand);

      const slips=[];
      for(let i=0;i<20;i++){
        const card = new THREE.Mesh(new THREE.PlaneGeometry(.42,.2),paperMat.clone());
        card.material.map=makePaperTexture(THREE,["NJR","GOAT","SATFEED","PREMIUM"][i%4]);
        card.position.set(Math.sin(i*2.4)*.43,.34+(i%5)*.31,Math.cos(i*1.7)*.4);
        card.rotation.set((i%3)*.18, i*.7, (i%5-2)*.18);
        jar.add(card); slips.push(card);
      }

      // Gift: bevelled-looking physical box, separate hinged lid, raised satin ribbons and bow.
      const gift = new THREE.Group(); gift.position.set(1.48,0,0); scene.add(gift);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.72,1.35,1.5),red);
      body.position.y=.72; gift.add(body);
      const frontFace = new THREE.Mesh(new THREE.BoxGeometry(.27,1.37,.025),brightGold); frontFace.position.set(0,.72,.765); gift.add(frontFace);
      const sideRibbon = new THREE.Mesh(new THREE.BoxGeometry(1.74,1.37,.025),gold); sideRibbon.rotation.y=Math.PI/2; sideRibbon.position.set(.875,.72,0); gift.add(sideRibbon);
      const lidPivot = new THREE.Group(); lidPivot.position.set(0,1.43,-.73); gift.add(lidPivot);
      const lidBox = new THREE.Mesh(new THREE.BoxGeometry(1.88,.25,1.62),red); lidBox.position.set(0,.02,.78); lidPivot.add(lidBox);
      const lidRibbon = new THREE.Mesh(new THREE.BoxGeometry(.28,.27,1.65),brightGold); lidRibbon.position.set(0,.02,.78); lidPivot.add(lidRibbon);
      const topRibbon = new THREE.Mesh(new THREE.BoxGeometry(1.9,.035,.16),gold); topRibbon.position.set(0,.16,.78); lidPivot.add(topRibbon);
      const bow = new THREE.Group(); bow.position.set(0,.32,.78); lidPivot.add(bow);
      for(const s of [-1,1]){
        const loop = new THREE.Mesh(new THREE.TorusGeometry(.23,.075,18,40,.95*Math.PI),brightGold);
        loop.rotation.z=s*.48; loop.scale.set(1,.72,1); loop.position.x=s*.19; bow.add(loop);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(.13,24,16),gold); bow.add(knot);
      const tails = new THREE.Mesh(new THREE.BoxGeometry(.16,.42,.055),gold); tails.position.set(-.12,-.2,.03); tails.rotation.z=-.25; bow.add(tails);
      const boxShadow = new THREE.Mesh(new THREE.CircleGeometry(1.35,48),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.24}));
      boxShadow.rotation.x=-Math.PI/2; boxShadow.position.set(0,.012,0); gift.add(boxShadow);

      const paper = new THREE.Mesh(new THREE.PlaneGeometry(.56,.28),paperMat);
      paper.position.set(-1.45,2.4,.15); paper.visible=false; scene.add(paper);

      const clockStart = performance.now();
      let shakeCount=0, opening=false, closedAt=0, shakeStarted=0;
      const duration=17000;
      const ease=t=>t*t*(3-2*t);
      const resize=()=>{
        const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
        renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(stage);

      const onShake = e => {
        if(!e.target.closest("#espShakeButton")) return;
        shakeCount++;
        shakeStarted=performance.now();
        if(shakeCount>=3){opening=true;closedAt=shakeStarted;}
      };
      sceneRoot.addEventListener("click",onShake,true);

      let raf=0;
      const render=now=>{
        if(!sceneRoot.isConnected){cancelAnimationFrame(raf);ro.disconnect();sceneRoot.removeEventListener("click",onShake,true);renderer.dispose();return;}
        const t=(now-clockStart)/1000;
        const ms=t*1000;
        // A slow, full axial turn: the jar reveals its cylindrical depth instead of rocking side to side.
        if(ms<8500){
          const p=Math.min(1,ms/8500);
          jar.rotation.y=p*Math.PI*3.1;
          jar.rotation.x=.06+Math.sin(t*1.9)*.055;
          jar.rotation.z=Math.sin(t*1.25)*.025;
          jar.position.y=.05+Math.sin(t*2.2)*.045;
          slips.forEach((s,i)=>{s.rotation.y+=.0015*(i%2?1:-1);s.position.y+=Math.sin(t*2+i)*.0008;});
        } else {
          jar.rotation.y=Math.PI*3.1;
          jar.rotation.x=0; jar.rotation.z=0;
          const lidP=Math.min(1,(ms-8500)/1100);
          lid.position.y=2.28+ease(lidP)*.6;
          lid.rotation.z=-ease(lidP)*.95;
          lid.rotation.x=-ease(lidP)*.28;
        }
        // The selected slip floats in a curved arc into the open gift.
        if(ms>=9800 && ms<14500){
          const p=Math.min(1,(ms-9800)/4500), q=ease(p);
          paper.visible=true;
          paper.position.set(-1.45+q*2.85,2.35+Math.sin(p*Math.PI)*.8-q*.65,.18+Math.sin(p*Math.PI)*.35);
          paper.rotation.set(p*2.2,p*5.2,p*4.4);
          const op=Math.min(1,(ms-9800)/850);
          lidPivot.rotation.x=-1.48*ease(op);
        } else if(ms>=14500 && !opening){
          paper.visible=false;
          lidPivot.rotation.x=0;
          if(!closedAt) closedAt=now;
        }
        // Three distinct physical shakes, each with a little rebound.
        if(shakeCount>0 && !opening){
          const shakeAge=(now-shakeStarted)/1000;
          const amp=[.10,.15,.2][Math.min(shakeCount-1,2)]*Math.max(0,1-shakeAge/.82);
          gift.rotation.z=Math.sin(shakeAge*34)*amp;
          gift.position.y=Math.abs(Math.sin(shakeAge*34))*amp*.42;
        }
        if(opening){
          const p=Math.min(1,(now-(closedAt||now))/1150);
          lidPivot.rotation.x=-1.55*ease(p);
          gift.rotation.z=Math.sin(t*18)*.025*(1-p);
        }
        renderer.render(scene,camera);
        raf=requestAnimationFrame(render);
      };
      stage.dataset.webglMounted="ready";
      raf=requestAnimationFrame(render);
    } catch(err) {
      stage.dataset.webglMounted="fallback";
      console.warn("[Satfeed 3D draw] WebGL unavailable; using CSS fallback.",err);
    }
  }

  const watch = new MutationObserver(() => {
    const root=document.getElementById("esp-draw-scene");
    if(root && !root.dataset.webgl3d) {
      root.dataset.webgl3d="loading";
      mount(root);
    }
  });
  watch.observe(document.documentElement,{childList:true,subtree:true});
})();
