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
      const camera = new THREE.PerspectiveCamera(46, 1, .1, 100);
      camera.position.set(0, 1.8, 9.5);
      camera.lookAt(0, 1.05, -.55);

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
      // 3D Christmas-room dressing behind the jar and gift.
      const roomMat = new THREE.MeshStandardMaterial({color:0x241a1c,roughness:.92});
      const floorMat = new THREE.MeshStandardMaterial({color:0x49302a,roughness:.78});
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(13,8),roomMat);
      wall.position.set(0,2.1,-3.3); scene.add(wall);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(13,8),floorMat);
      floor.rotation.x=-Math.PI/2; floor.position.set(0,-.08,0); scene.add(floor);
      const mantle = new THREE.Mesh(new THREE.BoxGeometry(1.7,.18,.42),gold);
      mantle.position.set(-3.65,1.52,-1.7); scene.add(mantle);
      const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.42,1.18,.28),new THREE.MeshStandardMaterial({color:0x171113,roughness:.9}));
      hearth.position.set(-3.65,.83,-1.82); scene.add(hearth);
      const fire = new THREE.Group(); fire.position.set(-3.65,.55,-1.62); scene.add(fire);
      for(let i=0;i<5;i++){
        const flame = new THREE.Mesh(new THREE.ConeGeometry(.12+i*.012,.48+i*.05,12),new THREE.MeshBasicMaterial({color:i%2?0xff8a24:0xffd05a}));
        flame.position.set((i-2)*.13,.18+(i%2)*.08,0); fire.add(flame);
      }
      const tree = new THREE.Group(); tree.position.set(3.55,0,-1.55); scene.add(tree);
      for(let i=0;i<4;i++){
        const tier = new THREE.Mesh(new THREE.ConeGeometry(.9-i*.16,.85,12),new THREE.MeshStandardMaterial({color:0x174c39,roughness:.82}));
        tier.position.y=.48+i*.48; tree.add(tier);
      }
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(.18),brightGold); star.position.y=2.48; tree.add(star);
      for(let i=0;i<13;i++){
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),new THREE.MeshBasicMaterial({color:[0xffd16a,0xd92c3c,0x6bb8ff][i%3]}));
        const a=i*2.4, y=.35+(i%5)*.4; bulb.position.set(Math.cos(a)*(.72-y*.19),y,Math.sin(a)*(.42-y*.11)); tree.add(bulb);
      }
      for(let i=0;i<3;i++){
        const present = new THREE.Mesh(new THREE.BoxGeometry(.48,.4,.42),i%2?red:gold);
        present.position.set(3.15+i*.42,.2,-1.05); scene.add(present);
      }
      const sofaMat = new THREE.MeshStandardMaterial({color:0x6b2630,roughness:.86});
      const sofa = new THREE.Group(); sofa.position.set(0,.05,-2.35); sofa.scale.set(1.15,1,1); scene.add(sofa);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4,.42,.8),sofaMat); seat.position.y=.48; sofa.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4,1.05,.28),sofaMat); back.position.set(0,1.12,-.32); sofa.add(back);
      for(const x of [-1.12,1.12]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.3,.72,.82),sofaMat);arm.position.set(x,.76,0);sofa.add(arm);}
      const table = new THREE.Mesh(new THREE.CylinderGeometry(.56,.62,.12,32),gold); table.position.set(1.85,.48,-1.35); scene.add(table);
      const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,.48,16),gold); tableLeg.position.set(1.85,.23,-1.35); scene.add(tableLeg);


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
                const foldedGeometry=new THREE.IcosahedronGeometry(.105,1);
        const foldedMaterial=new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,["NJR","GOAT","SATFEED","PREMIUM"][i%4]),roughness:.92});
        const card=new THREE.Mesh(foldedGeometry,foldedMaterial);
        card.scale.set(1,.72,.9);
        card.position.set(Math.sin(i*2.4)*.43,.34+(i%5)*.31,Math.cos(i*1.7)*.4);
        card.rotation.set((i%3)*.8,i*.7,(i%5-2)*.55);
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

      // A single mesh morphs from a crumpled paper ball into a flat golden ticket.
      const cols=24, rows=12, vertices=(cols+1)*(rows+1);
      const positions=new Float32Array(vertices*3), flatPositions=new Float32Array(vertices*3), uvs=new Float32Array(vertices*2);
      const indices=[];
      for(let y=0;y<=rows;y++) for(let x=0;x<=cols;x++){
        const u=x/cols,v=y/rows,phi=(v-.5)*Math.PI,theta=u*Math.PI*2;
        const fold=1+.14*Math.sin(theta*7+phi*11)*Math.cos(theta*13-phi*5);
        const k=(y*(cols+1)+x),p=k*3,uv=k*2;
        positions[p]=Math.sin(phi)*Math.cos(theta)*.23*fold;
        positions[p+1]=Math.sin(phi)*Math.sin(theta)*.23*fold;
        positions[p+2]=Math.cos(phi)*.23*fold;
        flatPositions[p]=(u-.5)*1.75;flatPositions[p+1]=(v-.5)*.88;flatPositions[p+2]=.018*Math.sin(u*Math.PI*2)*Math.sin(v*Math.PI);
        uvs[uv]=u;uvs[uv+1]=v;
        if(x<cols&&y<rows){const a=k,b=k+1,d=k+cols+1,e=d+1;indices.push(a,b,d,b,e,d);}
      }
      const morphGeometry=new THREE.BufferGeometry();
      morphGeometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
      morphGeometry.setAttribute("uv",new THREE.BufferAttribute(uvs,2));
      morphGeometry.setIndex(indices);morphGeometry.computeVertexNormals();
      morphGeometry.userData.flatPositions=flatPositions;
      const paper=new THREE.Mesh(morphGeometry,paperMat);
      paper.position.set(1.48,1.15,.85);paper.visible=false;scene.add(paper);
      const ticketCanvas=document.createElement("canvas");ticketCanvas.width=1024;ticketCanvas.height=512;
      const ticketCtx=ticketCanvas.getContext("2d");
      const ticketTexture=new THREE.CanvasTexture(ticketCanvas);ticketTexture.colorSpace=THREE.SRGBColorSpace;
      const ticketMat=new THREE.MeshStandardMaterial({map:ticketTexture,metalness:.68,roughness:.27,side:THREE.DoubleSide});
      const drawTicket=winner=>{
        const g=ticketCtx.createLinearGradient(0,0,1024,512);
        g.addColorStop(0,"#8b5a16");g.addColorStop(.28,"#f7d77c");g.addColorStop(.55,"#c18a2e");g.addColorStop(.8,"#ffe7a0");g.addColorStop(1,"#8a5b18");
        ticketCtx.fillStyle=g;ticketCtx.fillRect(0,0,1024,512);
        ticketCtx.strokeStyle="#fff0bd";ticketCtx.lineWidth=12;ticketCtx.strokeRect(24,24,976,464);
        ticketCtx.strokeStyle="rgba(90,48,8,.55)";ticketCtx.lineWidth=3;ticketCtx.strokeRect(46,46,932,420);
        ticketCtx.textAlign="center";ticketCtx.fillStyle="#54300d";
        ticketCtx.font="bold 42px Georgia";ticketCtx.fillText("EUROPEAN SATFEED PREMIUM",512,118);
        ticketCtx.font="bold 34px Georgia";ticketCtx.fillText("CHRISTMAS WINNER",512,190);
        ticketCtx.font="bold 88px Georgia";ticketCtx.fillText(String(winner||"WINNER").slice(0,22),512,315);
        ticketCtx.font="28px Georgia";ticketCtx.fillText("ONE DRAW · ONE WINNER · 2026",512,390);
        ticketTexture.needsUpdate=true;
      };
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
      const onReveal = e => {
        const winner=e.detail?.winnerName||"WINNER";
        drawTicket(winner);
        opening=true;closedAt=performance.now();
        paper.visible=true;
        const start=performance.now();
        const from=paper.geometry.attributes.position.array.slice();
        const to=paper.geometry.userData.flatPositions;
        let switched=false;
        const unfold=now=>{
          if(!sceneRoot.isConnected)return;
          const p=Math.min(1,(now-start)/1650),q=ease(p);
          const attr=paper.geometry.attributes.position;
          for(let i=0;i<attr.array.length;i++)attr.array[i]=from[i]+(to[i]-from[i])*q;
          attr.needsUpdate=true;paper.geometry.computeVertexNormals();
          paper.position.set(1.48-q*1.48,1.15+q*.22,.85+q*2.35);
          paper.scale.setScalar(.9+q*.48);
          paper.rotation.set(q*2.1,(1-q)*3.1,(1-q)*4.4);
          if(!switched&&p>.48){paper.material=ticketMat;switched=true;}
          if(p<1)requestAnimationFrame(unfold);
        };
        requestAnimationFrame(unfold);
      };
      sceneRoot.addEventListener("esp:draw-reveal",onReveal);

      let raf=0;
      const render=now=>{
        if(!sceneRoot.isConnected){cancelAnimationFrame(raf);ro.disconnect();sceneRoot.removeEventListener("click",onShake,true);sceneRoot.removeEventListener("esp:draw-reveal",onReveal);renderer.dispose();return;}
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
