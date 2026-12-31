// Программная растеризация тех же треугольников для браузеров без WebGL 2.
// Ортографическая камера позволяет интерполировать глубину и UV линейно.
function createSoftwareRenderer(canvas,T) {
  const ctx=canvas.getContext('2d')
  const textures=new Map(),vertices=new WeakMap()
  let width,height,depth,image
  function setSize(w,h){
    width=canvas.width=w;height=canvas.height=h
    depth=new Float32Array(w*h)
    image=ctx.createImageData(w,h)
  }
  function bitmap(map){
    if(!map)return null
    if(!textures.has(map)){
      const c=map.image
      textures.set(map,c.getContext('2d').getImageData(0,0,c.width,c.height))
    }
    return textures.get(map)
  }
  function drawMesh(obj,scale,originX,originY){
    const geo=obj.geometry,mat=obj.material,attr=geo.attributes
    const map=bitmap(mat.map),matrix=obj.matrixWorld.elements
    const p=attr.position.array,n=attr.normal.array,uv=attr.uv?.array
    const ids=geo.index?.array, rgb=mat.color.clone().convertLinearToSRGB()
    if(!vertices.has(geo))vertices.set(geo,new Float32Array(attr.position.count*4))
    const v=vertices.get(geo)
    const metal=mat.metalness>.48
    for(let i=0,k=0;i<p.length;i+=3,k+=4){
      const x=p[i],y=p[i+1],z=p[i+2]
      v[k]=originX+scale*(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])
      v[k+1]=originY-scale*(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])
      v[k+2]=matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]
      const a=n[i],b=n[i+1],c=n[i+2]
      let nx=matrix[0]*a+matrix[4]*b+matrix[8]*c
      let ny=matrix[1]*a+matrix[5]*b+matrix[9]*c
      let nz=matrix[2]*a+matrix[6]*b+matrix[10]*c
      if(nz<0){nx=-nx;ny=-ny;nz=-nz}
      const light=nz*.67+ny*.55-nx*.49
      const gloss=Math.pow(Math.max(0,nz*.93+ny*.28-nx*.24),65)
      v[k+3]=metal?.83+.15*light+.21*Math.cos(12*nx+ny*4)+.13*Math.sin(23*nx-4*ny)+.22*gloss:
        .67+.37*light+.07*Math.pow(nx,6)+.19*gloss
    }
    const pixels=image.data
    const len=ids?ids.length:attr.position.count
    for(let k=0;k<len;k+=3){
      const a=4*(ids?ids[k]:k),b=4*(ids?ids[k+1]:k+1),c=4*(ids?ids[k+2]:k+2)
      const x=v[a],y=v[a+1],dx=v[b]-x,dy=v[b+1]-y,ex=v[c]-x,ey=v[c+1]-y
      const det=dx*ey-dy*ex
      if(Math.abs(det)<.001||(mat.side===T.FrontSide&&det>0)||(mat.side===T.BackSide&&det<0))continue
      const minX=Math.max(0,Math.ceil(x+Math.min(0,dx,ex))),maxX=Math.min(width-1,Math.floor(x+Math.max(0,dx,ex)))
      const minY=Math.max(0,Math.ceil(y+Math.min(0,dy,ey))),maxY=Math.min(height-1,Math.floor(y+Math.max(0,dy,ey)))
      const du=ey/det,dv=-dy/det
      for(let py=minY;py<=maxY;py++){
        let u=(minX-x)*du-(py-y)*ex/det,vv=(minX-x)*dv+(py-y)*dx/det
        for(let px=minX;px<=maxX;px++,u+=du,vv+=dv){
          const t=1-u-vv
          if(u<-.00001||vv<-.00001||t<-.00001)continue
          const j=py*width+px
          const z=v[a+2]*t+v[b+2]*u+v[c+2]*vv
          if(z<=depth[j])continue
          let r=rgb.r*255,g=rgb.g*255,blue=rgb.b*255
          if(map){
            const tx=Math.round((uv[a/2]*t+uv[b/2]*u+uv[c/2]*vv)*(map.width-1))
            const ty=Math.round((1-uv[a/2+1]*t-uv[b/2+1]*u-uv[c/2+1]*vv)*(map.height-1))
            const off=4*(ty*map.width+tx)
            if(map.data[off+3]<100)continue
            r=map.data[off];g=map.data[off+1];blue=map.data[off+2]
          }
          depth[j]=z
          const light=v[a+3]*t+v[b+3]*u+v[c+3]*vv
          pixels[j*4]=r*light;pixels[j*4+1]=g*light;pixels[j*4+2]=blue*light;pixels[j*4+3]=255
        }
      }
    }
  }
  function render(scene,camera){
    depth.fill(-Infinity);image.data.fill(0)
    const scale=height/(camera.top-camera.bottom)
    scene.traverseVisible(obj=>{if(obj.isMesh)drawMesh(obj,scale,-camera.left*scale,camera.top*scale)})
    ctx.putImageData(image,0,0)
  }
  return {render,setSize,dispose(){textures.clear()}}
}

