/* EUROPEAN SATFEED PREMIUM — true 3D Christmas draw stage (Three.js/WebGL).
   If WebGL or the CDN is unavailable, the original scene remains as a fallback. */
(() => {
  "use strict";
  const THREE_CDNS = [
    "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
    "https://unpkg.com/three@0.170.0/build/three.module.js",
    "https://esm.sh/three@0.170.0?bundle"
  ];
  let THREE_PROMISE;
  const loadThree = () => THREE_PROMISE ||= (async () => {
    let lastError;
    for (const url of THREE_CDNS) {
      try {
        const THREE = await import(url);
        if (!THREE?.WebGLRenderer || !THREE?.Scene) throw new Error("Three.js module loaded without its WebGL exports.");
        console.info("[Satfeed 3D draw] Three.js loaded:", url);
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
    // Keep the existing room visible while WebGL and remote assets load.
    // It is replaced only after the first real WebGL frame has been rendered.
    roomFrame.classList.remove("esp-webgl-loading");
    roomFrame.classList.add("esp-webgl-fallback");
    if(!document.getElementById("esp-webgl-loading-style")){
      const loadingStyle=document.createElement("style");
      loadingStyle.id="esp-webgl-loading-style";
      loadingStyle.textContent=".esp-draw-room.esp-webgl-room-ready>.esp-draw-stage{visibility:hidden!important;opacity:0!important;pointer-events:none!important}";
      document.head.append(loadingStyle);
    }
    try {
      const THREE = await loadThree();
      if (!stage.isConnected) return;
      const scene = new THREE.Scene();
      // Frame the complete living room (not only the jar and gift in the foreground).
      const camera = new THREE.PerspectiveCamera(38, 1, .1, 120);
      camera.position.set(0, 2.7, 13.2);
      camera.lookAt(0, 2.65, -.7);

      const isCompact = window.matchMedia("(max-width: 700px)").matches;
      const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:!isCompact, powerPreference:"high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.2 : 1.6));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = true;
      renderer.localClippingEnabled=true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x080b12, 0);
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
      const roomMat=mat(0x56372e,.92), panelMat=mat(0x704638,.86), trimMat=mat(0x9b6b48,.72);
      const floorMat=mat(0x69432f,.78), darkWood=mat(0x3c2925,.88), rugMat=mat(0x7b2027,.96);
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
      // A ceramic mug of hot chocolate, saucer, handle and gently curling steam.
      const mug=new THREE.Group();mug.position.set(-4.65,1.22,1.17);scene.add(mug);
      const ceramic=new THREE.MeshPhysicalMaterial({color:0xf0e3d0,roughness:.2,clearcoat:.9});
      const mugBody=new THREE.Mesh(new THREE.CylinderGeometry(.155,.12,.27,32),ceramic);mugBody.position.y=.135;mug.add(mugBody);
      const cocoa=new THREE.Mesh(new THREE.CircleGeometry(.145,32),mat(0x4a2418,.28));cocoa.rotation.x=-Math.PI/2;cocoa.position.y=.273;mug.add(cocoa);
      const handle=new THREE.Mesh(new THREE.TorusGeometry(.105,.035,12,28,Math.PI*1.35),ceramic);
      handle.position.set(.145,.15,0);handle.rotation.z=-Math.PI/2;mug.add(handle);
      const saucer=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.025,40),ceramic);saucer.position.y=.015;mug.add(saucer);
      const steamMat=new THREE.MeshBasicMaterial({color:0xfff0d7,transparent:true,opacity:.32,depthWrite:false});
      const steam=[];
      for(let i=0;i<3;i++){
        const points=[];
        for(let j=0;j<=12;j++){const v=j/12;points.push(new THREE.Vector3(Math.sin(v*4+i*1.7)*(.025+v*.025),.3+v*.43,Math.cos(v*3+i)*.018));}
        const curve=new THREE.CatmullRomCurve3(points);
        const plume=new THREE.Mesh(new THREE.TubeGeometry(curve,20,.009,5,false),steamMat.clone());
        plume.position.x=(i-1)*.045;mug.add(plume);steam.push(plume);
      }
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
      // The original NJR GOAT wall branding remains; no duplicate plaque is added.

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
      const giftAperturePlane=new THREE.Plane(new THREE.Vector3(0,1,0),-1.43);
      const selectedPaperMat=new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,winnerName.slice(0,18)||"WINNER"),roughness:.94,side:THREE.DoubleSide,transparent:true,opacity:1,depthWrite:false,clippingPlanes:[giftAperturePlane]});
      const paper=new THREE.Mesh(morphGeometry,selectedPaperMat);
      paper.position.set(1.48,.48,.42);paper.visible=false;scene.add(paper);
      const giftBallMat=new THREE.MeshStandardMaterial({map:makePaperTexture(THREE,winnerName.slice(0,18)||"WINNER"),roughness:.95,clippingPlanes:[giftAperturePlane]});
      const giftBall=new THREE.Mesh(new THREE.IcosahedronGeometry(.19,2),giftBallMat);
      giftBall.position.set(1.48,.52,.42);giftBall.visible=false;scene.add(giftBall);
      const ticketCanvas=document.createElement("canvas");ticketCanvas.width=1024;ticketCanvas.height=512;
      const ticketCtx=ticketCanvas.getContext("2d");
      const ticketTexture=new THREE.CanvasTexture(ticketCanvas);ticketTexture.colorSpace=THREE.SRGBColorSpace;
      const ticketMat=new THREE.MeshBasicMaterial({map:ticketTexture,side:THREE.DoubleSide,toneMapped:false,transparent:false,clippingPlanes:[giftAperturePlane]});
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
      // Load the owner-uploaded, rigged Ronaldo model from the public Supabase Storage bucket.
      const ronaldoGroup=new THREE.Group();
      ronaldoGroup.visible=false;
      ronaldoGroup.name="SatfeedCristianoRonaldo";
      scene.add(ronaldoGroup);
      // Frame-one seated Santa proxy, measured against sofa seat top (y=.46).
      const santaFallback=new THREE.Group();
      santaFallback.name="SantaImmediateSeatedFallback";
      santaFallback.position.set(-4.92,.46,1.17);
      santaFallback.rotation.y=Math.PI/2;
      scene.add(santaFallback);
      const santaRed=new THREE.MeshStandardMaterial({color:0x9f1727,roughness:.82});
      const santaTrim=new THREE.MeshStandardMaterial({color:0xf1e8d8,roughness:.95});
      const santaSkin=new THREE.MeshStandardMaterial({color:0xd9a17c,roughness:.88});
      const santaBoot=new THREE.MeshStandardMaterial({color:0x211b1b,roughness:.9});
      const santaPart=(geo,material,pos,scale,rot=[0,0,0],parent=santaFallback)=>{
        const mesh=new THREE.Mesh(geo,material);mesh.position.set(...pos);mesh.scale.set(...scale);mesh.rotation.set(...rot);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
      };
      santaPart(new THREE.SphereGeometry(1,24,20),santaRed,[0,.78,-.12],[.36,.52,.27]);
      santaPart(new THREE.SphereGeometry(1,20,16),santaTrim,[0,.48,-.10],[.34,.12,.25]);
      santaPart(new THREE.SphereGeometry(1,24,20),santaSkin,[0,1.38,-.08],[.205,.23,.20]);
      santaPart(new THREE.SphereGeometry(1,20,16),santaTrim,[0,1.25,.075],[.22,.19,.16]);
      santaPart(new THREE.ConeGeometry(.19,.42,24),santaRed,[0,1.68,-.08],[1,1,1],[0,0,.08]);
      santaPart(new THREE.SphereGeometry(.055,16,12),santaTrim,[0,1.88,-.08],[1,1,1]);
      for(const side of [-1,1]){
        santaPart(new THREE.CapsuleGeometry(.115,.48,6,12),santaRed,[side*.19,.43,.28],[1,1,1],[Math.PI/2,0,0]);
        santaPart(new THREE.CapsuleGeometry(.075,.43,6,12),santaRed,[side*.19,.23,.70],[1,1,1],[.12,0,0]);
        santaPart(new THREE.SphereGeometry(.11,16,12),santaBoot,[side*.19,.105,.83],[1.35,.55,1.8]);
        santaPart(new THREE.CapsuleGeometry(.085,.42,6,12),santaRed,[side*.34,.98,-.015],[1,1,1],[0,0,side*.30]);
      }
      const fallbackHand=new THREE.Group();fallbackHand.position.set(.39,.83,.16);fallbackHand.name="SantaRightHand";santaFallback.add(fallbackHand);
      santaFallback.userData.rightHand=fallbackHand;
      let ronaldoMixer=null;
      let ronaldoRig=null;
      let ronaldoState="idle";
      let ronaldoStateStarted=performance.now();
      let cupIsHeld=false;
      let cupReleaseStarted=0;
      let cupReleaseFrom=null;
      let mugAttachedToHand=false;
      let mugReleaseWorld=null;
      let resolveRonaldoReady, rejectRonaldoReady;
      const ronaldoReady=new Promise((resolve,reject)=>{resolveRonaldoReady=resolve;rejectRonaldoReady=reject;});
      const setRonaldoState=(next,now=performance.now())=>{
        if(ronaldoState===next)return;
        ronaldoState=next;
        ronaldoStateStarted=now;
        if(next==="notice"&&cupIsHeld){
          cupIsHeld=false;
          cupReleaseStarted=now;
          cupReleaseFrom=mug.position.clone();
        }
      };
      (async()=>{
        try{
          if(!window.supabase?.createClient)throw new Error("Supabase client unavailable; Santa cannot be prepared before the draw.");
          const client=window.supabase.createClient("https://afipejmgjkigcbohsxkt.supabase.co","sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z");
          const {data,error}=await client.from("site_settings").select("content").eq("id","public").maybeSingle();
          if(error)throw error;
          const visual=data?.content?.visual||{};
          Object.assign(drawOptions, visual.christmasDrawOptions || {});
          window.ESP_CHRISTMAS_DRAW_OPTIONS = {...drawOptions};
          const drawOverlay = sceneRoot.closest("#esp-draw-scene");
          (drawOverlay || sceneRoot).dispatchEvent(new CustomEvent("esp:draw-options", {detail: drawOptions}));
          gift.visible = drawOptions.gift !== false;
          if (drawOptions.paper === false) jar.children.forEach(child => { if (child.geometry?.type === "IcosahedronGeometry") child.visible = false; });
          const modelUrl=visual.christmasRonaldoModelUrl;
          if(!modelUrl)throw new Error("No Santa 3D model is configured in the owner settings.");
          const textures=visual.christmasRonaldoTextures||{};
          const isGlb=/\.glb(?:$|[?#])/i.test(modelUrl);
          const loaderModule=await import(isGlb
            ? "https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js?bundle"
            : "https://esm.sh/three@0.170.0/examples/jsm/loaders/FBXLoader.js?bundle");
          const manager=new THREE.LoadingManager();
          manager.setURLModifier(url=>{
            let name="";
            try{name=decodeURIComponent(url.split(/[\\/]/).pop().split("?")[0]);}catch(_){}
            return textures[name]||url;
          });
          const loader=isGlb?new loaderModule.GLTFLoader(manager):new loaderModule.FBXLoader(manager);
          loader.load(modelUrl,loaded=>{
            if(!sceneRoot.isConnected)return;
            const object=isGlb?loaded.scene:loaded;
            if(isGlb)object.animations=loaded.animations||[];
            object.name="Cristiano Ronaldo";
            // Keep the imported hierarchy intact: the Cinema4D node can be an
            // ancestor of the skinned mesh/skeleton, so removing it breaks the rig.
            // Normalize from the real skinned mesh only, never from helper nodes.
            object.updateMatrixWorld(true);
            const bones={};
            object.traverse(node=>{
              if(node.isBone)bones[node.name]=node;
              if(node.isMesh){node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false;}
            });
            // FBX exports often rename Mixamo/Sketchfab joints (e.g. mixamorigHips).
            // Resolve the important joints by normalized names as well as exact aliases.
            const normalizedBones=Object.entries(bones).map(([name,bone])=>[name.toLowerCase().replace(/[^a-z0-9]/g,""),bone]);
            const pickBone=(...aliases)=>{
              for(const alias of aliases){if(bones[alias])return bones[alias];}
              for(const alias of aliases){
                const key=alias.toLowerCase().replace(/[^a-z0-9]/g,"");
                const match=normalizedBones.find(([name])=>name===key||name.endsWith(key));
                if(match)return match[1];
              }
              return null;
            };
            const skinnedMeshes=[];
            object.traverse(node=>{if(node.isSkinnedMesh)skinnedMeshes.push(node);});
            if(!skinnedMeshes.length) object.traverse(node=>{if(node.isMesh)skinnedMeshes.push(node);});
            const placement=new THREE.Group();
            placement.name="RonaldoNormalizedPlacement";
            placement.add(object);
            ronaldoGroup.add(placement);
            placement.updateMatrixWorld(true);
            // Use the rig's pelvis-to-head direction to correct lying/sideways imports.
            // This preserves the original bone hierarchy and all mesh-to-skeleton links.
            const pelvis=pickBone("ValveBiped_Bip01_Pelvis","mixamorig:Hips","mixamorigHips","Hips","Pelvis","Bip01_Pelvis","Bip01Pelvis");
            const head=pickBone("ValveBiped_Bip01_Head1","mixamorig:Head","mixamorigHead","Head","Bip01_Head","Bip01Head");
            const up=new THREE.Vector3(0,1,0);
            const boundsOfRig=()=>{
              const box=new THREE.Box3();
              skinnedMeshes.forEach(mesh=>box.union(new THREE.Box3().setFromObject(mesh)));
              return box;
            };
            let rigBounds=boundsOfRig();
            // Use the actual anatomical pelvis-to-head vector in the model's LOCAL
            // coordinates. A bounding-box longest-axis guess can select an arm or leg
            // and leave the whole character lying sideways.
            let localBodyAxis=new THREE.Vector3(0,1,0);
            if(pelvis&&head){
              const p=pelvis.getWorldPosition(new THREE.Vector3());
              const h=head.getWorldPosition(new THREE.Vector3());
              const worldAxis=h.sub(p);
              if(worldAxis.length()>.0001){
                const inverseParent=placement.getWorldQuaternion(new THREE.Quaternion()).invert();
                localBodyAxis.copy(worldAxis.normalize()).applyQuaternion(inverseParent).normalize();
              }
            }
            const uprightRotation=new THREE.Quaternion().setFromUnitVectors(localBodyAxis,up);
            const sofaFacing=new THREE.Quaternion().setFromAxisAngle(up,Math.PI/2);
            // Compose the upright correction with the sofa-facing yaw. Assigning
            // rotation.y afterwards would erase the upright correction and lay him down again.
            placement.quaternion.copy(sofaFacing).multiply(uprightRotation);
            placement.updateMatrixWorld(true);
            rigBounds=boundsOfRig();
            // Normalize to a realistic adult standing height (about 1.75 m).
            // The seated pose is applied afterwards, so it naturally occupies less height.
            const rigSize=rigBounds.getSize(new THREE.Vector3());
            const rigHeight=Math.max(.001,rigSize.y);
            placement.scale.setScalar(2.22/rigHeight);
            placement.updateMatrixWorld(true);
            rigBounds=boundsOfRig();
            const rigCenter=rigBounds.getCenter(new THREE.Vector3());
            // Keep the feet on the room floor, not floating at cushion height.
            // The seated hip/knee pose then settles the pelvis onto the sofa cushion.
            placement.position.set(-4.92-rigCenter.x,-rigBounds.min.y,1.17-rigCenter.z);
            // Put the hips over the sofa cushion instead of leaving a standing-height
            // pelvis above the seat. The target is measured from the actual FBX rig.
            if(pelvis){
              placement.updateMatrixWorld(true);
              const pelvisPoint=pelvis.getWorldPosition(new THREE.Vector3());
              if(Number.isFinite(pelvisPoint.y)&&pelvisPoint.y>.05)placement.position.y+=.76-pelvisPoint.y;
            }
            placement.userData.seatBaseY=placement.position.y;
            placement.updateMatrixWorld(true);
            // Snapshot every joint's bind-pose quaternion before any procedural
            // performance is applied. This must exist before ronaldoRig is created;
            // otherwise the undefined reference aborts the GLB load callback.
            const baseRotations={},basePositions={};
            Object.entries(bones).forEach(([name,bone])=>{
              baseRotations[name]=bone.quaternion.clone();
              basePositions[name]=bone.position.clone();
            });
            // Keep the character independent from gift shake transforms.
            ronaldoRig={
              root:object,
              baseY:object.position.y,
              bones,
              baseRotations,
              basePositions,
              placement,
              pelvis:pickBone("ValveBiped_Bip01_Pelvis","mixamorig:Hips","mixamorigHips","Hips","Pelvis","Bip01_Pelvis","Bip01Pelvis"),
              head:pickBone("ValveBiped_Bip01_Head1","mixamorig:Head","mixamorigHead","Head","Bip01_Head","Bip01Head"),
              rightUpperArm:pickBone("ValveBiped_Bip01_R_UpperArm","mixamorig:RightArm","mixamorigRightArm","RightArm","Bip01_R_UpperArm","Bip01RUpperArm","R_UpperArm","upperarm_r","RightShoulder"),
              rightForearm:pickBone("ValveBiped_Bip01_R_Forearm","mixamorig:RightForeArm","mixamorigRightForeArm","RightForeArm","Bip01_R_Forearm","Bip01RForeArm","R_Forearm","lowerarm_r"),
              rightHand:pickBone("ValveBiped_Bip01_R_Hand","mixamorig:RightHand","mixamorigRightHand","RightHand","Bip01_R_Hand","Bip01RHand","R_Hand","hand_r"),
              leftUpperArm:pickBone("ValveBiped_Bip01_L_UpperArm","mixamorig:LeftArm","mixamorigLeftArm","LeftArm","Bip01_L_UpperArm","Bip01LUpperArm","L_UpperArm","upperarm_l","LeftShoulder"),
              leftForearm:pickBone("ValveBiped_Bip01_L_Forearm","mixamorig:LeftForeArm","mixamorigLeftForeArm","LeftForeArm","Bip01_L_Forearm","Bip01LForeArm","L_Forearm","lowerarm_l"),
              rightThigh:pickBone("ValveBiped_Bip01_R_Thigh","mixamorig:RightUpLeg","mixamorigRightUpLeg","RightUpLeg","Bip01_R_Thigh","Bip01RThigh","R_Thigh","thigh_r"),
              leftThigh:pickBone("ValveBiped_Bip01_L_Thigh","mixamorig:LeftUpLeg","mixamorigLeftUpLeg","LeftUpLeg","Bip01_L_Thigh","Bip01LThigh","L_Thigh","thigh_l"),
              rightCalf:pickBone("ValveBiped_Bip01_R_Calf","mixamorig:RightLeg","mixamorigRightLeg","RightLeg","Bip01_R_Calf","Bip01RCalf","R_Calf","calf_r","shin_r"),
              leftCalf:pickBone("ValveBiped_Bip01_L_Calf","mixamorig:LeftLeg","mixamorigLeftLeg","LeftLeg","Bip01_L_Calf","Bip01LCalf","L_Calf","calf_l","shin_l"),
              spine:pickBone("ValveBiped_Bip01_Spine","mixamorig:Spine","mixamorigSpine","Spine","Spine1"),
              proceduralSafe:!!(pelvis &&
                pickBone("ValveBiped_Bip01_R_UpperArm","mixamorig:RightArm","RightArm","Bip01_R_UpperArm","upperarm_r") &&
                pickBone("ValveBiped_Bip01_L_UpperArm","mixamorig:LeftArm","LeftArm","Bip01_L_UpperArm","upperarm_l") &&
                pickBone("ValveBiped_Bip01_R_Thigh","mixamorig:RightUpLeg","RightUpLeg","Bip01_R_Thigh","thigh_r") &&
                pickBone("ValveBiped_Bip01_L_Thigh","mixamorig:LeftUpLeg","LeftUpLeg","Bip01_L_Thigh","thigh_l")),
              // Do not guess FBX local joint axes. Keep the artist-authored seated
              // bind pose until the skeleton has been inspected and calibrated.
              disableProceduralPose:true,
              loadedAt:performance.now()
            };
            // The supplied FBX contains a rig. Its bundled take is not a complete
            // seated/celebration performance, so the scene drives the required actions
            // on the actual ValveBiped bones instead of pretending one generic clip does it.
            if(object.animations?.length){
              ronaldoMixer=new THREE.AnimationMixer(object);
              const idleClip=object.animations.find(clip=>/idle|sit|rest|relax/i.test(clip.name));
              if(idleClip&&idleClip.duration>0)ronaldoMixer.clipAction(idleClip).play();
            }
            santaFallback.visible=false;
            ronaldoGroup.visible=true;
            ronaldoGroup.userData.ronaldoLoaded=true;
            ronaldoGroup.userData.rigBoneCount=Object.keys(bones).length;
            ronaldoGroup.userData.animationClipCount=object.animations?.length||0;
            if(!object.animations?.length)console.warn("[Satfeed 3D draw] Santa FBX has no animation clips; procedural fallback motion is enabled.");
            if(!Object.keys(bones).length)console.warn("[Satfeed 3D draw] Santa FBX has no skeleton bones; only whole-model fallback motion is available.");
            resolveRonaldoReady(true);
            console.info("[Satfeed 3D draw] Ronaldo FBX loaded.",{
              bones:Object.keys(bones).length,
              clips:object.animations?.map(clip=>clip.name)||[]
            });
          },undefined,error=>{console.error("[Satfeed 3D draw] Ronaldo FBX loading failed.",error);rejectRonaldoReady(error);});
        }catch(error){console.error("[Satfeed 3D draw] Ronaldo model unavailable.",error);rejectRonaldoReady(error);}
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
        // On narrow screens shift the framing slightly left so Santa, jar and
        // gift all remain in the same portrait composition.
        camera.position.x=compact?-.95:0;
        camera.lookAt(compact?-.95:0,2.65,-.7);
        camera.fov=compact?Math.min(58,42+(700-w)*.04):38;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(roomFrame);

      const onShake = e => {
        const requested=Math.max(Number(e.detail?.count)||0,Number(sceneRoot.dataset.shakes)||0,shakeCount+1);
        shakeCount=Math.min(3,requested);
        // SHAKE IT animates only the gift. Ronaldo must remain seated and still.
        // Restart a strong, visible physical impulse for every button press.
        shakeStarted=performance.now();
        if(shakeCount>=3){opening=true;closedAt=shakeStarted;}
      };
      sceneRoot.addEventListener("esp:draw-shake",onShake,true);
      let ronaldoStandStarted=0;
      const onTicketFront = () => {
        celebrationStart=performance.now();
        garlandRevealStarted=celebrationStart+2000;
        // Santa stays seated for the entire reveal; the previous stand/clap
        // sequence was causing the rig to rise through the sofa.
        setRonaldoState("idle",celebrationStart);
      };
      sceneRoot.addEventListener("esp:draw-ticket-front",onTicketFront);
      const onReveal = e => {
        const winner=e.detail?.winnerName||"WINNER";
        // Keep Santa seated while the ticket travels.
        ronaldoStandStarted=0;
        setRonaldoState("idle",performance.now());
        drawTicket(winner);
        // The third shake already started the single lid-opening animation.
        // Revealing the ticket must not restart the lid a second time.
        celebrationStart=0;
        if(drawOptions.ticket === false) return;
        paper.visible=true;
        giftBall.visible=true;
        giftBall.position.set(1.48,.52,.42);
        giftBall.material.clippingPlanes=[giftAperturePlane];
        const start=performance.now();
        const from=paper.geometry.attributes.position.array.slice();
        const to=paper.geometry.userData.flatPositions;
        const flight=new THREE.CatmullRomCurve3([
          // First rise vertically from inside the gift through its top aperture.
          new THREE.Vector3(1.48,.55,.42),
          new THREE.Vector3(1.48,1.05,.42),
          new THREE.Vector3(1.48,1.62,.42),
          // Only after clearing the lid does the ticket travel toward the viewer.
          new THREE.Vector3(1.35,2.12,1.18),
          new THREE.Vector3(.82+camera.position.x*.18,2.02,2.9),
          new THREE.Vector3(camera.position.x*.45,2.22,4.45),
          new THREE.Vector3(camera.position.x,2.18,6.25)
        ],false,"centripetal",.45);
        let switched=false;
        const unfold=now=>{
          if(!sceneRoot.isConnected)return;
          const p=Math.min(1,(now-start)/3400),q=ease(p);
          const attr=paper.geometry.attributes.position;
          for(let i=0;i<attr.array.length;i++)attr.array[i]=from[i]+(to[i]-from[i])*q;
          attr.needsUpdate=true;
          if(p>=1){paper.geometry.computeVertexNormals();paper.geometry.computeBoundingSphere();}
          // A continuous curved flight toward the camera, with gentle deceleration
          // as the ticket reaches its readable foreground position.
          paper.position.copy(flight.getPoint(q));
          const ballT=Math.min(1,Math.max(0,(p-.02)/.52));
          const ballEase=ease(ballT);
          if(ballT<.64){
            giftBall.position.set(1.48,.52+ballEase*1.12,.42);
          }else{
            const ballOut=ease((ballT-.64)/.36);
            giftBall.material.clippingPlanes=[];
            giftBall.position.set(1.48-ballOut*.72,1.64+ballOut*.42,.42+ballOut*1.7);
          }
          giftBall.rotation.set(q*4,q*5,q*3);
          if(p>.995)giftBall.visible=false;
          const revealDistance=Math.max(.1,camera.position.z-6.25);
          const mobileFit=camera.aspect<.82
            ? (2*revealDistance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect*.88)/1.75
            : 1.54;
          paper.scale.setScalar(.82+q*(Math.max(.82,Math.min(1.54,mobileFit))-.82));
          paper.rotation.set((1-q)*.2,(1-q)*.14,(1-q)*.1+Math.sin(q*Math.PI)*.035);
          if(!switched&&p>.58){paper.material=ticketMat;switched=true;}
          if(p<1)requestAnimationFrame(unfold);
        };
        requestAnimationFrame(unfold);
      };
      sceneRoot.addEventListener("esp:draw-reveal",onReveal);

      let raf=0;
      const render=now=>{
        if(!sceneRoot.isConnected){cancelAnimationFrame(raf);ro.disconnect();sceneRoot.removeEventListener("esp:draw-shake",onShake);sceneRoot.removeEventListener("esp:draw-reveal",onReveal);sceneRoot.removeEventListener("esp:draw-ticket-front",onTicketFront);renderer.dispose();return;}
        const frameDelta=lastRenderTime?Math.min(2.5,(now-lastRenderTime)/16.667):1;
        if(ronaldoMixer)ronaldoMixer.update(Math.min(.05,frameDelta/60));
        lastRenderTime=now;
        // The 3D module loads asynchronously. Read the DOM shake counter every frame as
        // a safety net so clicks made before Three.js finishes mounting are never lost.
        const requestedShakeCount=Math.min(3,Number(sceneRoot.dataset.shakes)||0);
        if(requestedShakeCount>shakeCount){
          shakeCount=requestedShakeCount;
          // Gift shake counter must never drive Ronaldo's pose.
          shakeStarted=now;
          if(shakeCount>=3){opening=true;closedAt=now;}
        }
        const t=(now-clockStart)/1000;
        const ms=t*1000;
        // Procedural performance on the real FBX rig: seated cocoa idle, natural
        // glances/wave, reaction to the gift, stand-up, applause and SIUUU celebration.
        if(ronaldoRig){
          if(ronaldoRig.root)ronaldoRig.root.position.y=ronaldoRig.baseY;
          const rig=ronaldoRig;
          const age=(now-rig.loadedAt)/1000;
          const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
          const setPose=(bone,angles,weight=1)=>{
            if(!bone||rig.disableProceduralPose)return;
            const key=bone.name,base=rig.baseRotations[key];
            if(!base)return;
            const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(angles[0]*weight,angles[1]*weight,angles[2]*weight,"XYZ"));
            bone.quaternion.copy(base).multiply(q);
          };
          const setBonePosition=(bone,offset,weight=1)=>{
            if(!rig.proceduralSafe||!bone)return;
            const base=rig.basePositions[bone.name];
            if(!base)return;
            bone.position.copy(base).add(new THREE.Vector3(offset[0]*weight,offset[1]*weight,offset[2]*weight));
          };
          // Full seated posture: lower hips, fold both thighs and knees,
          // then blend the complete body into a standing posture on reveal.
          const standing=ronaldoState==="stand"||ronaldoState==="celebrate";
          const standBlend=standing?smooth((now-(ronaldoStandStarted||ronaldoStateStarted))/3000):0;
          const sitBlend=1-standBlend;
          const celebrating=ronaldoState==="celebrate";
          setBonePosition(rig.pelvis,[0,-.16,.08],sitBlend);
          setPose(rig.pelvis,[-.10,0,0],sitBlend);
          // Fold at the hips and knees into a relaxed sofa sit, rather than
          // leaving the legs extended in the model's original bind pose.
          setPose(rig.rightThigh,[-1.18,0,.06],sitBlend);
          setPose(rig.leftThigh,[-1.18,0,-.06],sitBlend);
          setPose(rig.rightCalf,[1.42,0,0],sitBlend);
          setPose(rig.leftCalf,[1.42,0,0],sitBlend);
          setPose(rig.spine,[.12,0,0],sitBlend);
          // Raise gradually from the cushion while the knees and hips unbend.
          if(rig.placement)rig.placement.position.y=rig.placement.userData.seatBaseY+.48*standBlend-.035*sitBlend;
          // Relaxed arm, then a slow reach and drink from the cup, returning it to the table.
          const reach=smooth((age-3.1)/.9)*(1-smooth((age-7.15)/.85));
          // Use restrained local rotations so differing FBX bone axes do not
          // turn the reach into the exaggerated straight-arm pose.
          setPose(rig.rightUpperArm,[-.08,0,-.20],1-.78*reach);
          setPose(rig.leftUpperArm,[-.08,0,.20],1);
          setPose(rig.rightForearm,[-.32,0,0],1-.78*reach);
          setPose(rig.leftForearm,[-.32,0,0],1);
          setPose(rig.rightUpperArm,[-.30,-.05,-.50],.78*reach);
          setPose(rig.rightForearm,[-.88,0,0],.78*reach);
          setPose(rig.rightHand,[.07,0,.05],.48*reach);
          const drink=smooth((age-4.15)/.8)*(1-smooth((age-6.25)/.8));
          const cupStart=new THREE.Vector3(-2.7,.51,1.35);
          if(!celebrating){
            if(age<3.1){
              const hand=rig.rightHand||santaFallback.userData.rightHand;
              if(hand){
                if(mug.parent!==hand)hand.attach(mug);
                mug.position.set(0,-.055,.035);
              }else{
                if(mug.parent!==scene)scene.attach(mug);
                mug.position.set(-4.53,1.28,1.30);
              }
              mugAttachedToHand=true;
              mugReleaseWorld=null;
            }else if(age<7.35&&rig.rightHand){
              // The cup becomes a real child of the hand bone while being held.
              rig.root.updateMatrixWorld(true);
              if(mug.parent!==rig.rightHand)rig.rightHand.attach(mug);
              mug.position.set(0,-.095,.035);
              mugAttachedToHand=true;
              mugReleaseWorld=null;
            }else{
              // Detach while preserving its world transform, then follow a smooth
              // hand-to-table arc instead of flying linearly through the room.
              if(mug.parent!==scene){
                scene.attach(mug);
                mugReleaseWorld=mug.position.clone();
              }
              mugAttachedToHand=false;
              const p=smooth((age-7.35)/.8);
              const from=mugReleaseWorld||cupStart.clone();
              const arc=new THREE.CubicBezierCurve3(
                from,
                from.clone().add(new THREE.Vector3(-.12,-.12,.08)),
                cupStart.clone().add(new THREE.Vector3(.08,.38,0)),
                cupStart
              );
              mug.position.copy(arc.getPoint(p));
              if(age>=8.15){mug.position.copy(cupStart);mugReleaseWorld=null;}
            }
            mug.rotation.set(0,0,-.10*drink);
          }
          // Head follows the scene, then turns toward the viewer when the winner is shown.
          setPose(rig.head,[.025,celebrating?-.22:-.025,celebrating?-.16:Math.sin(now*.0007)*.035],celebrating?1:.7);
          // A gentle breathing/idle motion is layered on the spine.
          if(!celebrating)setPose(rig.spine,[.08+Math.sin(now*.0018)*.012,0,0],sitBlend);
          // On reveal he rises and applauds with both arms, independently of gift shake.
          if(celebrating){
            const clap=smooth((now-ronaldoStateStarted-1550)/500);
            setPose(rig.rightUpperArm,[-.20,0,-.78],clap);
            setPose(rig.leftUpperArm,[-.20,0,.78],clap);
            setPose(rig.rightForearm,[-.92,0,0],clap);
            setPose(rig.leftForearm,[-.92,0,0],clap);
            const clapPulse=clap*(.5+.5*Math.sin((now-ronaldoStateStarted)*.012));
            setPose(rig.rightUpperArm,[-.20,0,-.78-clapPulse*.07],clap);
            setPose(rig.leftUpperArm,[-.20,0,.78+clapPulse*.07],clap);
          }
        }
        // Visible fallback performance for FBX files whose skeleton aliases do not match
        // the expected humanoid rig. This guarantees Santa is never a frozen statue:
        // breathe, sway gently while seated, then rise during the reveal.
        if(ronaldoRig && !ronaldoRig.proceduralSafe && ronaldoRig.placement){
          const age=(now-ronaldoRig.loadedAt)/1000;
          const stand=ronaldoState==="stand"||ronaldoState==="celebrate";
          const p=Math.max(0,Math.min(1,(now-(ronaldoStandStarted||ronaldoStateStarted))/3000));
          const standBlend=stand?p*p*(3-2*p):0;
          ronaldoRig.placement.position.y=ronaldoRig.placement.userData.seatBaseY+.48*standBlend+Math.sin(now*.0017)*.018;
          ronaldoGroup.rotation.y=Math.sin(now*.0008)*.025;
          ronaldoGroup.rotation.z=Math.sin(now*.0013)*.012;
          if(ronaldoState!=="celebrate")ronaldoGroup.position.y=Math.sin(now*.0021)*.018;
          else ronaldoGroup.position.y=.025+Math.sin(now*.004)*.025;
        }
        // Quiet environmental motion keeps the room alive while the draw is idle.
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
        steam.forEach((plume,i)=>{
          const phase=(now/1450+i/3)%1;
          plume.position.y=.3+phase*.08;
          plume.scale.set(1,.72+phase*.6,1);
          plume.material.opacity=.24*(1-phase);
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
            selectedSlipPath=new THREE.CatmullRomCurve3([
              selectedSlipStart,
              new THREE.Vector3(selectedSlipStart.x-.08,2.52,selectedSlipStart.z+.02),
              new THREE.Vector3(-.72,2.82,.02),
              new THREE.Vector3(.55,2.66,-.08),
              new THREE.Vector3(1.48,2.12,.42),
              new THREE.Vector3(1.48,1.72,.42),
              new THREE.Vector3(1.48,1.34,.42),
              new THREE.Vector3(1.48,.78,.42)
            ],false,"centripetal",.35);
          }
          const start=selectedSlipStart||new THREE.Vector3(-1.45,1.25,.1);
          paper.visible=true;
          const lidOpen=ease(Math.min(1,(ms-9800)/720));
          // Hinge is on the rear edge (z = -0.73): negative X lifts the front edge away from the paper path.
          lidPivot.rotation.x=-1.42*lidOpen;
          // One continuous physical arc: lift clear of the jar rim, travel above
          // the gift, align over its opening, then descend through the hole.
          const point=selectedSlipPath ? selectedSlipPath.getPoint(q) : start.clone();
          paper.position.copy(point);
          // Keep the paper small and curled while airborne; flatten it slightly
          // only as it enters the present, with no sudden size jump.
          paper.scale.setScalar(.62+q*.12);
          paper.material.opacity=Math.max(0,1-ease(Math.max(0,(p-.975)/.025)));
          paper.rotation.set(.16+Math.sin(q*Math.PI*2)*.18,Math.sin(q*Math.PI*3)*.22,(1-q)*-.38+Math.sin(q*Math.PI*2)*.12);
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
        }
        raf=requestAnimationFrame(render);
      };
      // Render the room immediately. Santa is a remote FBX and must never hold
      // the whole scene behind a black/empty screen while the asset downloads.
      clockStart=performance.now();
      stage.dataset.webglMounted="ready";
      sceneRoot.dataset.webgl3d="ready";
      ronaldoReady.catch(error=>console.warn("[Satfeed 3D draw] Santa will remain on the safe seated fallback while the FBX is unavailable.",error));
      raf=requestAnimationFrame(render);
    } catch(err) {
      stage.dataset.webglMounted="fallback";
      sceneRoot.dataset.webgl3d="failed";
      roomFrame.classList.remove("esp-webgl-room-ready","esp-webgl-loading");
      roomFrame.classList.add("esp-webgl-fallback");
      console.error("[Satfeed 3D draw] WebGL scene failed; retaining CSS fallback.",err);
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