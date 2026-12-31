// All dimensions are in can radii. Gravity stays in scene space as the can turns.
function createPour(T,scene,root,contents,body,top,milk,lowPower){
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const down=vec(0,-1,0),tau=Math.PI*2
  let floor=-2.1
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(n,hi))
  const smooth=(x,a,b)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
  const mix=(a,b,t)=>a+(b-a)*t
  const effect=new T.Group()
  scene.add(effect)
  const rim=lowPower?14:28, rows=lowPower?42:78
  const stream=grid(rows,rim,effect)
  const liquid=grid(lowPower?16:36,lowPower?44:104,contents)
  const profile=body.geometry.attributes.position
  const original=profile.array.slice()
  // Weld the circular seam so specular highlights run through it.
  function grid(n,m,parent){
    const geometry=new T.BufferGeometry(),indices=[]
    const pos=new T.BufferAttribute(new Float32Array((n+1)*m*3),3)
    pos.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position',pos)
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m
      indices.push(a,b,a+m,a+m,b,b+m)
    }
    geometry.setIndex(indices)
    const obj=new T.Mesh(geometry,milk)
    obj.visible=false;obj.frustumCulled=false;parent.add(obj)
    const cos=[],sin=[]
    for(let j=0;j<m;j++){cos.push(Math.cos(tau*j/m));sin.push(Math.sin(tau*j/m))}
    return {obj,pos,n,m,cos,sin,finish(){
      obj.visible=true;pos.needsUpdate=true
      geometry.computeVertexNormals()
      if(parent===contents)geometry.computeBoundingSphere()
    }}
  }
  const shade=document.createElement('canvas')
  shade.width=shade.height=128
  const ctx=shade.getContext('2d')
  const grad=ctx.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'#682904bc');grad.addColorStop(.64,'#81380766');grad.addColorStop(1,'#77351000')
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,opacity:.72
  }))
  effect.add(shadow)
  shadow.visible=false

  let time=0,flow=0,loss=0,headTime=0,tailTime=0
  let resting=true,empty=false,sloshX=0,sloshZ=0
  const lastSource=vec(),side=vec(1,0,0)
  const pools=Array.from({length:5},(_,i)=>{
    const contact=i?shadow.clone():shadow
    effect.add(contact)
    return {shape:grid(lowPower?16:30,lowPower?36:78,effect),contact,center:vec(),volume:0,dx:0,impact:0}
  })
  let landing=null
  const dark=new T.Color(.53,.36,.19),light=new T.Color(1,1,1),tint=new T.Color()
  if(!lowPower){
    liquid.obj.material=milk.clone()
    liquid.obj.material.vertexColors=true
    liquid.obj.material.roughness=.36
    liquid.obj.material.onBeforeCompile=shader=>{
      milk.onBeforeCompile(shader)
      shader.fragmentShader=shader.fragmentShader
        .replace('.59*glint+.32*strip+.20*bounce','.135*glint+.075*strip+.085*bounce')
        .replace('vec3 N=normalize(normal);','outgoingLight -= .64 * reflectedLight.directSpecular; vec3 N=normalize(normal);')
    }
    liquid.obj.material.customProgramCacheKey=()=>'liquidAO'
    liquid.obj.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(liquid.pos.count*3),3))
  }
  const trail=[]
  const path=Array.from({length:rows+1},()=>vec())
  const wide=new Float32Array(rows+1),deep=new Float32Array(rows+1)
  function reset(){
    if(resting)return
    flow=loss=headTime=tailTime=time=sloshX=sloshZ=0
    landing=null
    pools.forEach(p=>{p.volume=p.impact=p.dx=0;p.contact.visible=p.shape.obj.visible=false})
    trail.length=0
    empty=false;resting=true
    liquid.obj.visible=stream.obj.visible=false
    top.visible=body.visible=true
    profile.array.set(original);profile.needsUpdate=true
    body.geometry.computeVertexNormals();body.geometry.computeBoundingSphere()
  }

  // Free surface: a delayed slope, a raised meniscus and a shallow drawdown toward the lip.
  function height(x,z,r){
    const slope=sloshX*x+sloshZ*z
    const level=1.008-loss+slope
    const direction=Math.max(0,slope/Math.max(.001,Math.hypot(sloshX,sloshZ)))
    const swell=.216*Math.sqrt(flow)*smooth(direction,.61,.985)*Math.exp(-14*(r*r-direction*direction))
    const cap=(level+1.12-Math.hypot(level-1.12,.072+.16*flow))*.5
    const ripple=.004*flow*Math.sin(10*r-time*3.1+4*slope)
    const spiral=.036*Math.pow(1-r,2)+.015*Math.sin(r*Math.PI)*Math.cos(14*r+Math.atan2(z,x))
    return Math.max(-1.07,cap+swell+.034*Math.pow(r,18)+(spiral+ripple)*(1-flow*.7))
  }
  function surface(){
    top.visible=false
    body.visible=liquid.obj.visible=!empty
    if(empty)return
    const {n,m,pos,sin,cos}=liquid
    for(let i=0;i<=n;i++){
      const r=Math.sin(i/n*1.52)
      for(let j=0;j<m;j++){
        const x=.971*r*cos[j],z=.971*r*sin[j]
        const y=height(x,z,r)
        pos.setXYZ(i*m+j,x,y,z)
        if(!lowPower){
          const ao=clamp(.05+.56*r**7+.59*Math.max(0,1.065-y)+.26*smooth(-z,.4,1))
          tint.copy(light).lerp(dark,ao)
          liquid.obj.geometry.attributes.color.setXYZ(i*m+j,tint.r,tint.g,tint.b)
        }
      }
    }
    if(!lowPower)liquid.obj.geometry.attributes.color.needsUpdate=true
    liquid.finish()
    for(let i=0;i<profile.count;i++){
      const x=original[i*3],y=original[i*3+1],z=original[i*3+2]
      if(y<0)continue
      const scale=.973/Math.hypot(x,z)
      profile.setXYZ(i,x*scale,height(x*scale,z*scale,1)-.5*(1.044-y),z*scale)
    }
    profile.needsUpdate=true;body.geometry.computeVertexNormals()
    body.geometry.computeBoundingSphere()
  }

  // Build sections perpendicular to the centreline. The ribbon is widest over the rolled lip.
  function sweep(){
    // Diffuse abrupt changes of tangent and radius along the strand.
    const tmp=vec()
    for(let k=0;k<8;k++){
      for(let i=1;i<rows;i++){
        tmp.addVectors(path[i-1],path[i+1]).multiplyScalar(.5)
        path[i].lerp(tmp,.44)
        wide[i]=.6*wide[i]+.2*(wide[i-1]+wide[i+1])
        deep[i]=.6*deep[i]+.2*(deep[i-1]+deep[i+1])
      }
    }
    const t=vec(),a=vec(),b=vec()
    a.copy(side)
    for(let i=0;i<=rows;i++){
      t.subVectors(path[Math.min(rows,i+1)],path[Math.max(0,i-1)]).normalize()
      if(t.lengthSq()<.5)t.copy(down)
      a.addScaledVector(t,-a.dot(t)).normalize()
      if(a.lengthSq()<.5)a.set(1,0,0)
      b.crossVectors(t,a).normalize()
      const c=path[i]
      for(let j=0;j<rim;j++){
        const u=stream.cos[j]*wide[i],v=stream.sin[j]*deep[i]
        stream.pos.setXYZ(i*rim+j,c.x+a.x*u+b.x*v,c.y+a.y*u+b.y*v,c.z+a.z*u+b.z*v)
      }
    }
    stream.finish()
  }

  // Store released material in world space so the lower strand trails behind a moving can.
  function strand(dt,normal,radial,axis,still){
    const feeding=flow>.018 && normal.y<.815 && !empty
    const bend=Math.round(rows*.28)
    const submerge=1-smooth(-normal.y,.34,.995)
    const startRadius=.63*submerge
    const origin=vec().copy(root.position)
    const source=(r,y)=>origin.clone().addScaledVector(normal,y).addScaledVector(radial,r*submerge)
    const y0=height(axis.x*startRadius,axis.z*startRadius,startRadius)
    const start=source(.63,y0-.195)
    const mid=source(.91,mix(y0,1.102,.97))
    const end=source(1.18,1.27)
    const drift=normal.clone().multiplyScalar(.38).addScaledVector(radial,.17*submerge)
    drift.y=0
    if(feeding){
      if(!trail.length)headTime=time
      side.crossVectors(normal,radial).normalize()
      lastSource.copy(end)
      tailTime=time
      const sample={t:time,p:end.clone(),v:drift.clone(),rate:flow}
      if(still){
        trail.length=0;headTime=time-2
        for(let i=0;i<4;i++)trail.push({...sample,t:time-2+i*.5})
      }
      trail.push(sample)
      if(trail.length>2 && trail.at(-1).t-trail.at(-3).t<.012)trail.splice(-2,1)
      while(trail.length>2&&time-trail[1].t>2.65)trail.shift()
      const control=end.clone().addScaledVector(down,-.195)
      for(let i=0;i<=bend;i++){
        const u=i/bend,v=1-u
        const base=path[i]
        base.copy(start).multiplyScalar(v*v*v).addScaledVector(mid,3*u*v*v)
          .addScaledVector(control,3*u*u*v).addScaledVector(end,u*u*u)
        const w=Math.sqrt(flow)
        wide[i]=w*(.146+.84*v*v+.10*v)*smooth(u,0,.3)
        deep[i]=w*(.137-.049*v)*smooth(u,0,.24)
      }
    }
    if(!trail.length){stream.obj.visible=false;return false}
    const youngest=(time-tailTime)*1.84
    const ageAtFloor=p=>Math.sqrt(Math.max(0,(p.y-floor+.09)/1.44)+.0278)-.16667
    const lifetime=ageAtFloor(lastSource)
    const oldest=Math.min(time-headTime,lifetime)
    if(youngest>=oldest && !feeding){
      trail.length=0;stream.obj.visible=false;return false
    }
    const contact=oldest>=lifetime-.001
    const from=feeding?bend:0
    let j=trail.length-1
    for(let i=from;i<=rows;i++){
      const u=(i-from)/(rows-from),age=mix(youngest,oldest,u)
      const then=time-mix(time-tailTime,oldest,u)
      while(j>0&&trail[j-1].t>=then)j--
      const next=trail[j],old=trail[Math.max(0,j-1)]
      const f=clamp((then-old.t)/Math.max(.0001,next.t-old.t))
      const weight=mix(old.rate,next.rate,f)
      const center=path[i]
      center.lerpVectors(old.p,next.p,f).lerp(lastSource,.69)
      const offset=age*(1-.48*age)
      center.addScaledVector(old.v,offset*(1-f)).addScaledVector(next.v,offset*f)
      center.y=mix(lastSource.y,center.y,.14)-.48*age-1.44*age*age
      if(contact)center.y=mix(center.y,floor-.083,smooth(u,.94,1))
      const pulse=1+.062*Math.sin(8*then)+.025*Math.sin(14*then)
      let radius=Math.sqrt(.78*weight+.22*flow)*.143*pulse/Math.pow(1+5.25*age,.34)
      if(!contact){
        const dist=oldest-age
        const head=clamp(dist/.054)
        const bulb=(.045+.082*Math.sqrt(flow))*smooth(time-headTime,0,.19)
        radius=mix(bulb,radius,smooth(dist,.04,.16))*Math.sqrt(1-(1-head)**2)
      }else{
        const coil=smooth(u,.82,1)
        radius*=1+coil*.55
        center.x+=coil*.076*Math.sin(5.1*time-8*u)
        center.z+=coil*.048*Math.cos(5.1*time-8*u)
      }
      if(!feeding)radius*=Math.sqrt(smooth(age-youngest,0,.054)*smooth(oldest-youngest,0,.12))
      wide[i]=radius;deep[i]=radius*(1-.1*(1-u))
    }
    if(oldest>.001)sweep()
    if(!contact)landing=null
    if(contact){
      const tip=path[rows]
      // Keep old deposits fixed; start a new one if the falling strand moves away.
      if(!landing||Math.abs(landing.center.x-tip.x)>radius(landing)*.96+.12){
        const used=pools.filter(p=>p.volume)
        const nearest=used.sort((a,b)=>Math.abs(a.center.x-tip.x)-Math.abs(b.center.x-tip.x))[0]
        if(nearest&&Math.abs(nearest.center.x-tip.x)<radius(nearest)+.13)landing=nearest
        else landing=pools.find(p=>!p.volume)||nearest
        if(!landing.volume)landing.center.copy(tip)
      }
      landing.volume=still?.115:Math.min(.94,landing.volume+dt*(.014+.072*flow))
      landing.impact=still?1:Math.min(1,landing.impact+dt*5)
      landing.dx=clamp(tip.x-landing.center.x,-radius(landing)*.88,radius(landing)*.88)
      if(Math.abs(landing.dx)>radius(landing)*.58)
        landing.center.x+=dt*landing.dx*(landing.volume<.08?2.4:.39)

    }
    return contact
  }
  function radius(p){return .064+.82*Math.cbrt(p.volume)}
  function puddle(p){
    if(!p.volume)return
    const {shape,center,contact,volume,impact,dx}=p
    const {n,m,pos,sin,cos}=shape
    const size=radius(p)
    const height=.14*Math.min(1,Math.sqrt(volume*10))
    for(let i=0;i<=n;i++){
      const r=Math.sin(i/n*Math.PI*.5)
      for(let j=0;j<m;j++){
        const a=tau*j/m
        const local=size*(1+.032*Math.sin(a*3+1.4)+.022*Math.sin(a*5))
        const x=cos[j]*r*local,z=sin[j]*r*local*.83
        const d=Math.hypot(x-dx,z)
        const crest=Math.exp(-d*d*17)*impact
        const folds=.026*Math.sin(d*35-5.8*time+.66*Math.cos(a))*crest*smooth(d,0,.075)
        const h=(height+crest*.137+folds)*Math.pow(1-r*r,.36)
        pos.setXYZ(i*m+j,center.x+x,floor-.13+h-.26*z,center.z+z)
      }
    }
    shape.finish()
    contact.visible=!lowPower
    contact.position.set(center.x+.025,floor-.136,center.z-size-.01)
    contact.scale.set(2.84*size,.76*size,1)
  }

  function tick(dt,active,still,lift){
    floor=-2.06-.202*lift
    if(!active){reset();return false}
    resting=false
    const normal=vec(0,1,0).applyQuaternion(root.quaternion)
    const angle=Math.acos(clamp(normal.y,-1,1))
    const local=down.clone().applyQuaternion(root.quaternion.clone().invert())
    const axis=vec(local.x,0,local.z)
    if(axis.lengthSq()<.00001)axis.set(0,0,1)
    axis.normalize()
    // When tipping onto the lid, divert the strand to an unobstructed section of the rim.
    if(axis.z<-.90 && angle<2.86){
      const offset=smooth(-axis.z,.90,1)*smooth(2.86-angle,0,.3)
      axis.x+=.43*offset
      axis.normalize()
    }
    const radial=axis.clone().applyQuaternion(root.quaternion)
    let target=empty?0:smooth(angle,.615+loss*.51,1.65+loss*.44)
    if(target<.024)target=0
    const prev=flow
    const rate=still?1:1-Math.exp(-dt/(flow<target?.37:.105))
    flow+=rate*(target-flow)
    if(!target&&flow<.001)flow=0
    const tilt=Math.min(.87,.175*Math.tan(Math.min(angle,1.39)))*smooth(Math.PI-angle,0,.35)+loss*1.14*smooth(angle,.62,1.75)*smooth(Math.PI-angle,0,.33)
    const lag=still?1:1-Math.exp(-dt/.29)
    const delta=Math.abs(sloshX-tilt*axis.x)+Math.abs(sloshZ-tilt*axis.z)
    sloshX=mix(sloshX,tilt*axis.x,lag);sloshZ=mix(sloshZ,tilt*axis.z,lag)
    if(!still){
      time+=dt
      loss+=dt*.039*flow
      if(loss>=2.12)empty=true
    }
    surface()
    const contact=strand(dt,normal,radial,axis,still)
    if(still&&!flow){trail.length=0;stream.obj.visible=false}
    let ripples=false
    for(const pool of pools){
      if(!contact||pool!==landing)pool.impact*=still?0:Math.exp(-dt*6)
      if(pool.impact>.002)ripples=true
      puddle(pool)
    }
    return !still && (flow>0||Math.abs(prev-target)>.001||trail.length>0||ripples||delta>.0004)
  }
  return {tick,reset,effect,get empty(){return empty},get pouring(){return flow>.018&&!empty}}
}


