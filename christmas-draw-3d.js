/* EUROPEAN SATFEED PREMIUM — true 3D Christmas draw stage (Three.js/WebGL).
   The legacy 2D animation is never used as a fallback. */
(() => {
  "use strict";
  const THREE_CDNS = [
    "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
    "https://unpkg.com/three@0.170.0/build/three.module.js",
    "https://esm.sh/three@0.170.0?bundle"
  ];
  let THREE_PROMISE;
  const loadThree = () => THREE_PROMISE ||= (async () => {
    if (window.THREE?.WebGLRenderer && window.THREE?.Scene) return window.THREE;
    // Load the pinned Three.js engine from this same site first. This avoids
    // external CDN failures that previously left the old CSS animation visible.
    try {
      const THREE = await import("/three.module.js?v=20261224-01");
      if (THREE?.WebGLRenderer && THREE?.Scene) {
        console.info("[Satfeed 3D draw] Local Three.js engine loaded.");
        return THREE;
      }
      throw new Error("Local Three.js module has no WebGL exports.");
    } catch (localError) {
      console.warn("[Satfeed 3D draw] Local engine unavailable; trying external module mirrors.", localError);
    }
    let lastError;
    for (const url of THREE_CDNS) {
      try {
        const THREE = await import(url);
        if (!THREE?.WebGLRenderer || !THREE?.Scene) throw new Error("Three.js module loaded without its WebGL exports.");
        console.info("[Satfeed 3D draw] Three.js module loaded:", url);
        return THREE;
      } catch (error) {
        lastError = error;
        console.warn("[Satfeed 3D draw] Three.js source unavailable; trying next source.", url, error);
      }
    }
    throw lastError || new Error("All Three.js sources failed.");
  })();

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
    const drawOptions = window.ESP_CHRISTMAS_DRAW_OPTIONS || {};
    const stage = sceneRoot.querySelector(".esp-draw-stage");
    const roomFrame = sceneRoot.querySelector(".esp-draw-room");
    if (!stage || !roomFrame || stage.dataset.webglMounted) return;
    stage.dataset.webglMounted = "loading";
    // Keep the complete room visible immediately as the clean startup scene.
    // WebGL replaces it only after its first successful frame.
    roomFrame.classList.add("esp-webgl-loading");
    roomFrame.classList.remove("esp-webgl-fallback","esp-webgl-room-ready");
    if(!document.getElementById("esp-webgl-loading-style")){
      const loadingStyle=document.createElement("style");
      loadingStyle.id="esp-webgl-loading-style";
      loadingStyle.textContent=".esp-draw-room.esp-webgl-room-ready>.esp-draw-stage{visibility:hidden!important;opacity:0!important;pointer-events:none!important}";
      document.head.append(loadingStyle);
    }
    let rendererRef = null;
    let threeModuleLoaded = false;
    try {
      const THREE = await loadThree();
      threeModuleLoaded = true;
      if (!stage.isConnected) return;
      if (sceneRoot.dataset.drawFallback === "1") {
        roomFrame.classList.remove("esp-webgl-loading");
        return;
      }
      const scene = new THREE.Scene();
      // Frame the complete living room (not only the jar and gift in the foreground).
      const camera = new THREE.PerspectiveCamera(38, 1, .1, 120);
      camera.position.set(0, 2.7, 13.2);
      camera.lookAt(0, 2.65, -.7);

      const isCompact = window.matchMedia("(max-width: 700px)").matches;
      const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:!isCompact, powerPreference:"high-performance" });
      rendererRef = renderer;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.2 : 1.6));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = true;
      renderer.localClippingEnabled=true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x000000, 0);
      renderer.setClearAlpha(0);
      renderer.autoClear=true;
      renderer.domElement.className = "esp-webgl-canvas";
      Object.assign(renderer.domElement.style,{position:"absolute",inset:"0",width:"100%",height:"100%",zIndex:"6",pointerEvents:"none",opacity:"0",background:"transparent",transition:"opacity .16s ease"});
      roomFrame.append(renderer.domElement);

      scene.add(new THREE.HemisphereLight(0xe5f5ff,0x382116,2.1));
      const key = new THREE.DirectionalLight(0xffe6bd,3.2); key.position.set(-3,6,5); key.castShadow=true; key.shadow.mapSize.set(isCompact?768:1280,isCompact?768:1280); key.shadow.camera.left=-8; key.shadow.camera.right=8; key.shadow.camera.top=7; key.shadow.camera.bottom=-4; key.shadow.bias=-.00018; scene.add(key);
      const rim = new THREE.PointLight(0x9bd9ff,38,12); rim.position.set(-3,2,1); scene.add(rim);
      const warm = new THREE.PointLight(0xffbd62,32,12); warm.position.set(3,3,2); scene.add(warm);

      const gold = new THREE.MeshPhysicalMaterial({color:0xd9ae5d,metalness:.82,roughness:.22,clearcoat:.8});
      const brightGold = new THREE.MeshPhysicalMaterial({color:0xffe4a0,metalness:.72,roughness:.18,clearcoat:1});
      const red = new THREE.MeshPhysicalMaterial({color:0x9d1526,metalness:.16,roughness:.26,clearcoat:1,clearcoatRoughness:.16});
      const redSide = new THREE.MeshPhysicalMaterial({color:0x5c0b18,metalness:.12,roughness:.32,clearcoat:.65});
      const glass = new THREE.MeshPhysicalMaterial({color:0xd8f6ec,metalness:0,roughness:.055,transmission:.94,thickness:.22,ior:1.47,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false});
      const glassEdge = new THREE.MeshPhysicalMaterial({color:0xc9f0e2,metalness:.04,roughness:.08,transmission:.75,thickness:.12,transparent:true,opacity:.48});
      const paperMat = new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,"SATFEED DRAW"),roughness:.84,side:THREE.DoubleSide});
      // Full Winterfest-style 3D living room: architectural shell, windows, woodwork,
      // warm fireplace, layered furniture, Christmas tree, rug and gift staging.
      const mat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness});
      const roomMat=mat(0x244438,.92), panelMat=mat(0x315747,.86), trimMat=mat(0x98724c,.72);
      const floorMat=mat(0x4c392a,.78), darkWood=mat(0x26352c,.88), rugMat=mat(0x7b2027,.96);
      const wall=new THREE.Mesh(new THREE.BoxGeometry(13,8,.34),roomMat);
      wall.position.set(0,2.1,-3.3);scene.add(wall);
      // Tongue-and-groove wall panels and timber framing make this read as a house interior.
      for(let x=-5.7;x<=5.7;x+=.62){
        const strip=new THREE.Mesh(new THREE.BoxGeometry(.035,4.25,.075),panelMat);
        strip.position.set(x,1.95,-3.08);scene.add(strip);
      }
      for(const y of [.05,3.98]){
        const beam=new THREE.Mesh(new THREE.BoxGeometry(12.5,.16,.18),darkWood);
        beam.position.set(0,y,-2.94);scene.add(beam);
      }
      for(const x of [-5.95,5.95]){
        const post=new THREE.Mesh(new THREE.BoxGeometry(.2,4.1,.2),darkWood);
        post.position.set(x,1.98,-2.92);scene.add(post);
      }
      // Wooden floorboards with visible seams, plus a foreground rug.
      const floor=new THREE.Mesh(new THREE.PlaneGeometry(13,9),floorMat);
      floor.rotation.x=-Math.PI/2;floor.position.set(0,-.08,-.1);scene.add(floor);
      for(let z=-4;z<4;z+=.42){
        const seam=new THREE.Mesh(new THREE.BoxGeometry(12.8,.012,.018),darkWood);
        seam.position.set(0,-.065,z);scene.add(seam);
      }
      for(let x=-5.8;x<5.8;x+=1.25){
        const seam=new THREE.Mesh(new THREE.BoxGeometry(.018,.012,.4),darkWood);
        seam.position.set(x,-.064,-2.1);scene.add(seam);
      }
      const rug=new THREE.Mesh(new THREE.BoxGeometry(6.6,.035,3.1),rugMat);
      rug.position.set(0,-.035,.1);scene.add(rug);
      const rugBorder=new THREE.Mesh(new THREE.BoxGeometry(6.35,.012,2.85),brightGold);
      rugBorder.position.set(0,-.014,.1);scene.add(rugBorder);
      // A proper chalet roof closes the room overhead. Its underside has timber
      // panels, a ridge beam and exposed rafters, all visible from inside the room.
      const roofWood=mat(0x4b3026,.9), roofBoard=mat(0x79513a,.88), roofTrim=mat(0x2d201d,.92);
      const roofAngle=.225, roofDepth=11.6;
      for(const side of [-1,1]){
        const roofPanel=new THREE.Mesh(new THREE.BoxGeometry(6.75,.24,roofDepth),roofWood);
        roofPanel.position.set(side*3.12,5.53,-.05);
        roofPanel.rotation.z=side===-1?roofAngle:-roofAngle;
        roofPanel.material.side=THREE.DoubleSide;scene.add(roofPanel);
        for(let z=-5.15;z<=5.12;z+=1.28){
          const rafter=new THREE.Mesh(new THREE.BoxGeometry(6.72,.26,.2),roofTrim);
          rafter.position.set(side*3.12,5.53,z);
          rafter.rotation.z=side===-1?roofAngle:-roofAngle;scene.add(rafter);
        }
        for(let i=0;i<9;i++){
          const x=side*(.42+i*.36),y=6.18-Math.abs(x)*.225;
          const board=new THREE.Mesh(new THREE.BoxGeometry(.035,.025,11.3),roofBoard);
          board.position.set(x,y,-.04);scene.add(board);
        }
      }
      const ridge=new THREE.Mesh(new THREE.BoxGeometry(.38,.42,11.8),roofTrim);
      ridge.position.set(0,6.23,-.05);scene.add(ridge);
      const backGableShape=new THREE.Shape();
      backGableShape.moveTo(-6.35,4.77);backGableShape.lineTo(0,6.3);backGableShape.lineTo(6.35,4.77);backGableShape.closePath();
      const backGable=new THREE.Mesh(new THREE.ShapeGeometry(backGableShape),roofWood);
      backGable.position.set(0,0,-3.0);backGable.material.side=THREE.DoubleSide;scene.add(backGable);
      const frontGable=new THREE.Mesh(new THREE.ShapeGeometry(backGableShape),roofWood);
      frontGable.position.set(0,0,5.66);frontGable.material.side=THREE.DoubleSide;scene.add(frontGable);
      const gableTrim=new THREE.Mesh(new THREE.BoxGeometry(12.9,.16,.2),roofTrim);
      gableTrim.position.set(0,4.83,-2.95);scene.add(gableTrim);
      const frontGableTrim=new THREE.Mesh(new THREE.BoxGeometry(12.9,.16,.2),roofTrim);
      frontGableTrim.position.set(0,4.83,5.58);scene.add(frontGableTrim);
      // Large frosted winter window with crossbars, deep frame and snowy exterior.
      const windowGroup=new THREE.Group();windowGroup.position.set(-2.25,2.55,-3.02);scene.add(windowGroup);
      const windowFrame=mat(0x3b2724,.7), snowGlass=new THREE.MeshBasicMaterial({color:0x9db9ca,transparent:true,opacity:.7});
      // A real-looking winter view beyond the glass (blue dusk, snow and pine silhouettes).
      const winterSky=new THREE.Mesh(new THREE.PlaneGeometry(2.88,2.02),new THREE.MeshBasicMaterial({color:0x789db5}));
      winterSky.position.z=-.11;windowGroup.add(winterSky);
      for(let i=0;i<7;i++){
        const px=-1.28+i*.42, height=.42+(i%3)*.18;
        const pine=new THREE.Mesh(new THREE.ConeGeometry(.22,height,7),new THREE.MeshBasicMaterial({color:i%2?0x23483f:0x315c50}));
        pine.position.set(px,-.83+height*.48,-.075);windowGroup.add(pine);
        const snowCap=new THREE.Mesh(new THREE.ConeGeometry(.13,height*.55,7),new THREE.MeshBasicMaterial({color:0xe9f2f4}));
        snowCap.position.set(px,-.69+height*.54,-.055);windowGroup.add(snowCap);
      }
      const snowGround=new THREE.Mesh(new THREE.BoxGeometry(2.9,.2,.04),new THREE.MeshBasicMaterial({color:0xe8f0f2}));
      snowGround.position.set(0,-.98,-.035);windowGroup.add(snowGround);
      const snowflakes=[];
      for(let i=0;i<34;i++){
        const flake=new THREE.Mesh(new THREE.SphereGeometry(.012+(i%3)*.006,7,6),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8}));
        flake.position.set(-1.38+((i*37)%100)/100*2.76,-.92+((i*19)%100)/100*1.84,-.018+(i%3)*.006);
        windowGroup.add(flake);snowflakes.push(flake);
      }
      const winBack=new THREE.Mesh(new THREE.PlaneGeometry(2.9,2.05),snowGlass);windowGroup.add(winBack);
      for(const x of [-1.52,1.52]){
        const jamb=new THREE.Mesh(new THREE.BoxGeometry(.14,2.28,.2),windowFrame);jamb.position.x=x;windowGroup.add(jamb);
      }
      for(const y of [-1.1,1.1]){
        const rail=new THREE.Mesh(new THREE.BoxGeometry(3.18,.14,.2),windowFrame);rail.position.y=y;windowGroup.add(rail);
      }
      const mullionV=new THREE.Mesh(new THREE.BoxGeometry(.09,2.08,.22),windowFrame);windowGroup.add(mullionV);
      const mullionH=new THREE.Mesh(new THREE.BoxGeometry(3,.09,.22),windowFrame);windowGroup.add(mullionH);
      const snowbank=new THREE.Mesh(new THREE.BoxGeometry(3.05,.17,.25),brightGold);snowbank.position.set(0,-1.05,.1);windowGroup.add(snowbank);
      // Curtains, gathered at each side.
      for(const x of [-1.78,1.78]){
        const curtain=new THREE.Mesh(new THREE.BoxGeometry(.48,2.45,.12),mat(0x8d2630,.9));
        curtain.position.set(x,-.02,.16);windowGroup.add(curtain);
        const tie=new THREE.Mesh(new THREE.BoxGeometry(.5,.08,.15),gold);tie.position.set(x,-.35,.25);windowGroup.add(tie);
      }
      // Fireplace with stone surround, dark firebox, logs, layered flames and warm point light.
      const fireplace=new THREE.Group();fireplace.position.set(3.55,.02,-2.95);scene.add(fireplace);
      const stone=mat(0x88776c,.96), soot=mat(0x171313,.98);
      const surround=new THREE.Mesh(new THREE.BoxGeometry(2.25,2.55,.42),stone);surround.position.y=1.28;fireplace.add(surround);
      const fireplaceOpening=new THREE.Mesh(new THREE.BoxGeometry(1.48,1.42,.12),soot);fireplaceOpening.position.set(0,.82,.24);fireplace.add(fireplaceOpening);
      const mantel=new THREE.Mesh(new THREE.BoxGeometry(2.55,.2,.62),darkWood);mantel.position.set(0,2.62,.02);fireplace.add(mantel);
      // Three little stockings hanging from the mantel.
      for(let i=0;i<3;i++){
        const stocking=new THREE.Group();stocking.position.set(-.65+i*.65,2.28,.34);fireplace.add(stocking);
        const sock=new THREE.Mesh(new THREE.BoxGeometry(.2,.34,.09),i===1?mat(0x1e4c3a,.85):red);
        sock.position.y=-.12;stocking.add(sock);
        const toe=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),i===1?mat(0x1e4c3a,.85):red);
        toe.scale.set(1,.72,.72);toe.position.set(.07,-.27,.015);stocking.add(toe);
        const cuff=new THREE.Mesh(new THREE.BoxGeometry(.22,.075,.11),brightGold);cuff.position.y=.065;stocking.add(cuff);
      }
      const hearth=new THREE.Mesh(new THREE.BoxGeometry(2.7,.16,.8),stone);hearth.position.set(0,.12,.08);fireplace.add(hearth);
      const fire=new THREE.Group();fire.position.set(0,.38,.34);fireplace.add(fire);
      const logMat=mat(0x39251d,.95);
      for(let i=0;i<3;i++){
        const log=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.9,12),logMat);
        log.rotation.z=Math.PI/2;log.rotation.y=(i-1)*.18;log.position.set(0,.12+i*.07,.02+i*.035);fireplace.add(log);
      }
      for(let i=0;i<7;i++){
        const flame=new THREE.Mesh(new THREE.ConeGeometry(.12+i*.012,.5+(i%3)*.1,12),new THREE.MeshBasicMaterial({color:i%2?0xff8125:0xffd45c}));
        flame.position.set((i-3)*.17,.23+(i%2)*.08,0);fire.add(flame);
      }
      const fireGlow=new THREE.PointLight(0xff8b38,48,7);fireGlow.position.set(3.55,1.05,-1.85);scene.add(fireGlow);
      // Christmas tree with layered branches, star, ornaments and warm string lights.
      const tree=new THREE.Group();tree.position.set(-4.55,0,-2.5);scene.add(tree);
      for(let i=0;i<5;i++){
        const tier=new THREE.Mesh(new THREE.ConeGeometry(1.02-i*.13,.92,16),mat(i%2?0x174b35:0x1d5a40,.92));
        tier.position.y=.48+i*.48;tree.add(tier);
      }
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.14,.2,.55,12),darkWood);trunk.position.y=.25;tree.add(trunk);
      const star=new THREE.Mesh(new THREE.OctahedronGeometry(.2),brightGold);star.position.y=2.75;tree.add(star);
      const treeBulbs=[];
      for(let i=0;i<28;i++){
        const a=i*2.399,y=.3+(i%9)*.27,rad=.84-y*.19;
        const bulbColors=[0xffd16a,0xff2638,0x268cff,0xffefb5,0x35d879,0xff72c6];
        const bulbMat=new THREE.MeshStandardMaterial({color:bulbColors[i%bulbColors.length],emissive:bulbColors[i%bulbColors.length],emissiveIntensity:.42,toneMapped:false});
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(.028,10,8),bulbMat);
        bulb.position.set(Math.cos(a)*rad,y,Math.sin(a)*rad*.58);tree.add(bulb);
        treeBulbs.push({bulb,phase:i*.91});
      }
      // A warm spiral garland wraps the tree; each LED can sparkle independently at the reveal.
      const treeGarland=new THREE.Group();tree.add(treeGarland);
      const garlandPoints=[];
      for(let i=0;i<96;i++){
        const p=i/95, y=.28+p*2.35, a=p*Math.PI*9.5, radius=.91-(y-.28)*.24;
        garlandPoints.push(new THREE.Vector3(Math.cos(a)*radius,y,Math.sin(a)*radius*.62));
      }
      const garlandCurve=new THREE.CatmullRomCurve3(garlandPoints);
      const garlandWire=new THREE.Mesh(new THREE.TubeGeometry(garlandCurve,180,.018,6,false),new THREE.MeshStandardMaterial({color:0x1b5b3b,roughness:.72}));
      treeGarland.add(garlandWire);
      const revealBulbs=[];
      for(let i=0;i<42;i++){
        const p=i/41, y=.3+p*2.3, a=p*Math.PI*9.5, radius=.91-(y-.28)*.24;
        const bulbMat=new THREE.MeshStandardMaterial({color:0xffe6a0,emissive:0xffb52e,emissiveIntensity:.28,roughness:.2});
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(.045,12,10),bulbMat);
        bulb.position.set(Math.cos(a)*radius,y,Math.sin(a)*radius*.62);
        treeGarland.add(bulb);revealBulbs.push(bulb);
      }
      const baubles=[];
      const baubleMats=[0xb7192c,0xd9ad4e,0x174c3b,0xe8e0cb].map(color=>new THREE.MeshPhysicalMaterial({color,metalness:.58,roughness:.2,clearcoat:1}));
      for(let i=0;i<18;i++){
        const a=i*2.399,y=.48+(i%6)*.37,radius=.88-y*.2;
        const ornament=new THREE.Group();
        ornament.position.set(Math.cos(a)*radius,y,Math.sin(a)*radius*.62);
        const ball=new THREE.Mesh(new THREE.SphereGeometry(.105,18,14),baubleMats[i%baubleMats.length]);
        ornament.add(ball);
        const cap=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.055,10),brightGold);
        cap.position.y=.105;ornament.add(cap);
        const hook=new THREE.Mesh(new THREE.TorusGeometry(.045,.009,7,16,Math.PI),brightGold);
        hook.position.y=.15;ornament.add(hook);
        tree.add(ornament);baubles.push({ornament,phase:i*.83,baseY:y});
      }
      const treeLight=new THREE.PointLight(0xffc879,14,6);treeLight.position.set(-4.55,1.6,-1.45);scene.add(treeLight);
      // Sofa belongs against the LEFT wall, opposite the fireplace. Its open/front side faces +X toward the coffee table and TV on the right.
      const sofaMat=mat(0x7d2632,.88), cushionMat=mat(0xb34b48,.9);
      const sofa=new THREE.Group();
      sofa.position.set(-4.72,-.28,1.17);sofa.rotation.y=Math.PI/2;sofa.scale.set(1,1.05,1);scene.add(sofa);
      const seat=new THREE.Mesh(new THREE.BoxGeometry(2.75,.48,.88),sofaMat);seat.position.y=.5;sofa.add(seat);
      const back=new THREE.Mesh(new THREE.BoxGeometry(2.75,1.2,.3),sofaMat);back.position.set(0,1.22,-.34);sofa.add(back);
      for(const x of [-1.3,1.3]){
        const arm=new THREE.Mesh(new THREE.BoxGeometry(.34,.82,.9),sofaMat);arm.position.set(x,.78,0);sofa.add(arm);
      }
      for(const x of [-.86,.86]){
        const pillow=new THREE.Mesh(new THREE.BoxGeometry(.65,.55,.18),cushionMat);pillow.position.set(x,1.08,-.12);pillow.rotation.z=x<0?-.12:.12;sofa.add(pillow);
      }
      // Side table and small winter decorations.
      const table=new THREE.Mesh(new THREE.CylinderGeometry(.72,.78,.14,40),darkWood);table.position.set(-2.7,.43,1.35);scene.add(table);
      // A framed winter landscape and a small wreath finish the back wall.
      const picture=new THREE.Group();picture.position.set(.45,2.72,-3.02);scene.add(picture);
      const frame=new THREE.Mesh(new THREE.BoxGeometry(1.05,.78,.12),darkWood);picture.add(frame);
      const artCanvas=document.createElement("canvas");artCanvas.width=512;artCanvas.height=360;
      const art=artCanvas.getContext("2d");
      const sky=art.createLinearGradient(0,0,0,360);sky.addColorStop(0,"#263f58");sky.addColorStop(.58,"#8daeb9");sky.addColorStop(1,"#e7e5d8");
      art.fillStyle=sky;art.fillRect(0,0,512,360);
      art.fillStyle="#304c50";art.beginPath();art.moveTo(0,235);art.lineTo(105,92);art.lineTo(205,235);art.lineTo(310,75);art.lineTo(512,245);art.lineTo(512,360);art.lineTo(0,360);art.fill();
      art.fillStyle="#e9eee9";art.beginPath();art.moveTo(45,180);art.lineTo(105,92);art.lineTo(164,180);art.lineTo(125,162);art.lineTo(105,177);art.lineTo(84,157);art.closePath();art.fill();
      art.beginPath();art.moveTo(242,164);art.lineTo(310,75);art.lineTo(386,184);art.lineTo(335,160);art.lineTo(310,177);art.lineTo(282,151);art.closePath();art.fill();
      art.fillStyle="#f1eee3";art.fillRect(0,255,512,105);
      for(let i=0;i<11;i++){const x=i*53+12,h=48+(i%4)*19;art.fillStyle=i%2?"#183e38":"#245044";art.beginPath();art.moveTo(x,270-h);art.lineTo(x-23,270);art.lineTo(x+23,270);art.fill();art.fillStyle="#f0f1e9";art.beginPath();art.moveTo(x,270-h);art.lineTo(x-11,270-h*.42);art.lineTo(x+11,270-h*.42);art.fill();}
      const artTexture=new THREE.CanvasTexture(artCanvas);artTexture.colorSpace=THREE.SRGBColorSpace;
      const pictureArt=new THREE.Mesh(new THREE.PlaneGeometry(.91,.64),new THREE.MeshBasicMaterial({map:artTexture}));
      pictureArt.position.z=.067;picture.add(pictureArt);
      // Restored NJR GOAT wall branding: a clearly readable framed plaque above the winter picture.
      {
        const sign = new THREE.Group();
        sign.position.set(.45,4.12,-3.02);
        scene.add(sign);
        const frameMat = new THREE.MeshPhysicalMaterial({color:0xb98a3f,metalness:.78,roughness:.24,clearcoat:1});
        const darkMat = new THREE.MeshStandardMaterial({color:0x101a20,roughness:.48,metalness:.22});
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.42,.66,.13),frameMat);
        sign.add(frame);
        const face = new THREE.Mesh(new THREE.BoxGeometry(2.30,.54,.035),darkMat);
        face.position.z=.084;
        sign.add(face);
        const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=270;
        const ctx=canvas.getContext("2d");
        const gradient=ctx.createLinearGradient(0,0,1200,270);
        gradient.addColorStop(0,"#101a20");gradient.addColorStop(.5,"#263b42");gradient.addColorStop(1,"#101a20");
        ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,270);
        ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.shadowColor="rgba(238,194,105,.45)";ctx.shadowBlur=22;
        ctx.fillStyle="#f2d18a";ctx.font="900 112px Arial";
        ctx.fillText("NJR GOAT",600,135);
        const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
        const lettering=new THREE.Mesh(new THREE.PlaneGeometry(2.24,.50),new THREE.MeshBasicMaterial({map:texture,transparent:false,toneMapped:false}));
        lettering.position.z=.108;sign.add(lettering);
        const glow=new THREE.PointLight(0xffd18a,3.2,3.8);glow.position.set(0,0,.42);sign.add(glow);
      }

      // Wall-mounted television on the right-hand side, angled toward the seating area.
      const tv=new THREE.Group();tv.position.set(6.23,2.02,-.82);tv.rotation.y=-Math.PI/2;scene.add(tv);
      const tvBody=new THREE.Mesh(new THREE.BoxGeometry(2.02,1.24,.14),mat(0x111619,.35));tv.add(tvBody);
      const tvScreen=new THREE.Mesh(new THREE.PlaneGeometry(1.88,1.08),new THREE.MeshBasicMaterial({color:0x142a36}));
      tvScreen.position.z=.078;tv.add(tvScreen);
      const tvGlow=new THREE.Mesh(new THREE.PlaneGeometry(1.72,.92),new THREE.MeshBasicMaterial({color:0x244b59}));
      tvGlow.position.set(0,0,.081);tv.add(tvGlow);
      const tvStand=new THREE.Mesh(new THREE.BoxGeometry(.5,.08,.28),darkWood);tvStand.position.set(0,-.68,-.02);tv.add(tvStand);

      const wreath=new THREE.Group();wreath.position.set(-4.75,3.05,-3.0);scene.add(wreath);
      const wreathRing=new THREE.Mesh(new THREE.TorusGeometry(.34,.075,12,40),mat(0x1d583d,.85));wreath.add(wreathRing);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        const berry=new THREE.Mesh(new THREE.SphereGeometry(.055,12,10),red);
        berry.position.set(Math.cos(a)*.34,Math.sin(a)*.34,.04);wreath.add(berry);
      }
      const wreathBow=new THREE.Mesh(new THREE.TorusGeometry(.13,.035,10,24),brightGold);
      wreathBow.position.set(0,-.4,.05);wreathBow.scale.set(1,.55,1);wreath.add(wreathBow);
      // Side walls and skirting close the room into a proper interior shell.
      const sideWallMat=mat(0x4a3029,.95);
      for(const side of [-1,1]){
        const sideWall=new THREE.Mesh(new THREE.BoxGeometry(.16,4.9,8.1),sideWallMat);
        sideWall.position.set(side*6.38,2.41,-.05);scene.add(sideWall);
        const skirting=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,8.05),darkWood);
        skirting.position.set(side*6.27,.04,-.05);scene.add(skirting);
      }
      const tableLeg=new THREE.Mesh(new THREE.CylinderGeometry(.13,.17,.42,18),darkWood);tableLeg.position.set(-2.7,.22,1.35);scene.add(tableLeg);
      const tableTrim=new THREE.Mesh(new THREE.TorusGeometry(.7,.035,10,48),gold);tableTrim.rotation.x=Math.PI/2;tableTrim.position.set(-2.7,.5,1.35);scene.add(tableTrim);

      // A grounded ceramic coffee cup stays fixed on the side table for the whole scene.
      const coffeeCup=new THREE.Group();
      coffeeCup.position.set(-2.7,.5,1.35);
      scene.add(coffeeCup);
      const ceramic=new THREE.MeshStandardMaterial({color:0xe9e1d1,roughness:.24,metalness:.04});
      const coffeeBody=new THREE.Mesh(new THREE.CylinderGeometry(.12,.145,.24,40,1,false),ceramic);
      coffeeBody.position.y=.13;coffeeBody.castShadow=true;coffeeBody.receiveShadow=true;coffeeCup.add(coffeeBody);
      const coffeeRim=new THREE.Mesh(new THREE.TorusGeometry(.12,.012,10,40),brightGold);
      coffeeRim.rotation.x=Math.PI/2;coffeeRim.position.y=.255;coffeeCup.add(coffeeRim);
      const coffeeSurface=new THREE.Mesh(new THREE.CircleGeometry(.108,40),new THREE.MeshStandardMaterial({color:0x382016,roughness:.18}));
      coffeeSurface.rotation.x=-Math.PI/2;coffeeSurface.position.y=.254;coffeeCup.add(coffeeSurface);
      const coffeeHandle=new THREE.Mesh(new THREE.TorusGeometry(.078,.018,12,32),ceramic);
      coffeeHandle.position.set(.145,.145,0);coffeeCup.add(coffeeHandle);
      const coffeeSteamGroup=new THREE.Group();
      coffeeSteamGroup.position.set(-2.7,.5,1.35);scene.add(coffeeSteamGroup);
      const coffeeSteam=[];
      // Real ceramic vase and winter stems: the paper route is calculated from this mesh.
      const vase = new THREE.Group();
      vase.position.set(-.18,0,.12);
      scene.add(vase);
      const vaseMat = new THREE.MeshPhysicalMaterial({color:0xb8c9c4,roughness:.2,metalness:.08,clearcoat:.8,clearcoatRoughness:.16});
      const vaseProfile = [
        new THREE.Vector2(.08,0),new THREE.Vector2(.22,.06),new THREE.Vector2(.34,.24),
        new THREE.Vector2(.39,.55),new THREE.Vector2(.33,.86),new THREE.Vector2(.21,1.08),
        new THREE.Vector2(.18,1.32),new THREE.Vector2(.22,1.48),new THREE.Vector2(.20,1.54)
      ];
      const vaseBody = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile,48),vaseMat);
      vaseBody.castShadow=true;vaseBody.receiveShadow=true;vase.add(vaseBody);
      const vaseRim = new THREE.Mesh(new THREE.TorusGeometry(.205,.035,12,48),brightGold);
      vaseRim.rotation.x=Math.PI/2;vaseRim.position.y=1.52;vase.add(vaseRim);
      const vaseNeck = new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,.22,32),vaseMat);
      vaseNeck.position.y=1.38;vase.add(vaseNeck);
      const stemMat = new THREE.MeshStandardMaterial({color:0x42634a,roughness:.9});
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(.012,.018,.82,8),stemMat);
        stem.position.set(Math.cos(a)*.12,1.91+((i%2)*.08),Math.sin(a)*.12);
        stem.rotation.z=Math.cos(a)*.24;stem.rotation.x=Math.sin(a)*.24;vase.add(stem);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.11,12,8),new THREE.MeshStandardMaterial({color:i%2?0x5d8054:0x71885c,roughness:.9}));
        leaf.scale.set(1.7,.45,.65);leaf.position.set(Math.cos(a)*.28,1.82+(i%2)*.1,Math.sin(a)*.28);leaf.rotation.z=Math.cos(a)*.5;vase.add(leaf);
      }
      vase.updateWorldMatrix(true,true);
      const vaseWorld = vase.getWorldPosition(new THREE.Vector3());
      // Use the complete world-space bounds, including stems and leaves, rather
      // than a guessed vase height/front edge. The paper route uses these bounds.
      const vaseBounds = new THREE.Box3().setFromObject(vase);
      const vaseTopY = vaseBounds.max.y;
      const vaseFrontZ = vaseBounds.max.z;

      for(let i=0;i<3;i++){
        const x=(i-1)*.065;
        const curve=new THREE.CatmullRomCurve3([
          new THREE.Vector3(x,.27,0),
          new THREE.Vector3(x-.035,.36,.008),
          new THREE.Vector3(x+.035,.47,0),
          new THREE.Vector3(x-.018,.59,-.008)
        ]);
        const vaporMat=new THREE.MeshBasicMaterial({color:0xf5eee0,transparent:true,opacity:.22,depthWrite:false});
        const vapor=new THREE.Mesh(new THREE.TubeGeometry(curve,18,.008,6,false),vaporMat);
        vapor.userData.phase=i*2.1;
        coffeeSteamGroup.add(vapor);coffeeSteam.push(vapor);
      }
      for(let i=0;i<3;i++){
        const present=new THREE.Mesh(new THREE.BoxGeometry(.58,.46,.5),i%2?red:gold);
        present.position.set(-4.45+i*.58,.23,-1.25);scene.add(present);
        const ribbon=new THREE.Mesh(new THREE.BoxGeometry(.1,.48,.52),brightGold);ribbon.position.set(-4.45+i*.58,.23,-.99);scene.add(ribbon);
      }
      const garland=new THREE.Mesh(new THREE.TorusGeometry(1.15,.045,10,64,Math.PI),new THREE.MeshStandardMaterial({color:0x1c5738,roughness:.9}));
      garland.position.set(3.55,3.2,-2.7);garland.rotation.z=Math.PI;scene.add(garland);
      // Jar: open glass cylinder with a thick base, rolled rim and visible paper slips.
      const jar = new THREE.Group(); jar.position.set(-1.45,.05,0); scene.add(jar);
      const jarWall = new THREE.Mesh(new THREE.CylinderGeometry(.78,.78,2.12,72,1,true),glass);
      jarWall.position.y=1.08; jar.add(jarWall);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.78,.78,.12,72),glassEdge); base.position.y=.04; jar.add(base);
      const rimRing = new THREE.Mesh(new THREE.TorusGeometry(.78,.075,16,72),glassEdge); rimRing.rotation.x=Math.PI/2; rimRing.position.y=2.14; jar.add(rimRing);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(.69,.69,.16,72),glassEdge); neck.position.y=2.15; jar.add(neck);
      // Real hinge on the back edge of the JAR lid (not the gift lid).
      const jarLidHinge = new THREE.Group(); jarLidHinge.position.set(0,2.28,-.73); jar.add(jarLidHinge);
      const lid = new THREE.Group(); lid.position.z=.73; jarLidHinge.add(lid);
      const lidDisk = new THREE.Mesh(new THREE.CylinderGeometry(.73,.73,.13,72),gold); lid.add(lidDisk);
      const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(.69,.73,.035,72),brightGold); lidTop.position.y=.082; lid.add(lidTop);
      const lidBand = new THREE.Mesh(new THREE.TorusGeometry(.71,.035,12,72),brightGold); lidBand.rotation.x=Math.PI/2; lidBand.position.y=-.055; lid.add(lidBand);
      // Visible metal hinge hardware physically bridges the rear rim and the lid.
      const hingeBarrelMat=new THREE.MeshPhysicalMaterial({color:0xc99a42,metalness:.86,roughness:.2});
      const hingeBarrel=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.62,20),hingeBarrelMat);
      hingeBarrel.rotation.z=Math.PI/2;hingeBarrel.position.set(0,2.28,-.79);jar.add(hingeBarrel);
      for(const x of [-.27,.27]){
        const fixedLeaf=new THREE.Mesh(new THREE.BoxGeometry(.16,.055,.24),brightGold);
        fixedLeaf.position.set(x,2.205,-.77);jar.add(fixedLeaf);
        const movingLeaf=new THREE.Mesh(new THREE.BoxGeometry(.16,.055,.24),brightGold);
        movingLeaf.position.set(x,-.025,.035);jarLidHinge.add(movingLeaf);
      }

      // Each visible crumpled ball corresponds to a real participant supplied by the official draw.
      const participantNames=(()=>{try{return JSON.parse(sceneRoot.dataset.participants||"[]").filter(Boolean);}catch(_){return [];}})();
      const winnerName=sceneRoot.dataset.selectedWinner||"";
      const slips=[],slipVelocities=[];
      const visualNames=participantNames.length?participantNames.slice(0,80):["SATFEED DRAW"];
      if(participantNames.length>80&&!visualNames.some(n=>String(n).trim().toLowerCase()===winnerName.trim().toLowerCase()))visualNames[79]=winnerName;
      const seeded=(n)=>{const x=Math.sin((n+1)*127.1)*43758.5453;return x-Math.floor(x);};
      visualNames.forEach((name,i)=>{
        const geometry=new THREE.IcosahedronGeometry(.115,2);
        const attr=geometry.attributes.position;
        for(let v=0;v<attr.count;v++){
          const fold=.82+seeded(i*997+v*13)*.34;
          attr.setXYZ(v,attr.getX(v)*fold,attr.getY(v)*fold,attr.getZ(v)*fold);
        }
        geometry.computeVertexNormals();
        const material=new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,String(name).slice(0,18)),roughness:.96,side:THREE.DoubleSide});
        const ball=new THREE.Mesh(geometry,material);
        ball.scale.set(.92,.78,.9);
        ball.position.set((seeded(i*7)-.5)*.72,.24+seeded(i*11)*1.48,(seeded(i*17)-.5)*.68);
        ball.rotation.set(seeded(i*19)*6,seeded(i*23)*6,seeded(i*29)*6);
        if(drawOptions.paper !== false) jar.add(ball);slips.push(ball);
        slipVelocities.push(new THREE.Vector3((seeded(i*31)-.5)*.018,(seeded(i*37)-.5)*.012,(seeded(i*41)-.5)*.018));
      });
      const winnerIndex=visualNames.findIndex(name=>String(name).trim().toLowerCase()===winnerName.trim().toLowerCase());
      const selectedIndex=winnerIndex>=0?winnerIndex:0;
      const selectedSlip=slips[selectedIndex]||null;
      let selectedSlipStart=null,selectedSlipPath=null;

      // Gift: bevelled-looking physical box, separate hinged lid, raised satin ribbons and bow.
      const gift = new THREE.Group(); gift.position.set(1.48,0,.42); gift.visible = drawOptions.gift !== false; scene.add(gift);
      const giftShell=new THREE.Group();gift.add(giftShell);
      const wallT=.09, wallH=1.35;
      const shellParts=[
        [new THREE.BoxGeometry(1.72,wallT,1.5),0,.10,0],
        [new THREE.BoxGeometry(wallT,wallH,1.5),-.815,.72,0],
        [new THREE.BoxGeometry(wallT,wallH,1.5),.815,.72,0],
        [new THREE.BoxGeometry(1.55,wallH,wallT),0,.72,-.705],
        [new THREE.BoxGeometry(1.55,wallH,wallT),0,.72,.705],
        // Four top plates leave a clear 47 cm circular hole in the centre.
        [new THREE.BoxGeometry(.61,.09,1.5),-.555,1.365,0],
        [new THREE.BoxGeometry(.61,.09,1.5),.555,1.365,0],
        [new THREE.BoxGeometry(.50,.09,.50),0,1.365,-.50],
        [new THREE.BoxGeometry(.50,.09,.50),0,1.365,.50]
      ];
      shellParts.forEach(([geometry,x,y,z])=>{const part=new THREE.Mesh(geometry,red);part.position.set(x,y,z);part.castShadow=true;part.receiveShadow=true;giftShell.add(part);});
      giftShell.updateWorldMatrix(true,true);
      const giftBounds=new THREE.Box3().setFromObject(giftShell);
      const giftTopY=giftBounds.max.y;
      const giftFrontZ=giftBounds.max.z;
      // A small dark entry opening on the lid-facing top of the gift.
      // Dark well is placed at the bottom; the top aperture itself stays empty
      // so the selected paper can physically pass through it.
      const entryWell = new THREE.Mesh(
        new THREE.CylinderGeometry(.235,.235,.018,48),
        new THREE.MeshStandardMaterial({color:0x050506,roughness:1})
      );
      entryWell.position.set(0,.14,0); gift.add(entryWell);
      const entryRim = new THREE.Mesh(
        new THREE.TorusGeometry(.235,.022,12,48),
        brightGold
      );
      entryRim.rotation.x=Math.PI/2;
      entryRim.position.set(0,1.416,0); gift.add(entryRim);
      const frontFace = new THREE.Mesh(new THREE.BoxGeometry(.27,1.37,.025),brightGold); frontFace.position.set(0,.72,.765); gift.add(frontFace);
      const sideRibbon = new THREE.Mesh(new THREE.BoxGeometry(.025,1.37,.27),gold); sideRibbon.position.set(.875,.72,0); gift.add(sideRibbon);
      // Fine gold corner piping makes the box read as one finished, solid object.
      for(const x of [-.84,.84]) for(const z of [-.73,.73]){
        const edge=new THREE.Mesh(new THREE.BoxGeometry(.035,1.34,.035),brightGold);edge.position.set(x,.72,z);gift.add(edge);
      }
      const lowerTrim=new THREE.Mesh(new THREE.BoxGeometry(1.7,.045,1.48),gold);lowerTrim.position.set(0,.075,0);gift.add(lowerTrim);
      const lidPivot = new THREE.Group(); lidPivot.position.set(0,1.43,-.73); gift.add(lidPivot);
      // Front-edge hinge: the lid swings backward, away from the paper path and camera.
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
        flatPositions[p]=(u-.5)*1.75;flatPositions[p+1]=(v-.5)*.88;flatPositions[p+2]=0;
        uvs[uv]=u;uvs[uv+1]=v;
        if(x<cols&&y<rows){const a=k,b=k+1,d=k+cols+1,e=d+1;indices.push(a,b,d,b,e,d);}
      }
      const morphGeometry=new THREE.BufferGeometry();
      morphGeometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
      morphGeometry.setAttribute("uv",new THREE.BufferAttribute(uvs,2));
      morphGeometry.setIndex(indices);morphGeometry.computeVertexNormals();
      morphGeometry.userData.flatPositions=flatPositions;
      // Exact world-space clipping volume of the 0.50 × 0.50 top aperture:
      // gift centre (1.48, 0, .42), opening half-width/depth .25, top y=1.43.
      const giftAperturePlanes=[
        new THREE.Plane(new THREE.Vector3(0,1,0),-1.43),
        new THREE.Plane(new THREE.Vector3(1,0,0),-1.23),
        new THREE.Plane(new THREE.Vector3(-1,0,0),1.73),
        new THREE.Plane(new THREE.Vector3(0,0,1),-.17),
        new THREE.Plane(new THREE.Vector3(0,0,-1),.67)
      ];
      const selectedPaperMat=new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,winnerName.slice(0,18)||"WINNER"),roughness:.94,side:THREE.DoubleSide,transparent:true,opacity:1,depthWrite:false});
      const paper=new THREE.Mesh(morphGeometry,selectedPaperMat);
      paper.position.set(1.48,.48,.42);paper.visible=false;scene.add(paper);
      const giftBallMat=new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,winnerName.slice(0,18)||"WINNER"),roughness:.95,clippingPlanes:giftAperturePlanes.slice()});
      const giftBall=new THREE.Mesh(new THREE.IcosahedronGeometry(.19,2),giftBallMat);
      giftBall.position.set(1.48,.52,.42);giftBall.visible=false;scene.add(giftBall);
      const ticketCanvas=document.createElement("canvas");ticketCanvas.width=1024;ticketCanvas.height=512;
      const ticketCtx=ticketCanvas.getContext("2d");
      const ticketTexture=new THREE.CanvasTexture(ticketCanvas);ticketTexture.colorSpace=THREE.SRGBColorSpace;
      const ticketMat=new THREE.MeshBasicMaterial({map:ticketTexture,side:THREE.DoubleSide,toneMapped:false,transparent:false,clippingPlanes:giftAperturePlanes.slice()});
      const drawTicket=winner=>{
        const g=ticketCtx.createLinearGradient(0,0,1024,512);
        g.addColorStop(0,"#8b5a16");g.addColorStop(.28,"#f7d77c");g.addColorStop(.55,"#c18a2e");g.addColorStop(.8,"#ffe7a0");g.addColorStop(1,"#8a5b18");
        ticketCtx.fillStyle=g;ticketCtx.fillRect(0,0,1024,512);
        ticketCtx.strokeStyle="#fff0bd";ticketCtx.lineWidth=12;ticketCtx.strokeRect(24,24,976,464);
        ticketCtx.strokeStyle="rgba(90,48,8,.55)";ticketCtx.lineWidth=3;ticketCtx.strokeRect(46,46,932,420);
        ticketCtx.textAlign="center";ticketCtx.fillStyle="#54300d";
        ticketCtx.font="bold 42px Georgia";ticketCtx.fillText("EUROPEAN SATFEED PREMIUM",512,118);
        ticketCtx.font="bold 34px Georgia";ticketCtx.fillText("THE WINNER IS",512,185);
        const winnerName=String(winner||"WINNER").trim().slice(0,48);
        let winnerFont=86;
        ticketCtx.font="bold "+winnerFont+"px Georgia";
        while(ticketCtx.measureText(winnerName).width>900&&winnerFont>38){winnerFont-=2;ticketCtx.font="bold "+winnerFont+"px Georgia";}
        ticketCtx.fillStyle="#3b2108";ticketCtx.fillText(winnerName,512,310);
        ticketCtx.font="bold 25px Georgia";ticketCtx.fillStyle="#65431a";ticketCtx.fillText("EUROPEAN SATFEED PREMIUM · CHRISTMAS 2026",512,395);
        ticketTexture.needsUpdate=true;
      };
      // Keep public visual options independent from the character model.
      (async()=>{
        try{
          if(!window.supabase?.createClient)return;
          const client=window.supabase.createClient("https://afipejmgjkigcbohsxkt.supabase.co","sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z");
          const {data,error}=await client.from("site_settings").select("content").eq("id","public").maybeSingle();
          if(error)throw error;
          const visual=data?.content?.visual||{};
          Object.assign(drawOptions,visual.christmasDrawOptions||{});
          window.ESP_CHRISTMAS_DRAW_OPTIONS={...drawOptions};
          const overlay=sceneRoot.closest("#esp-draw-scene");
          (overlay||sceneRoot).dispatchEvent(new CustomEvent("esp:draw-options",{detail:drawOptions}));
          gift.visible=drawOptions.gift!==false;
          if(drawOptions.paper===false)jar.children.forEach(child=>{if(child.geometry?.type==="IcosahedronGeometry")child.visible=false;});
        }catch(error){console.warn("[Satfeed 3D draw] Visual options unavailable; using defaults.",error);}
      })();
      scene.traverse(object=>{if(object.isMesh&&!object.material?.transparent){object.castShadow=true;object.receiveShadow=true;}});
      let clockStart = performance.now();
      let lastRenderTime=0;
      let shakeCount=0, opening=false, closedAt=0, shakeStarted=0;
      let celebrationStart=0;
      let garlandRevealStarted=0;
      const revealGarlandColors=[0xff2638,0x268cff,0xffd16a,0x35d879,0xff72c6,0xffefb5];
      // Snow is handled by the DOM snowfall layer, not glowing WebGL spheres.
      const duration=17000;
      const ease=t=>t*t*(3-2*t);
      const resize=()=>{
        const w=Math.max(1,roomFrame.clientWidth),h=Math.max(1,roomFrame.clientHeight);
        const compact=w<700;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,compact?1.2:1.6));
        renderer.setSize(w,h,false);
        camera.aspect=w/h;
        // Keep the jar and gift centered without reserving space for a character.
        camera.position.x=compact?-.35:0;
        camera.lookAt(compact?-.35:0,2.65,-.7);
        camera.fov=compact?Math.min(58,42+(700-w)*.04):38;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(roomFrame);

      const onShake = e => {
        const requested=Math.max(Number(e.detail?.count)||0,Number(sceneRoot.dataset.shakes)||0,shakeCount+1);
        shakeCount=Math.min(3,requested);
        // Restart a strong, visible physical impulse for every button press.
        shakeStarted=performance.now();
        if(shakeCount>=3){opening=true;closedAt=shakeStarted;}
      };
      sceneRoot.addEventListener("esp:draw-shake",onShake,true);
      const onTicketFront = () => {
        celebrationStart=performance.now();
        garlandRevealStarted=celebrationStart+2000;
        // sequence was causing the rig to rise through the sofa.
      };
      sceneRoot.addEventListener("esp:draw-ticket-front",onTicketFront);
      const onReveal = e => {
        try {
        const winner=e.detail?.winnerName||"WINNER";
        drawTicket(winner);
        // The third shake already started the single lid-opening animation.
        // Revealing the ticket must not restart the lid a second time.
        celebrationStart=0;
        if(drawOptions.ticket === false) return;
        paper.visible=true;
        paper.material.clippingPlanes=giftAperturePlanes.slice();
        giftBall.visible=true;
        giftBall.position.set(1.48,.52,.42);
        giftBall.material.clippingPlanes=giftAperturePlanes.slice();
        const ballRadius=.19, apertureWidth=.50, apertureDepth=.50;
        const ballExitY=giftTopY+ballRadius+.05;
        const apertureClearance=(Math.min(apertureWidth,apertureDepth)/2)-ballRadius;
        // Force the already-opening lid fully clear before the paper/ball exits.
        // This also covers a throttled tab where the previous RAF missed frames.
        lidPivot.rotation.x=-1.42;
        lidPivot.updateWorldMatrix(true,true);
        const openedLidBounds=new THREE.Box3().setFromObject(lidPivot);
        const lidClearance=giftBall.position.z-ballRadius-openedLidBounds.max.z;
        if(apertureClearance<.05||ballExitY>1.80||lidClearance<.05) {
          giftBall.visible=false;
          throw new Error("Gift aperture, lid, or wall clearance validation failed.");
        }
        const start=performance.now();
        const from=paper.geometry.attributes.position.array.slice();
        const to=paper.geometry.userData.flatPositions;
        const flight=new THREE.CatmullRomCurve3([
          // Keep the paper curled while it rises through the measured top hole.
          new THREE.Vector3(1.48,.48,.42),
          new THREE.Vector3(1.48,1.05,.42),
          new THREE.Vector3(1.48,2.02,.42),
          // Fully clear the lid and front wall before the ticket unfolds or moves forward.
          new THREE.Vector3(1.48,2.45,1.55),
          new THREE.Vector3(.82+camera.position.x*.18,2.45,2.9),
          new THREE.Vector3(camera.position.x*.45,2.45,4.45),
          new THREE.Vector3(camera.position.x,2.45,6.25)
        ],false,"centripetal",.45);
        let switched=false;
        const unfold=now=>{
          if(!sceneRoot.isConnected)return;
          try {
          const p=Math.min(1,(now-start)/3400),q=ease(p);
          // Move first, then permit unfolding only after the curled paper's full
          // bounding radius has cleared the gift lid by a 0.10-unit margin.
          paper.position.copy(flight.getPoint(q));
          const clearOfGiftTop=paper.position.y>=1.90;
          const morphQ=clearOfGiftTop?ease(Math.max(0,Math.min(1,(p-.34)/.66))):0;
          const attr=paper.geometry.attributes.position;
          for(let i=0;i<attr.array.length;i++)attr.array[i]=from[i]+(to[i]-from[i])*morphQ;
          attr.needsUpdate=true;
          if(p>=1){paper.geometry.computeVertexNormals();paper.geometry.computeBoundingSphere();}
          // Keep aperture clipping until the complete curled sheet clears the lid.
          if(clearOfGiftTop&&paper.material.clippingPlanes?.length)paper.material.clippingPlanes=[];
          const ballT=Math.min(1,Math.max(0,(p-.02)/.52));
          const ballEase=ease(ballT);
          // A 0.38-diameter ball fits the 0.50 × 0.50 aperture with 0.06
          // clearance. It rises fully above the lid, then clears the front wall
          // in +Z before moving sideways; it never exits through a box wall.
          if(ballT<.92){
            giftBall.position.set(1.48,.52+ballEase*1.28,.42);
          }else{
            const ballOut=ease((ballT-.92)/.08);
            // Do not move toward the front wall until the whole sphere is above
            // the measured gift-shell AABB plus a 0.05-unit safety margin.
            giftBall.position.set(1.48,ballExitY+ballOut*.25,.42+ballOut*(giftFrontZ-.42+ballRadius+.08));
            giftBall.material.clippingPlanes=[];
          }
          if(giftBall.position.y>=ballExitY)giftBall.material.clippingPlanes=[];
          giftBall.rotation.set(q*4,q*5,q*3);
          if(p>.995)giftBall.visible=false;
          const revealDistance=Math.max(.1,camera.position.z-6.25);
          const mobileFit=camera.aspect<.82
            ? (2*revealDistance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect*.88)/1.75
            : 1.54;
          const fitProgress=clearOfGiftTop?q:0;
          paper.scale.setScalar(.82+fitProgress*(Math.max(.82,Math.min(1.54,mobileFit))-.82));
          if(!clearOfGiftTop)paper.rotation.set(0,0,0);
          else paper.rotation.set((1-q)*.2,(1-q)*.14,(1-q)*.1+Math.sin(q*Math.PI)*.035);
          if(!switched&&p>.58){paper.material=ticketMat;switched=true;}
          if(p<1)requestAnimationFrame(unfold);
          } catch(unfoldError) {
            console.warn("[Satfeed 3D draw] Ticket unfold fallback:",unfoldError);
            try { paper.visible=false; giftBall.visible=false; } catch(_) {}
          }
        };
        requestAnimationFrame(unfold);
        } catch(revealError) {
          console.warn("[Satfeed 3D draw] Winner reveal fallback:",revealError);
          try { paper.visible=false; giftBall.visible=false; }
          catch(_) {}
        }
      };
      sceneRoot.addEventListener("esp:draw-reveal",onReveal);

      let raf=0,renderErrorLogged=false;
      const render=now=>{
        if(!sceneRoot.isConnected){cancelAnimationFrame(raf);ro.disconnect();sceneRoot.removeEventListener("esp:draw-shake",onShake);sceneRoot.removeEventListener("esp:draw-reveal",onReveal);sceneRoot.removeEventListener("esp:draw-ticket-front",onTicketFront);renderer.dispose();return;}
        try {
        const frameDelta=lastRenderTime?Math.min(2.5,(now-lastRenderTime)/16.667):1;
        lastRenderTime=now;
        // The 3D module loads asynchronously. Read the DOM shake counter every frame as
        // a safety net so clicks made before Three.js finishes mounting are never lost.
        const requestedShakeCount=Math.min(3,Number(sceneRoot.dataset.shakes)||0);
        if(requestedShakeCount>shakeCount){
          shakeCount=requestedShakeCount;
          shakeStarted=now;
          if(shakeCount>=3){opening=true;closedAt=now;}
        }
        const t=(now-clockStart)/1000;
        const ms=t*1000;
        // Quiet environmental motion keeps the room alive while the draw is idle.
        // Only the steam drifts; the ceramic cup and coffee remain completely stationary.
        coffeeSteam.forEach(vapor=>{
          const phase=now*.00115+vapor.userData.phase;
          vapor.material.opacity=.12+.13*(.5+.5*Math.sin(phase));
          vapor.position.y=Math.sin(phase)*.018;
          vapor.position.x=Math.cos(phase*.7)*.012;
        });
        fire.scale.y=.94+Math.sin(now*.012)*.09;
        fire.rotation.z=Math.sin(now*.008)*.025;
        fireGlow.intensity=43+Math.sin(now*.009)*7+Math.sin(now*.021)*2;
        const celebrationAge=celebrationStart?Math.max(0,(now-celebrationStart)/1000):0;
        const celebrating=celebrationAge>0&&celebrationAge<28;
        treeLight.intensity=celebrating?25+Math.sin(now*.025)*15:13+Math.sin(now*.004)*3;
        treeBulbs.forEach(({bulb,phase})=>{
          const pulse=.5+.5*Math.sin(now*.006+phase);
          bulb.material.emissiveIntensity=.22+pulse*.55+(celebrating?pulse*.35:0);
          bulb.scale.setScalar(.9+pulse*.16);
        });
        revealBulbs.forEach((bulb,i)=>{
          if(!garlandRevealStarted || now<garlandRevealStarted){
            bulb.material.emissive.setHex(0x5b4630);
            bulb.material.emissiveIntensity=.035;
            bulb.scale.setScalar(.82);
            return;
          }
          // One coloured LED blinks at a time, beginning exactly at the winner reveal.
          const elapsed=now-garlandRevealStarted;
          const activeIndex=Math.floor(elapsed/155)%revealBulbs.length;
          const active=i===activeIndex;
          bulb.material.emissive.setHex(revealGarlandColors[i%revealGarlandColors.length]);
          bulb.material.emissiveIntensity=active?1.05:0.045;
          bulb.scale.setScalar(active?1.12:.84);
        });
        // Baubles gently sway and catch the firelight even before the winner is revealed.
        baubles.forEach(({ornament,phase,baseY})=>{
          ornament.rotation.z=Math.sin(now*.00115+phase)*.11;
          ornament.rotation.x=Math.cos(now*.0009+phase)*.075;
          ornament.position.y=baseY+Math.sin(now*.00135+phase)*.025;
          ornament.scale.setScalar(1+Math.sin(now*.002+phase)*.035);
        });
        snowflakes.forEach((flake,i)=>{
          flake.position.y-=.0015+(i%4)*.00045;
          flake.position.x+=Math.sin(now*.0005+i)*.00035;
          if(flake.position.y<-.98)flake.position.y=1.02;
        });
        // A weighted, damped wobble and smooth deterministic slip motion.
        // No per-frame random impulses: this avoids visible jitter on phones.
        if(ms<8500){
          const dt=Math.min(.033,(now-(render.lastNow||now))/1000);render.lastNow=now;
          const ramp=ease(Math.min(1,ms/950));
          const settle=1-ease(Math.max(0,Math.min(1,(ms-6900)/1600)));
          const energy=ramp*settle;
          jar.rotation.y=Math.sin(t*1.75)*.105*energy;
          jar.rotation.x=Math.sin(t*2.35+.4)*.038*energy;
          jar.rotation.z=Math.sin(t*1.48+1.1)*.025*energy;
          jar.position.y=.05+Math.sin(t*2.1)*.032*energy;
          jar.position.x=-1.45+Math.sin(t*1.2)*.018*energy;
          slips.forEach((s,i)=>{
            if(s===selectedSlip && ms>=9200)return;
            const v=slipVelocities[i];
            const phase=i*1.713;
            const frameScale=dt*60;
            v.x+=Math.sin(t*2.1+phase)*.0019*frameScale;
            v.y+=(Math.cos(t*2.7+phase*.7)*.0012-.00045)*frameScale;
            v.z+=Math.cos(t*1.9+phase)*.0019*frameScale;
            s.position.addScaledVector(v,frameScale);
            const radial=Math.hypot(s.position.x,s.position.z);
            if(radial>.575){
              const nx=s.position.x/radial,nz=s.position.z/radial;
              s.position.x=nx*.575;s.position.z=nz*.575;
              const outward=v.x*nx+v.z*nz;
              if(outward>0){v.x-=1.55*outward*nx;v.z-=1.55*outward*nz;}
            }
            if(s.position.y<.17){s.position.y=.17;v.y=Math.abs(v.y)*.52;}
            if(s.position.y>1.94){s.position.y=1.94;v.y=-Math.abs(v.y)*.5;}
            const damping=Math.pow(.985,frameScale);
            v.multiplyScalar(damping);
            s.rotation.x+=v.z*frameScale*2.2+Math.sin(t*2+phase)*frameScale*.16;
            s.rotation.y+=v.x*frameScale*2.0+Math.cos(t*1.8+phase)*frameScale*.14;
            s.rotation.z+=v.y*frameScale*1.6;
          });
        } else {
          jar.rotation.y=0;
          jar.rotation.x=0; jar.rotation.z=0;
          const lidP=Math.min(1,(ms-8500)/1100);
          // Real hinged jar lid: pivot stays fixed to the rear rim while the lid swings fully backward.
          jarLidHinge.position.y=2.28+ease(lidP)*.08;
          jarLidHinge.rotation.x=-ease(lidP)*2.15;
        }
        // The selected slip exits the jar, then the gift opens to receive it.
        if(ms>=9800 && ms<14500){
          const p=Math.min(1,(ms-9800)/5200),q=ease(p);
          if(!selectedSlipStart&&selectedSlip){
            jar.updateMatrixWorld(true);
            selectedSlipStart=selectedSlip.getWorldPosition(new THREE.Vector3());
            selectedSlip.visible=false;
            // Build the trajectory once, not every rendered frame.
            try {
              paper.geometry.computeBoundingBox();
              const paperBaseSize=paper.geometry.boundingBox.getSize(new THREE.Vector3());
              const travelScale=.21;
              const startClearance=Math.hypot(paperBaseSize.x*travelScale,paperBaseSize.y*travelScale,paperBaseSize.z*travelScale)*.5+.12;
              const maxClearance=Math.hypot(paperBaseSize.x*.62,paperBaseSize.y*.62,paperBaseSize.z*.62)*.5+.2;
              const safeY=vaseBounds.max.y+maxClearance+.2;
              paper.userData.travelScale=travelScale;
              paper.userData.maxTravelClearance=maxClearance;
              paper.userData.vaseClearY=vaseBounds.max.y+maxClearance;
              const giftX=gift.position.x, giftZ=gift.position.z;
              // The paper rises vertically while still left of the vase, clears
              // the complete vase AABB (stems included), crosses above it, then
              // descends vertically through the measured centre of the gift slot.
              const routePoints=[
                selectedSlipStart.clone(),
                new THREE.Vector3(selectedSlipStart.x,safeY,selectedSlipStart.z),
                new THREE.Vector3(giftX,safeY,giftZ),
                new THREE.Vector3(giftX,1.86,giftZ),
                new THREE.Vector3(giftX,1.68,giftZ),
                new THREE.Vector3(giftX,1.40,giftZ),
                new THREE.Vector3(giftX,.78,giftZ)
              ];
              const safeRoute=new THREE.CurvePath();
              for(let i=1;i<routePoints.length;i++)safeRoute.add(new THREE.LineCurve3(routePoints[i-1],routePoints[i]));
              const expandedVase=vaseBounds.clone().expandByScalar(startClearance);
              // Exact segment-vs-expanded-AABB tests: each route leg is linear,
              // so a ray/box hit within that leg proves an intersection.
              for(let i=1;i<routePoints.length;i++){
                const segmentStart=routePoints[i-1],segmentEnd=routePoints[i];
                const direction=segmentEnd.clone().sub(segmentStart);
                const segmentLength=direction.length();
                direction.normalize();
                const hit=new THREE.Ray(segmentStart,direction).intersectBox(expandedVase,new THREE.Vector3());
                if(hit&&hit.distanceTo(segmentStart)<=segmentLength)throw new Error("Paper route segment intersects expanded vase bounds.");
              }
              // Additional dense samples guard against accidental future curve changes.
              for(let i=0;i<=160;i++){
                const sample=safeRoute.getPoint(i/160);
                if(expandedVase.containsPoint(sample))throw new Error("Paper route intersects expanded vase bounds.");
              }
              const slotWidth=.50, slotDepth=.50;
              const slotScale=Math.min(.21,(slotWidth-.12)/Math.max(paperBaseSize.x,paperBaseSize.y),(slotDepth-.12)/Math.max(.01,paperBaseSize.z));
              const fittedPaperWidth=paperBaseSize.x*slotScale;
              const fittedPaperDepth=paperBaseSize.z*slotScale;
              if(!Number.isFinite(slotScale)||slotScale<=0||fittedPaperWidth>slotWidth-.12||fittedPaperDepth>slotDepth-.12)throw new Error("Gift aperture cannot fit the paper.");
              if(2*.19>Math.min(slotWidth,slotDepth)-.10)throw new Error("Gift aperture cannot fit the reveal sphere.");
              paper.userData.slotScale=slotScale;
              selectedSlipPath=safeRoute;
              paper.scale.setScalar(travelScale);
              console.info("[Satfeed 3D draw] Collision-checked paper route ready.",{vaseBounds:vaseBounds.toArray(),safeY,slotScale,samples:161});
            } catch(pathError) {
              console.warn("[Satfeed 3D draw] Collision-safe paper path unavailable; hiding the slip rather than clipping through props.",pathError);
              // Safe deterministic fallback: lift straight above the measured vase bounds,
              // cross to the gift at that clearance, then descend through its top aperture.
              const fallbackY=vaseBounds.max.y+maxClearance+.24;
              const fallbackPoints=[
                selectedSlipStart.clone(),
                new THREE.Vector3(selectedSlipStart.x,fallbackY,selectedSlipStart.z),
                new THREE.Vector3(giftX,fallbackY,giftZ),
                new THREE.Vector3(giftX,1.86,giftZ),
                new THREE.Vector3(giftX,1.68,giftZ),
                new THREE.Vector3(giftX,1.40,giftZ),
                new THREE.Vector3(giftX,.78,giftZ)
              ];
              selectedSlipPath=new THREE.CurvePath();
              for(let i=1;i<fallbackPoints.length;i++) selectedSlipPath.add(new THREE.LineCurve3(fallbackPoints[i-1],fallbackPoints[i]));
              paper.userData.travelScale=.21;
              paper.userData.maxTravelClearance=maxClearance;
              paper.userData.vaseClearY=vaseBounds.max.y+maxClearance;
              paper.userData.slotScale=.17;
              paper.visible=true;
              console.warn("[Satfeed 3D draw] Using deterministic high-clearance paper route.");
            }
          }
          const start=selectedSlipStart||new THREE.Vector3(-1.45,1.25,.1);
          paper.visible=true;
          const lidOpen=ease(Math.min(1,(ms-9800)/720));
          // Hinge is on the rear edge (z = -0.73): negative X lifts the front edge away from the paper path.
          lidPivot.rotation.x=-1.42*lidOpen;
          // One continuous physical arc: lift clear of the jar rim, travel above
          // the gift, align over its opening, then descend through the hole.
          let point=start.clone();
          try {
            if(selectedSlipPath)point=selectedSlipPath.getPoint(q);
            else paper.visible=false;
          } catch(pathFrameError) {
            console.warn("[Satfeed 3D draw] Paper path frame fallback; slip hidden safely.",pathFrameError);
            paper.visible=false;
          }
          paper.position.copy(point);
          // Apply the exact aperture clip only while approaching/crossing the
          // gift top. This prevents visible fragments from cutting through lid
          // plates; the paper is fully hidden below the top plane inside the box.
          paper.material.clippingPlanes=point.y<=1.86?giftAperturePlanes.slice():[];
          // Shrink and flatten before crossing the 0.50 × 0.50 opening. At the
          // lid plane the paper is <=0.38 wide/high, leaving >=0.06 clearance.
          const slotScale=paper.userData.slotScale||.21;
          const slotProgress=THREE.MathUtils.clamp((1.78-point.y)/.20,0,1);
          const isAboveVase=point.y>=paper.userData.vaseClearY;
          const travelScale=isAboveVase?.62:(point.y>1.78?paper.userData.travelScale||.21:slotScale);
          paper.scale.setScalar(travelScale+(slotScale-travelScale)*ease(slotProgress));
          paper.material.opacity=Math.max(0,1-ease(Math.max(0,(p-.975)/.025)));
          if(point.y<=1.78)paper.rotation.set(0,0,0);
          else paper.rotation.set(.16+Math.sin(q*Math.PI*2)*.18,Math.sin(q*Math.PI*3)*.22,(1-q)*-.38+Math.sin(q*Math.PI*2)*.12);
          if(p>.992)paper.visible=false;
        } else if(ms>=14500 && ms<15200 && !opening){
          // The slip has fully crossed the top opening; close the lid instead of leaving it suspended.
          // Close the lid after the slip has landed, then bring the present slightly forward.
          paper.visible=false;
          const closeP=ease((ms-14500)/700);
          lidPivot.rotation.x=-1.42*(1-closeP);
          gift.position.z=.42*closeP;
          gift.scale.setScalar(1+.045*closeP);
          if(closeP>=1&&!closedAt)closedAt=now;
        } else if(ms>=15200 && !opening){
          lidPivot.rotation.set(0,0,0);
          gift.position.z=.42;
          gift.scale.setScalar(1.045);
          if(!closedAt)closedAt=now;
        }
        // Each click gives the 3D gift its own weighted shake, rebound and lift.
        if(shakeCount>0){
          const shakeAge=(now-shakeStarted)/1000;
          const strength=[.18,.24,.30][Math.min(shakeCount-1,2)];
          const fade=Math.exp(-shakeAge*1.9);
          const wave=Math.sin(shakeAge*39);
          const side=Math.sin(shakeAge*31+.55);
          // A heavy present rocks on its base, slides and bounces more on each press.
          gift.rotation.z=wave*strength*.52*fade;
          gift.rotation.x=Math.sin(shakeAge*29)*strength*.28*fade;
          gift.rotation.y=side*strength*.22*fade;
          gift.position.x=1.48+wave*strength*.16*fade;
          gift.position.y=Math.abs(Math.sin(shakeAge*34))*strength*.12*fade;
          gift.position.z=.42+side*strength*.08*fade;
          if(shakeAge>=1.65){
            gift.rotation.set(0,0,0);
            gift.position.set(1.48,0,.42);
          }
        }
        if(opening){
          const p=Math.min(1,Math.max(0,(now-(closedAt||now)-500)/1150));
          lidPivot.rotation.x=-1.55*ease(p);
          gift.rotation.z+=Math.sin(t*18)*.012*(1-p);
        }
        renderer.render(scene,camera);
        if(stage.dataset.firstFrameRendered!=="1"){
          stage.dataset.firstFrameRendered="1";
          // Reveal the WebGL layer only after its first completed frame. This
          // prevents the brief unrendered/green canvas flash at test start.
          renderer.domElement.style.opacity="1";
          stage.classList.add("esp-webgl-ready");
          roomFrame.classList.add("esp-webgl-room-ready");
          roomFrame.classList.remove("esp-webgl-loading","esp-webgl-fallback");
          sceneRoot.dispatchEvent(new CustomEvent("esp:draw-3d-ready"));
          if(sceneRoot.dataset.drawFallback==="1"){
            renderer.domElement.remove();
            renderer.dispose();
            return;
          }
        }
        } catch(renderError) {
          if(!renderErrorLogged){console.warn("[Satfeed 3D draw] A render frame failed; animation loop is recovering.",renderError);renderErrorLogged=true;}
        }
        if(sceneRoot.isConnected) raf=requestAnimationFrame(render);
      };
      // Start the draw scene directly; no character asset is required.
      if(!sceneRoot.isConnected)return;
      clockStart=performance.now();
      stage.dataset.webglMounted="ready";
      sceneRoot.dataset.webgl3d="ready";
      raf=requestAnimationFrame(render);
    } catch(err) {
      stage.dataset.webglMounted="fallback";
      sceneRoot.dataset.webgl3d="failed";
      try { rendererRef?.dispose?.(); rendererRef?.domElement?.remove?.(); } catch (_) {}
      roomFrame.classList.remove("esp-webgl-room-ready","esp-webgl-loading");
      roomFrame.classList.add("esp-webgl-fallback");
      // Never reveal the old 2D room/animation when WebGL fails.
      roomFrame.querySelectorAll(":scope > .esp-draw-stage,:scope > .esp-draw-controls").forEach(node=>{
        node.style.setProperty("visibility","hidden","important");
        node.style.setProperty("opacity","0","important");
        node.style.setProperty("pointer-events","none","important");
      });
      let fallback=roomFrame.querySelector(".esp-webgl-unavailable");
      if(!fallback){
        fallback=document.createElement("div");
        fallback.className="esp-webgl-unavailable";
        fallback.setAttribute("role","status");
        fallback.textContent="La scène 3D ne peut pas démarrer sur cet appareil. Le résultat officiel reste disponible ci-dessous.";
        roomFrame.append(fallback);
      }
      // Never show a 2D room fallback. If WebGL fails, reveal the authoritative
      // database winner as a readable static card instead of breaking midnight.
      fallback.style.display="none";
      const reveal=sceneRoot.querySelector("#espDrawReveal");
      const revealName=sceneRoot.querySelector("#espRevealName");
      if(reveal&&revealName){
        revealName.textContent=sceneRoot.dataset.selectedWinner||"";
        reveal.style.setProperty("visibility","visible","important");
        reveal.style.setProperty("opacity","1","important");
        reveal.style.setProperty("pointer-events","auto","important");
        sceneRoot.classList.add("stage-revealed","stage-name-revealed","stage-continue-ready");
        sceneRoot.dispatchEvent(new CustomEvent("esp:draw-3d-failed"));
      }
      const diagnostics = {
        errorName: err?.name || "Error",
        errorMessage: err?.message || String(err),
        threeModuleLoaded,
        webglAvailable: (() => { try { const c=document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (_) { return false; } })(),
        canvasAttached: !!rendererRef?.domElement?.isConnected,
        roomSize: { width: roomFrame.clientWidth, height: roomFrame.clientHeight },
        stageSize: { width: stage.clientWidth, height: stage.clientHeight },
        script: "christmas-draw-3d.js"
      };
      sceneRoot.dataset.webglError = diagnostics.errorMessage;
      console.warn("[Satfeed 3D draw] WebGL startup failed; legacy 2D animation remains disabled.", diagnostics);
    }
  }

  const tryMountDrawScene = () => {
    const root=document.getElementById("esp-draw-scene");
    if(!root || root.dataset.webgl3d || root.dataset.drawFallback === "1") return;
    // christmas-draw-scene.js inserts the root first, then fills it with the
    // room and stage markup. Do not mark it as loading until both exist:
    // otherwise the first observer callback permanently skips the 3D mount.
    const stage=root.querySelector(".esp-draw-stage");
    const roomFrame=root.querySelector(".esp-draw-room");
    if(!stage || !roomFrame) return;
    mount(root);
  };
  const watch = new MutationObserver(tryMountDrawScene);
  watch.observe(document.documentElement,{childList:true,subtree:true});
  // Also catch a fully-built scene that predates this script.
  tryMountDrawScene();
})();