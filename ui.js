const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const icons={
 cut:"M3 19V5h7v14H3zm11 0V5h7v14h-7zM3 12l6-6M3 18l7-7",
 lid:'M3 9v9a9 3 0 0 0 18 0V9a9 3 0 0 1-18 0q1-2 5-2M6 4l15 5M10 3l6 2',
 paper:'M3 5h14v14H3zM17 5l4-2v14l-4 2M7 10h6M7 14h4',
 left:'M20 12H4M11 5l-7 7 7 7', right:'M4 12h16M13 5l7 7-7 7',
 expand:'M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6',
 shrink:'M9 3v6H3M15 3v6h6M3 15h6v6M21 15h-6v6',
 down:'M6 10l6 6 6-6',
 info:'M12 11v6M12 7v.3M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
 play:'M6 3l14 9-14 9z',pause:'M8 4v16M16 4v16',
 can:'M4 5a8 3 0 1 0 16 0 8 3 0 1 0-16 0v14a8 3 0 0 0 16 0V5M4 16q8 5 16 0',
 focus:'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 drag:'M8 9V4a1.6 1.6 0 0 1 3.2 0v8-5a1.6 1.6 0 0 1 3.2 0v5-4a1.6 1.6 0 0 1 3.2 0v5-3a1.6 1.6 0 0 1 3.2 0v5q0 7-7 7h-1q-4 0-6-4l-4-6q0-3 3-1l2.2 2V9',
 drop:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M8 15q0 3 3 3',
 cube:'M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5M12 12v10',
 temp:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v9M18 5h3M18 9h2',
 cup:'M2 8h15v6a7 7 0 0 1-7 7H9a7 7 0 0 1-7-7zM17 9h2a3 3 0 0 1 0 6h-2M6 2v3M11 2v3',
 bowl:'M2 10h20Q21 20 12 20T2 10M13 10l7-8M5 10a3 3 0 0 1 6 0M8 21h8',
 stack:'M2 7a10 4 0 1 0 20 0 10 4 0 1 0-20 0M2 7v10a10 4 0 0 0 20 0V7M2 12a10 4 0 0 0 20 0',
 up:'M12 21V3M4 11l8-8 8 8',menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14M19 5L5 19'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
all('[data-i]').forEach(b=>{b.insertAdjacentHTML('afterbegin',icon(b.dataset.i));if(b.ariaLabel)b.title=b.ariaLabel})

const modes=all('.modes button'),canvas=$('canvas'),viewer=$('.viewer')
const hero=$('#can'),markers=$('#markers')
const number=i=>String(i+1).padStart(2,'0')
let cutaway=false,mode=0,index=0,opened=false,flat=false,spin=false,expanded=false,zoomTimer
const markerButtons=[]
function markButtons(i,on){
  markerButtons[i].classList.toggle('highlight',on)
  $('#parts').children[i].classList.toggle('highlight',on)
}
parts.forEach((p,i)=>{
  for (const id of ['parts','markers','picker']){
    const b=document.createElement('button')
    b.onclick=()=>{change(2,i);if(id==='picker')$('#pick').focus({preventScroll:true})}
    if(id==='markers'){
      b.textContent=i+1
      b.ariaLabel=b.title=p.name
      markerButtons.push(b)
    }else{
      b.innerHTML='<small>'+number(i)+'</small>'+p.short
    }
    if(id==='markers'){
      const line=document.createElement('span')
      line.className='leader'
      markers.append(line)
    }
    b.onpointerenter=b.onfocus=()=>markButtons(i,true)
    b.onpointerleave=b.onblur=()=>markButtons(i,false)
    $('#'+id).append(b)
  }
})
// Pin numbers to projected part centres. Separate close pins after rotation.
function paintPins(points,zoom,tilt,empty,pouring){
  if(opened){
    const text=empty?'Наполнить':tilt>1.55||pouring?'Выпрямить':'Наклонить'
    const hint=empty?'Банка пуста':pouring?'Сгущёнка льётся':tilt>.64?'Наклоните сильнее':'Тяните вниз'
    if($('#pour').textContent!==text)$('#pour').innerHTML=icon(text==='Выпрямить'?'reset':'drop')+text
    if($('#gesture').textContent!==hint)$('#gesture').innerHTML=icon('drag')+hint
  }
  $('#loading').hidden=true
  if(!$('#zoom').hidden)$('#zoom').textContent=Math.round(zoom*100)+'%'
  $('#plus').disabled=zoom>=2.299
  $('#minus').disabled=zoom<=.651
  markers.hidden=!points||mode!==1
  if(markers.hidden)return
  const w=canvas.clientWidth,h=canvas.clientHeight,s=w<420?32:38
  let pins=points.map(({x,y},i)=>({
    x:x+[ -1,1,1,-1,-.38,0,.42,1 ][i]*s*1.12,
    y:y+[0,0,-.22,.12,-1.2,-1.2,-1.2,0][i]*s
  }))
  for(let n=0;n<14;n++){
    pins.forEach((p,i)=>{
      for(let j=0;j<i;j++){
        const a=pins[j],dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy)||.01
        if(len<s){
          const d=(s-len)/2
          p.x+=d*dx/len;p.y+=d*dy/len;a.x-=d*dx/len;a.y-=d*dy/len
        }
      }
      p.x=Math.max(s/2,Math.min(w-s/2,p.x))
      p.y=Math.max(s/2,Math.min(h-s/2,p.y))
      if(p.x>w-37&&Math.abs(p.y-h/2)<139)p.x=w-37
      if(p.x<96&&p.y>h-48)p.y=h-48
    })
  }
  pins.forEach(({x,y},i)=>{
    const style=markerButtons[i].style
    style.left=x+'px';style.top=y+'px'
    const dx=points[i].x-x,dy=points[i].y-y
    const line=markerButtons[i].previousElementSibling.style
    line.visibility=points[i].x<0||points[i].y<0||points[i].x>w||points[i].y>h?'hidden':'visible'
    line.left=x+'px';line.top=y+'px'
    line.width=Math.hypot(dx,dy)+'px'
    line.transform='rotate('+Math.atan2(dy,dx)+'rad)'
  })
}
const view=createViewer(canvas,paintPins)
const theatre=document.createElement('dialog')
theatre.id='theatre'
theatre.ariaLabel='Просмотр модели'
document.body.append(theatre)
function setButton(b,key,title){
  b.innerHTML=icon(key);b.title=b.ariaLabel=title
}
function rotate(on){
  spin=on;$('#auto').ariaPressed=String(on)
  setButton($('#auto'),on?'pause':'play',on?'Остановить вращение':'Автовращение')
  view.rotateAuto(on)
}
function closeMenus(){
  $('#views').hidden=$('#picker').hidden=true
  $('#angle').ariaExpanded=$('#pick').ariaExpanded='false'
}
function reveal(){
  if(expanded)return
  const target=matchMedia('(max-width: 850px)').matches?viewer:hero
  const rect=target.getBoundingClientRect()
  if(rect.top< -10||rect.bottom>innerHeight+18)target.scrollIntoView({block:'start'})
}
function updateButtons(){
  $('[data-view="ingredients"]').hidden=flat||opened||mode===1||(mode===2&&index!==4)
  $('#open').ariaPressed=String(opened)
  $('#open').innerHTML=icon(opened?'can':'lid')+(opened?'Закрыть':'Открыть')
  $('#unroll').hidden=mode!==2||index!==4
  $('#unroll').innerHTML=icon(flat?'can':'paper')+(flat?'Свернуть':'Развернуть')
  $('#section').hidden=mode!==2||index!==3
  $('#section').innerHTML=icon(cutaway?'reset':'cut')+(cutaway?'К шву':'Сечение')
  $('#legend').hidden=!cutaway
  const extra=mode===0?$('#open'):mode===2&&index===4?$('#unroll'):mode===2&&index===3?$('#section'):null
  $('#extra').hidden=!extra||!expanded
  if(extra){
    $('#extra').innerHTML=extra.innerHTML
    $('#extra').onclick=()=>extra.click()
    $('#extra').setAttribute('aria-label',extra.textContent)
  }
  $('#pour').hidden=!opened
  viewer.classList.toggle('opened',opened)
  $('#gesture').innerHTML=icon('drag')+(opened?'Наклоните банку':'Тяните в любую сторону')
}
function change(next,i=index){
  closeMenus()
  if(next===mode&&(next!==2||index===i))return
  rotate(false)
  const wasMode=mode
  mode=next;index=(i+parts.length)%parts.length;opened=flat=cutaway=false
  hero.dataset.mode=viewer.dataset.mode=mode
  modes.forEach((b,j)=>b.ariaPressed=String(j===mode))
  $('#intro').hidden=mode!==0;$('#guide').hidden=mode!==1
  $('#details').hidden=$('.selection').hidden=mode!==2
  $('.slider').hidden=mode!==1
  $('#assembly').hidden=mode===0
  $('#hint').hidden=mode!==0
  const p=parts[index]
  $('#partNo').textContent='Деталь '+number(index)+' из 08'
  $('#name').textContent=p.name
  $('#material').textContent=p.material
  $('#description').textContent=p.text
  $('#look').textContent=p.look
  $('#pick').innerHTML=number(index)+' · '+p.name+icon('down')
  all('#picker button').forEach((b,j)=>b.ariaPressed=String(j===index))
  parts.forEach((_,j)=>markButtons(j,false))
  if(mode===1&&+$('#distance').value<62)setSlider(100)
  updateButtons()
  view.switchMode(mode,index,+$('#distance').value/100)
  if(wasMode!==mode)reveal()
}
modes.forEach((b,i)=>b.onclick=()=>change(i))
$('#toggle').onclick=()=>change(1)
$('#assemble').onclick=()=>change(0)
$('#toSplit').onclick=()=>change(1)
$('#prev').onclick=()=>change(2,index-1)
$('#next').onclick=()=>change(2,index+1)
$('#pour').onclick=()=>{rotate(false);view.pour();reveal()}
$('#open').onclick=()=>{rotate(false);view.open(opened=!opened);updateButtons();reveal()}
$('#section').onclick=()=>{
  rotate(false);view.section(cutaway=!cutaway)
  $('#look').textContent=cutaway?'Увеличенное сечение. Найдите пять слоёв металла и проследите за каждым загибом. Масштаб и цвета условные.':parts[3].look
  updateButtons();reveal()
}
$('#unroll').onclick=()=>{rotate(false);view.unroll(flat=!flat);updateButtons();reveal()}
function setSlider(value){
  $('#distance').value=value;$('.slider output').textContent=value+'%'
  view.spread(value/100)
}
$('#distance').oninput=e=>setSlider(+e.target.value)
function scaleBy(factor){
  view.zoom(factor)
  $('#zoom').hidden=false;clearTimeout(zoomTimer)
  zoomTimer=setTimeout(()=>$('#zoom').hidden=true,850)
}
$('#plus').onclick=()=>scaleBy(1.19)
$('#minus').onclick=()=>scaleBy(1/1.19)
$('#auto').onclick=()=>rotate(!spin)
$('#reset').onclick=()=>{rotate(false);view.reset()}
$('#expand').onclick=()=>{
  if(expanded){theatre.close();return}
  expanded=true;updateButtons()
  theatre.append(viewer)
  setButton($('#expand'),'shrink','Выйти из полноэкранного режима')
  theatre.showModal()
  $('#expand').focus({preventScroll:true})
}
theatre.onclose=()=>{
  expanded=false;updateButtons()
  hero.append(viewer)
  setButton($('#expand'),'expand','На весь экран')
  $('#expand').focus({preventScroll:true})
  reveal()
}
for(const [trigger,popup] of [['#angle','#views'],['#pick','#picker']]){
  $(trigger).onclick=()=>{
    const show=$(popup).hidden
    closeMenus()
    $(popup).hidden=!show;$(trigger).ariaExpanded=String(show)
  }
}
all('[data-view]').forEach(b=>b.onclick=()=>{
  rotate(false);view.look(b.dataset.view);closeMenus();$('#angle').focus({preventScroll:true})
})
function turn(x,y,z=0){rotate(false);view.rotate(x,y,z)}
canvas.onkeydown=e=>{
  const actions={ArrowLeft:()=>turn(-.23,0),ArrowRight:()=>turn(.23,0),
    ArrowUp:()=>turn(0,-.23),ArrowDown:()=>turn(0,.23),
    KeyQ:()=>turn(0,0,.2),KeyE:()=>turn(0,0,-.2),
    Home:$('#reset').onclick,Enter:()=>change(2),Space:$('#auto').onclick,
    Equal:$('#plus').onclick,Minus:$('#minus').onclick,NumpadAdd:$('#plus').onclick,NumpadSubtract:$('#minus').onclick}
  if(Object.hasOwn(actions,e.code)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();actions[e.code]()}
}
const pointers=new Map()
let moved=false
function pair(){
  const [a,b]=pointers.values()
  const x=b.clientX-a.clientX,y=b.clientY-a.clientY
  return {length:Math.hypot(x,y),angle:Math.atan2(y,x)}
}
canvas.onpointerdown=e=>{
  if(e.button!==0||pointers.size>1)return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,e);moved=pointers.size>1
  rotate(false);closeMenus()
}
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  const dx=e.clientX-old.clientX,dy=e.clientY-old.clientY
  if(!moved&&Math.hypot(dx,dy)<4)return
  moved=true
  const prev=pointers.size===2?pair():null
  pointers.set(e.pointerId,e)
  const speed=4.4/Math.min(canvas.clientHeight,canvas.clientWidth)
  if(prev){
    const cur=pair()
    if(prev.length>8&&cur.length>8){scaleBy(cur.length/prev.length);view.rotate(0,0,prev.angle-cur.angle)}
    view.pan(dx/2,dy/2)
  }else if(e.altKey)view.pan(dx,dy)
  else if(e.shiftKey)view.rotate(0,0,-dx*speed)
  else view.rotate(dx*speed,dy*speed)
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.onpointerup=e=>{
  if(!pointers.delete(e.pointerId))return
  if(!moved&&mode!==2){
    const i=view.pick(e.clientX,e.clientY)
    if(i>=0)change(2,i)
  }
}
canvas.addEventListener('wheel',e=>{
  if(expanded||e.ctrlKey){
    e.preventDefault();scaleBy(Math.exp(-e.deltaY*.0018))
  }
},{passive:false})
$('#about').onclick=()=>$('dialog').showModal()
function closeNav(){
  $('#menu').ariaExpanded='false'
  $('#nav').classList.remove('open')
}
$('#menu').onclick=()=>$('#menu').ariaExpanded=String($('#nav').classList.toggle('open'))
$('#nav').onclick=closeNav
$('footer .primary').onclick=()=>{change(0);rotate(false);view.reset()}
document.addEventListener('click',e=>{
  if(!e.target.closest('.angles,.selection'))closeMenus()
  if(!e.target.closest('#menu,nav'))closeNav()
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#views').hidden||!$('#picker').hidden)e.preventDefault()
    closeMenus();closeNav()
  }
})
const items=all('.list input')
function count(){
  const n=items.filter(el=>el.checked).length
  $('progress').value=n
  $('#progress').textContent=n===items.length?'Все пункты проверены':'Проверено '+n+' из '+items.length
  $('#clear').disabled=n===0
}
$('.list').onchange=count;count()
$('#clear').onclick=()=>{items.forEach(el=>el.checked=false);count()}
let portions=1
function recipes(n){
  portions=n;$('#qty').textContent=n
  $('#less').disabled=n===1;$('#more').disabled=n===8
  const amounts=[n*100+' мл кофе · лёд',n*150+' г йогурта · '+n*50+' г ягод',
    n*2+' '+(n<3?'блинчика':'блинчиков')+' · '+n*60+' г банана']
  all('.recipes p').forEach((p,i)=>p.textContent=amounts[i]+' · '+n+' ч. л. сгущёнки')
}
$('#more').onclick=()=>recipes(portions+1)
$('#less').onclick=()=>recipes(portions-1)
recipes(1)



