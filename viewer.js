function createViewer(canvas, notify) {
  const T=THREE
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.05,60)
  camera.position.z=20
  camera.updateMatrixWorld()
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  const renderer=gl ? new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}) : createSoftwareRenderer(canvas,T)
  const {root,groups,arrange,fluid}=buildModel(T,scene,!gl)
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const q=(x,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'ZXY'))
  const pourPose=q(.535,.41,-1.85),upright=q(.46,-.32,-.085)
  const home=q(.325,-.026,-.197),split=q(.302,-.055,0)
  const inspect=[q(1.05,0,-.55),q(.52,0,-.23),q(1.04,0,-.18),q(.69,0,-.16),
    q(.21,0,-.12),q(.44,0,-.18),q(.87,0,-.16),q(-1.16,0,.12)]
  const presets={front:q(0),top:q(Math.PI/2),bottom:q(-Math.PI/2),back:q(0,Math.PI),ingredients:q(.035,2.18)}
  const heights=[1.54,.34,2.52,2.75,3.52,3.5,3.5,2.78]
  const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const raycaster=new T.Raycaster()
  let cutaway=false,panX=0,panY=0
  let mode=0,index=0,spin=false,open=0,spread=0,flat=0,zoom=1
  const goal={open:0,spread:0,flat:0,zoom:1,orientation:null}
  let poseTime=0,lift=0,tilt=0,refilling=false
  let frame=0,last=0,visible=true,w=0,h=0
  root.quaternion.copy(home)
  function request(){
    if(!frame&&visible)frame=requestAnimationFrame(render)
  }
  function orient(to){
    poseTime=0;goal.orientation=to.clone()
    request()
  }
  function reset(){
    goal.zoom=1;panX=panY=0
    if(mode===1)orient(split)
    else if(mode===2){
      if(cutaway)orient(q(.24,-.35))
      else orient(goal.flat?q(0):inspect[index])
    }else orient(goal.open?upright:home)
  }
  function switchMode(next,i,amount){
    mode=next;index=i;cutaway=false
    goal.spread=mode===1?amount:0
    goal.open=goal.flat=0
    if(mode===2){spread=open=flat=0;root.quaternion.copy(inspect[i]);zoom=1}
    reset()
  }
  function rotate(dx,dy,roll=0) {
    goal.orientation=null;poseTime=0
    root.quaternion.premultiply(q(dy,dx,roll)).normalize()
    request()
  }
  function project(v){
    v.project(camera)
    return {x:(1+v.x)*w/2,y:(1-v.y)*h/2}
  }
  // Compute an orthographic frame that keeps the whole assembly visible from any angle.
  function frameObject(){
    let height=3.46, width=3.46
    const aspect=w/h
    if(mode===2){
      height=width=heights[index]
      if(index===4&&flat>0) {
        width+=flat*3.47
        height+=flat*.12
        if(flat>.96)height+=3.4*Math.abs(root.matrixWorld.elements[1])
      }
    } else {
      const axes=root.matrixWorld.elements
      const extent=(a,b,c)=>{
        const radial=Math.hypot(a,c)
        const outside=Math.abs(b)*1.205+1.04*radial
        const base=Math.max(1.73,outside+.075)
        const dismantled=Math.max(Math.abs(a)*2.39+Math.abs(b)*1.87+radial*1.04,
          Math.abs(b)*2.76+radial*1.05,Math.abs(a)*.69+Math.abs(b)*2.77+radial*.62)+.19
        const full=4.92+.48*lift
        return 2*base*(1-spread-open)+2*dismantled*spread+full*open
      }
      width=extent(axes[0],axes[4],axes[8])
      height=extent(axes[1],axes[5],axes[9])
    }
    const half=Math.max(height,width/aspect)*.5/zoom
    const limit=Math.min(.46,Math.max(0,(zoom-1)/2))
    panX=T.MathUtils.clamp(panX,-limit,limit)
    panY=T.MathUtils.clamp(panY,-limit,limit)
    camera.left=(-1-2*panX)*half*aspect;camera.right=(1-2*panX)*half*aspect
    camera.top=(1+2*panY)*half;camera.bottom=(-1+2*panY)*half
    camera.updateProjectionMatrix()
  }
  function render(t){
    frame=0
    if(!w||!h)return
    const dt=Math.max(1,Math.min(50,t-last));last=t
    let moving=false
    const approach=(x,y,speed)=>{
      if(motion.matches||Math.abs(x-y)<.001)return y
      moving=true;return x+(y-x)*(1-Math.exp(-dt/speed))
    }
    zoom=approach(zoom,goal.zoom,60)
    spread=approach(spread,goal.spread,105)
    open=approach(open,goal.open,125)
    flat=approach(flat,goal.flat,124)
    if(goal.orientation){
      if(motion.matches||root.quaternion.angleTo(goal.orientation)<.002){
        root.quaternion.copy(goal.orientation);goal.orientation=null
      } else {
        root.quaternion.slerp(goal.orientation,1-Math.exp(-dt/(poseTime>0?325:96)))
        moving=true
      }
    }
    poseTime=Math.max(0,poseTime-dt)
    if(spin&&!goal.orientation)root.rotateY(dt*.00069)
    root.position.copy(vector(0,-.61*open,.27*open).applyQuaternion(root.quaternion))
    tilt=Math.acos(T.MathUtils.clamp(vector(0,1,0).applyQuaternion(root.quaternion).y,-1,1))
    lift=open*T.MathUtils.smoothstep(tilt,.58,1.53)
    root.position.y+=lift*(.77-.22*T.MathUtils.smoothstep(tilt,2.38,2.99))
    arrange(spread,open,flat,mode===2?index:-1,cutaway)
    if(!goal.orientation||tilt<.62)refilling=false
    const flowing=fluid.tick(dt/1000,!refilling&&mode===0&&goal.open===1&&open>.944,motion.matches,lift)
    frameObject()
    if(!gl)scene.updateMatrixWorld()
    renderer.render(scene,camera)
    const points=mode===1&&spread>.62 ? groups.map((group,i)=>{
      const local=[[0,0,.22],[0,0,0],[.85,0,0],[-.99,0,0],[-.58,.63,.79],[0,.76,1],[.52,.62,.81],[.96,0,0]]
      const center=group.localToWorld(vector(...local[i]))
      return project(center)
    }):null
    notify(points,zoom,tilt,fluid.empty,fluid.pouring)
    if(spin||moving||flowing)request()
  }
  function pick(x,y){
    const rect=canvas.getBoundingClientRect()
    raycaster.setFromCamera(new T.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera)
    const targets=[]
    root.traverseVisible(obj=>{if(obj.isMesh)targets.push(obj)})
    const hits=raycaster.intersectObjects(targets,false)
    if(!hits.length)return -1
    let obj=hits[0].object
    while(obj.parent!==root)obj=obj.parent
    return obj.userData.part
  }
  const resize=new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight
    const ratio=gl?Math.min(2.35,Math.max(1.55,devicePixelRatio),1920/Math.max(w,h)):Math.min(1.55,780/Math.max(w,h))
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
    request()
  })
  resize.observe(canvas)
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()})
  observer.observe(canvas)
  canvas.addEventListener('webglcontextrestored',request)
  addEventListener('pagehide',e=>{
    if(e.persisted)return
    resize.disconnect();observer.disconnect();cancelAnimationFrame(frame)
    scene.environment?.dispose()
    scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.bumpMap?.dispose();o.material.map?.dispose();o.material.dispose()}})
    renderer.dispose()
  })
  return {
    reset,rotate,pick,switchMode,
    rotateAuto(on){spin=on;request()},
    zoom(factor){goal.zoom=T.MathUtils.clamp(goal.zoom*factor,.65,2.3);request()},
    look(key){
      const edge=goal.flat&&(key==='top'||key==='bottom')
      orient(edge?q(key==='top'?1.26:-1.26):presets[key])
      goal.zoom=key==='ingredients'?1.25:1
      panX=panY=0
    },
    section(value){cutaway=value;reset()},
    pan(dx,dy){panX+=dx/w;panY+=dy/h;request()},
    spread(f){goal.spread=f;request()},
    open(value){goal.open=Number(value);reset()},
    pour(){
      const refill=fluid.empty
      if(refill){fluid.reset();refilling=true}
      goal.zoom=1;panX=panY=0
      orient(tilt>1.55||fluid.pouring||refill?upright:pourPose)
      poseTime=1300
    },
    unroll(value){goal.flat=Number(value);reset()},
  }
}



