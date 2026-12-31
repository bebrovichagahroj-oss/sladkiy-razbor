// Размеры условны. Единица сцены равна радиусу корпуса.
function buildModel(T, scene, lowPower) {
  const root = new T.Group()
  scene.add(root)
  const groups = Array.from({length:8}, (_, id) => {
    const group = new T.Group()
    group.userData.part = id
    root.add(group)
    return group
  })
  const [key, pin, top, seam, label, shell, filling, base] = groups
  const sides = lowPower ? 64 : 144
  const tau = Math.PI*2
  const xyz = (x,y,z) => new T.Vector3(x,y,z)
  function texture(c) {
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }

  // Large studio lights and dark flags, reflected by the rolled edges.
  function studio() {
    const c=document.createElement('canvas'), g=c.getContext('2d')
    c.width=1024; c.height=512
    const light=g.createLinearGradient(0,0,0,512)
    ;['#bcbac1','#45403c','#ada392','#676560','#343337','#d5d5d0','#f5f2eb'].forEach((col,i)=>light.addColorStop(i/6,col))
    g.fillStyle=light;g.fillRect(0,0,1024,512)
    for (const [x,y,w,h,col] of [
      [0,32,89,422,'#fffdf7'],[94,85,24,382,'#181714'],[164,100,121,304,'#fff'],
      [305,55,42,405,'#151616'],[368,128,26,260,'#eff2f8'],[474,78,122,367,'#fffaed'],
      [615,42,96,378,'#282622'],[740,68,42,375,'#fff'],[817,154,88,288,'#333133'],
      [930,98,74,324,'#fff'],[124,386,360,38,'#fcfcff'],[526,62,392,44,'#ffffff']
    ]){g.fillStyle=col;g.fillRect(x,y,w,h)}
    const env=texture(c)
    env.mapping=T.EquirectangularReflectionMapping
    scene.environment=env
    scene.add(new T.HemisphereLight(0xfffcf4,0xffe6c6,1.52))
    const sun=new T.DirectionalLight(0xfff8ed,2.1)
    sun.position.set(-4,6,5);scene.add(sun)
    const rim=new T.DirectionalLight(0xe9f7ff,1.42)
    rim.position.set(6,3,-4);scene.add(rim)
  }
  if (!lowPower) studio()
  const finish = (color,metalness=.88,roughness=.255,envMapIntensity=1.22) =>
    new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity,side:T.DoubleSide})
  const tin=finish(0xd0cec7),bright=finish(0xf2f1e9,.9,.16,1.26)
  const wall=finish(0xc8c7c1,.87,.32),groove=finish(0x5c5752,.82,.39,.82)
  const milk=finish(0xffe6b3,0,.212,.34),paper=finish(0xfffcf6,0,.67,.32)
  paper.map=texture(makeLabel())
  paper.side=T.FrontSide
  const lining=finish(0xe1c999,.56,.4,.72)
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  function lathe(parent,profile,mat,segments=sides){
    return mesh(parent,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),segments),mat)
  }
  function ring(parent,r,y,t,mat,segments=sides){
    const m=mesh(parent,new T.TorusGeometry(r,t,lowPower?6:10,segments),mat,0,y,0)
    m.rotation.x=Math.PI/2
    return m
  }
  // Brushed tin. Planar coordinates keep the machining grooves concentric.
  function pressedTin() {
    const size=lowPower?512:1024
    const c=document.createElement('canvas'),g=c.getContext('2d')
    c.width=c.height=size
    const pixels=g.createImageData(size,size),data=pixels.data
    let seed=217
    function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
    const grain=Float32Array.from({length:1550},()=>random()*19)
    for(let i=0;i<size*size;i++){
      const u=(i%size)*2/size-1,v=Math.floor(i/size)*2/size-1
      const r=Math.hypot(u,v),a=Math.atan2(v,u)
      let shade=213+grain[Math.floor(r*1024)]+(random()-.5)*12
      shade+=Math.sin(a*2+.56)*22+Math.cos(a*4-.32)*9+Math.sin(220*r)*2.5
      shade-=67*Math.exp(-((r-.895)**2)*1300)
      data[i*4]=shade;data[i*4+1]=shade+1;data[i*4+2]=shade+4;data[i*4+3]=255
    }
    g.putImageData(pixels,0,0)
    const material=finish(0xfaf9f4,.89,.268,1.44)
    material.map=texture(c)
    if(!lowPower){
      material.bumpMap=material.map
      material.bumpScale=.00072
    }
    return material
  }
  function planar(obj){
    const {position:p,uv}=obj.geometry.attributes
    for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/2,.5-p.getZ(i)/2)
    return obj
  }
  const brushed=pressedTin()
  // Contact darkening beneath the pull tab, fading as the key separates.
  const keyShade=document.createElement('canvas')
  keyShade.width=keyShade.height=384
  const shade=keyShade.getContext('2d')
  shade.filter='blur(12px)'
  shade.fillStyle='#23170e'
  shade.beginPath()
  shade.roundRect(93,39,202,316,92)
  shade.ellipse(194,130,53,60,0,0,tau)
  shade.fill('evenodd')
  const contact=mesh(top,new T.PlaneGeometry(.96,1.33),
    new T.MeshBasicMaterial({map:texture(keyShade),transparent:true,depthWrite:false,opacity:.46}),.027,.017,.399)
  contact.rotation.x=-Math.PI/2
  contact.raycast=()=>{}
  contact.visible=!lowPower

  if(!lowPower){
    // Paper fibres and the slight gloss of the printed coating.
    const fibres=document.createElement('canvas')
    fibres.width=fibres.height=384
    const ctx=fibres.getContext('2d'),noise=ctx.createImageData(384,384)
    for(let i=0;i<noise.data.length;i+=4){
      const value=134+Math.random()*106
      noise.data.set([value,value,value,255],i)
    }
    ctx.putImageData(noise,0,0)
    const fibreMap=new T.CanvasTexture(fibres)
    fibreMap.wrapS=fibreMap.wrapT=T.RepeatWrapping
    fibreMap.repeat.set(6,2)
    paper.roughnessMap=paper.bumpMap=fibreMap
    paper.bumpScale=.0008
    paper.roughness=.59
    paper.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float facing = abs(normal.z);
        float edgeLight = exp(-pow(abs(normal.x+.49)*4.1,2.0));
        float vignette = smoothstep(.0,.88,facing);
        outgoingLight *= .58+.44*vignette;
        outgoingLight += vec3(.072,.067,.058)*edgeLight + vec3(.106,.092,.078)*pow(1.-facing,3.);
        #include <opaque_fragment>`)
    }
    // Warm translucent edge shading and narrow reflections on the viscous liquid.
    milk.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 N=normalize(normal);
        float face=abs(N.z);
        float edge=pow(1.-face,1.55);
        vec3 key=normalize(vec3(-.44,.36,.83));
        float glint=pow(max(0.,dot(N,key)),76.);
        float strip=exp(-pow(abs(N.x+.5)*15.,2.))*smoothstep(.42,.93,face);
        float bounce=exp(-pow(abs(N.x-.79)*19.,2.))*smoothstep(.3,.72,face);
        outgoingLight *= mix(vec3(1.),vec3(.69,.46,.24),edge);
        outgoingLight += vec3(1.,.945,.84)*(.59*glint+.32*strip+.20*bounce+.22*pow(1.-face,5.));
        #include <opaque_fragment>`)
    }
  }

  // The key surrounds a finger opening and a second hole for the rivet.
  const shape=new T.Shape()
  shape.moveTo(-.128,-.468)
  shape.quadraticCurveTo(-.167,-.43,-.17,-.28)
  shape.bezierCurveTo(-.184,-.14,-.262,.04,-.26,.24)
  shape.bezierCurveTo(-.26,.55,.26,.55,.26,.24)
  shape.bezierCurveTo(.262,.04,.184,-.14,.17,-.28)
  shape.quadraticCurveTo(.167,-.43,.128,-.468)
  shape.closePath()
  const finger=new T.Path()
  finger.absellipse(0,.201,.18,.196,0,tau,false)
  const fastening=new T.Path()
  fastening.absarc(0,-.268,.065,0,tau,false)
  shape.holes.push(finger,fastening)
  const tab=mesh(key,new T.ExtrudeGeometry(shape,{depth:.027,bevelThickness:.012,bevelSize:.012,bevelSegments:3,curveSegments:20}),bright,0,-.013,0)
  tab.rotation.x=-Math.PI/2
  const lip=ring(key,.197,.025,.011,tin,48)
  lip.scale.y=1.09;lip.position.z=-.201
  for (const sign of [-1,1]){
    const ridge=mesh(key,new T.CapsuleGeometry(.016,.22,4,10),tin,sign*.134,.022,.171)
    ridge.rotation.x=Math.PI/2;ridge.rotation.z=sign*.12
  }
  lathe(pin,[[0,-.05],[.059,-.05],[.059,.028],[.092,.029],[.098,.041],[.097,.056],[.081,.066],[.069,.068],[.053,.06],[0,.06]],bright,48)
  ring(pin,.068,.066,.005,groove,48)
  // Recessed lid and score line. The seam is separated for illustration.
  planar(lathe(top,[[0,-.023],[.85,-.023],[.913,-.019],[.935,-.01],[.935,.008],[.928,.014],[.905,.014],[.895,.002],[.868,.002],[.857,.011],[.838,.011],[.828,0],[.57,0],[.555,-.012],[.52,-.012],[.51,0],[0,0]],brushed))
  ring(top,.915,.009,.007,bright)
  ring(top,.893,.005,.006,groove)
  ring(top,.867,.009,.006,bright)
  ring(top,.54,-.007,.009,bright)
  ring(top,.44,.001,.006,tin)
  ring(top,.799,.001,.004,bright)
  ring(top,.811,.001,.003,groove)
  for(const r of [.49,.53,.81,.836])ring(top,r,-.024,.009,tin)
  const fold=[[.928,-.045],[.948,-.05],[1.001,-.05],[1.025,-.04],[1.032,-.028],[1.032,.024],[1.027,.04],[1.01,.05],[.987,.05],[.972,.038],[.964,.009],[.956,-.018],[.946,-.023],[.932,-.013],[.925,-.012],[.928,-.045]]
  lathe(seam,fold,bright)
  ring(seam,1.032,-.02,.005,groove)
  ring(seam,.967,.01,.006,groove)

  // Magnified cutaway. Two bent strips form five interleaved layers.
  const section=new T.Group()
  seam.add(section)
  function strip(path,color){
    const points=path.getPoints(20)
    const edges=[[],[]]
    points.forEach((v,i)=>{
      const dir=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      const normal=new T.Vector2(-dir.y,dir.x)
      edges[0].push(v.clone().addScaledVector(normal,.094))
      edges[1].push(v.clone().addScaledVector(normal,-.094))
    })
    const profile=new T.Shape(edges[0].concat(edges[1].reverse()))
    const solid=new T.ExtrudeGeometry(profile,{depth:.53,bevelThickness:.018,bevelSize:.014,bevelSegments:3})
    mesh(section,solid,finish(color,.2,.39,.45),.14,0,-.265)
  }
  const capPath=new T.Path()
  capPath.moveTo(-1.12,-.49);capPath.lineTo(-.68,-.49)
  capPath.quadraticCurveTo(-.46,-.49,-.46,-.27);capPath.lineTo(-.46,.63)
  capPath.bezierCurveTo(-.46,1.05,.58,1.05,.58,.63)
  capPath.lineTo(.58,-.34);capPath.bezierCurveTo(.58,-.79,.06,-.79,.06,-.34)
  capPath.lineTo(.06,.38)
  const sidePath=new T.Path()
  sidePath.moveTo(-.2,-1);sidePath.lineTo(-.2,.43)
  sidePath.bezierCurveTo(-.2,.79,.32,.79,.32,.43);sidePath.lineTo(.32,-.4)
  strip(capPath,0xca5926);strip(sidePath,0x21738c)

  // The paper mesh can be laid flat without replacing the label artwork.
  const wrap=mesh(label,new T.PlaneGeometry(1,2.16,sides,lowPower?1:92),paper)
  const paperBack=finish(0xfaf0d7,0,.81,.11)
  paperBack.side=T.BackSide
  mesh(label,wrap.geometry,paperBack)
  let previous=-1
  function unroll(progress) {
    if (previous===progress) return
    previous=progress
    const a=wrap.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      const u=i%(sides+1)/sides-.5
      const angle=tau*u*(1-progress),r=1.008/Math.max(.0001,1-progress)
      const y=a.getY(i)
      const lap=u<-.488?.0055:0
      const emboss=(.00155*Math.cos((y+.006)*tau/.16)+lap+.0006*Math.sin(16*y+u*50))*(1-progress)
      a.setXYZ(i, progress>.9999?u*tau*1.008:Math.sin(angle)*(r+emboss),y,
        (Math.cos(angle)-1)*r+1.008*(1-progress)+Math.cos(angle)*emboss)
    }
    a.needsUpdate=true
    wrap.geometry.computeVertexNormals()
    wrap.geometry.computeBoundingSphere()
  }
  unroll(0)
  const profile=[[.981,-1.126],[.999,-1.126],[.999,-1.051]]
  for (let i=0;i<13;i++){
    const y=-.966+i*.16
    profile.push([.999,y-.036],[.993,y-.02],[.984,y-.012],[.984,y+.012],[.993,y+.02],[.999,y+.036])
  }
  profile.push([.999,1.12],[.981,1.12])
  lathe(shell,profile,wall)
  lathe(shell,[[.981,1.12],[.981,-1.126]],lining)
  for(const y of [-1.112,1.104])ring(shell,.993,y,.011,bright)
  // Cream coloured volume with a shallow spiral on the top surface.
  const creamBody=lathe(filling,[[0,-1.081],[.932,-1.081],[.963,-1.06],[.967,-1.035],[.967,1.008],[.961,1.032],[.948,1.044]],milk)
  const cream=new T.PlaneGeometry(2,2,lowPower?44:104,lowPower?44:104)
  const pos=cream.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=-pos.getY(i)
    const u=x*Math.sqrt(1-z*z*.5),v=z*Math.sqrt(1-x*x*.5)
    const r=Math.hypot(u,v),angle=Math.atan2(v,u)
    const crest=Math.pow((1+Math.cos(14*r+angle))/2,3)
    const y=1.015+.072*(1-r)**3+.049*Math.sin(Math.PI*r)*crest+.009*r**18
    pos.setXYZ(i,u*.948,y,v*.948)
  }
  cream.computeVertexNormals()
  const creamTop=mesh(filling,cream,milk)
  const fluid=createPour(T,scene,root,filling,creamBody,creamTop,milk,lowPower)
  planar(lathe(base,[[0,-.006],[.35,-.006],[.38,-.022],[.412,-.022],[.434,0],[.61,0],[.63,-.024],[.665,-.024],[.69,0],[.835,0],[.86,-.018],[.91,-.018],[.935,.02],[.966,.014],[.971,-.041],[.984,-.054],[1.01,-.054],[1.031,-.04],[1.031,.019],[1.024,.04],[1.004,.047],[.98,.042],[.965,.035],[0,.035]],brushed))
  for (const r of [.396,.648,.887,.989])ring(base,r,r>.94?-.05:-.022,.008,bright)
  ring(base,1.03,.024,.004,groove)
  const ink=document.createElement('canvas')
  ink.width=512;ink.height=512
  const stamp=ink.getContext('2d')
  stamp.textAlign='center';stamp.fillStyle='#35383b'
  stamp.font='bold 54px monospace';stamp.fillText('ЛГ · 0380',256,240)
  stamp.font='bold 38px monospace';stamp.fillText('ОБРАЗЕЦ',256,297)
  const print=new T.MeshBasicMaterial({map:texture(ink),alphaTest:.35})
  mesh(base,new T.PlaneGeometry(.85,.85),print,0,-.007,0).rotation.x=Math.PI/2

  const rest=[xyz(0,1.168,.421),xyz(0,1.168,.689),xyz(0,1.128,0),xyz(0,1.137,0),
              xyz(0,0,0),xyz(0,0,0),xyz(0,0,0),xyz(0,-1.13,0)]
  const apart=[xyz(-.48,2.98,0),xyz(.65,2.98,0),xyz(0,2.14,0),xyz(0,1.40,0),
              xyz(-2.39,-.44,0),xyz(0,-.44,0),xyz(2.39,-.44,0),xyz(0,-2.36,0)]
  const hinge=xyz(0,1.128,-.925),xAxis=xyz(1,0,0)
  const pivot=xyz(0,1.168,.689)
  function arrange(spread,open,flat,isolated,cutaway){
    for (const child of seam.children)child.visible=(child===section)===cutaway
    contact.visible=!lowPower && isolated<0 && spread<.27
    contact.material.opacity=.52*Math.max(0,1-spread*4)*(1-.32*open)
    unroll(flat)
    groups.forEach((g,i)=>{
      g.visible=isolated<0||isolated===i
      g.rotation.set(0,0,0)
      if(isolated>=0){g.position.set(0,0,0);return}
      g.position.lerpVectors(rest[i],apart[i],spread)
      g.position.y-=spread*.29
      if(i<3&&open>0){
        const angle=-open*1.47
        if(i===0){
          const lift=Math.sin(open*Math.PI)*.23+open*.12
          g.position.sub(pivot).applyAxisAngle(xAxis,lift).add(pivot)
          g.position.y+=lift*.205
          g.rotation.x=lift
        }
        g.position.sub(hinge).applyAxisAngle(xAxis,angle).add(hinge)
        g.rotation.x+=angle
      }
      if(i===0)g.rotation.x+=spread*.48
    })
    root.updateMatrixWorld(true)
  }
  return {root,groups,arrange,fluid}
}
