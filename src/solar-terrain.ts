import {canvasContext} from './dom.js';

export interface Terrain {size: number; step: number; elevation: number[]}
export interface Building {height: number; width: number; east: number; north: number}
interface SunPosition {altitude: number; azimuth: number}
type Shadow = 'night' | 'terrain' | 'building' | 'sun';
export type Point = [number, number];
export interface LightBands {
  golden: Point[];
  blue: Point[];
  sunrise: number | null;
  sunset: number | null;
}
const rad=Math.PI/180;
const minute=60000;
const limit=(value: number, min: number, max: number)=>Math.min(max,Math.max(min,value));

export function sunPosition(epoch: number, latitude: number, longitude: number) {
  const date=new Date(epoch), year=date.getUTCFullYear();
  const day=(Date.UTC(year,date.getUTCMonth(),date.getUTCDate())-Date.UTC(year,0,1))/86400000;
  const clock=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
  const days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
  const g=2*Math.PI/days*(day+(clock-12)/24);
  const offset=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const hour=(((clock*60+offset+4*longitude+1440)%1440)/4-180)*rad;
  const lat=latitude*rad;
  const up=limit(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour),-1,1);
  const angle=(Math.atan2(Math.sin(hour),Math.cos(hour)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))/rad+540)%360;
  return {altitude:Math.asin(up)/rad,azimuth:angle};
}

export function dayKey(epoch: number, zone: string) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(epoch);
  const date=Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return [date.year,date.month,date.day].join('-');
}
export function localMidnight(date: string, zone: string) {
  let time=Date.parse(date+'T00:00:00Z');
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const desired=time;
  for(let i=0;i<3;i++){
    const p=Object.fromEntries(formatter.formatToParts(time).map(({type,value})=>[type,Number(value)]));
    const diff=desired-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
    if(diff===0)break;
    time+=diff;
  }
  return time;
}
export function nextDate(date: string) {
  return new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
}
export function lightWindows(start: number, end: number, latitude: number, longitude: number) {
  const bands: LightBands={golden:[],blue:[],sunrise:null,sunset:null};
  const thresholds={golden:[-4,6],blue:[-6,-4]};
  let previous: number | null=null;
  for(let time=start;time<=end;time+=minute){
    const {altitude}=sunPosition(time,latitude,longitude);
    if(previous!==null){
      if(previous<-.833&&altitude>=-.833)bands.sunrise=time;
      if(previous>=-.833&&altitude<-.833)bands.sunset=time;
    }
    for(const name of ['golden','blue'] as const){
      const [low,high]=thresholds[name];
      const last=bands[name].at(-1);
      if(altitude>=low&&altitude<high){
        if(last && time-last[1]===minute)last[1]=time;
        else bands[name].push([time,time]);
      }
    }
    previous=altitude;
  }
  return bands;
}
export function heightAt(grid: Terrain, east: number, north: number) {
  const {size,step,elevation}=grid;
  const x=east/step+(size-1)/2, y=north/step+(size-1)/2;
  if(x<0||y<0||x>size-1||y>size-1)return null;
  const col=Math.min(size-2,Math.floor(x)),row=Math.min(size-2,Math.floor(y));
  const tx=x-col,ty=y-row,i=row*size+col;
  const south=elevation[i]*(1-tx)+elevation[i+1]*tx;
  const northHeight=elevation[i+size]*(1-tx)+elevation[i+size+1]*tx;
  return south*(1-ty)+northHeight*ty;
}
export function shadowAt(grid: Terrain, east: number, north: number, base: number, sun: SunPosition, building?: Building): Shadow {
  if(sun.altitude<=0)return 'night';
  const towardsEast=Math.sin(sun.azimuth*rad),towardsNorth=Math.cos(sun.azimuth*rad);
  const slope=Math.tan(sun.altitude*rad);
  const step=grid.step/4;
  for(let travel=step;travel<=grid.step*grid.size*1.5;travel+=step){
    const height=heightAt(grid,east+travel*towardsEast,north+travel*towardsNorth);
    if(height===null)break;
    if(height>base+travel*slope)return 'terrain';
  }
  if(building && building.height>0){
    // Ray/box intersection in the horizontal plane, then compare heights at the near wall.
    let enter=0,exit=Infinity;
    for(const [origin,direction,center] of [[east,towardsEast,building.east],[north,towardsNorth,building.north]]){
      const left=center-building.width/2,right=center+building.width/2;
      if(Math.abs(direction)<1e-8){
        if(origin<left||origin>right){enter=Infinity;break;}
      }else{
        const first=(left-origin)/direction,second=(right-origin)/direction;
        enter=Math.max(enter,Math.min(first,second));
        exit=Math.min(exit,Math.max(first,second));
      }
    }
    const ground=heightAt(grid,building.east,building.north);
    if(ground!==null&&Number.isFinite(enter)&&enter<=exit&&base+enter*slope<ground+building.height)return 'building';
  }
  return 'sun';
}

export function sampleTerrain(){
  const size=9,step=180;
  const elevation=Array.from({length:size*size},(_,i)=>{
    const east=i%size-4,north=Math.floor(i/size)-4;
    return 560+110*Math.exp(-((east-2.5)**2+(north+.5)**2)/4.5)+35*Math.exp(-((east+3)**2+(north-3)**2)/3);
  });
  return {size,step,elevation};
}

export function drawTerrain(canvas: HTMLCanvasElement, grid: Terrain, sun: SunPosition, building?: Building, bearing=40) {
  const context=canvasContext(canvas);
  const width=canvas.width,height=canvas.height;
  const {size,step,elevation}=grid,half=(size-1)/2;
  const low=Math.min(...elevation),high=Math.max(...elevation);
  const scale=width/(size*step*1.65);
  const vertical=Math.min(scale*1.3,height*.37/Math.max(80,high-low+(building?.height||0)));
  const rotation=bearing*rad,cos=Math.cos(rotation),sin=Math.sin(rotation);
  const across=(e: number, n: number)=>e*cos-n*sin;
  const depth=(e: number, n: number)=>e*sin+n*cos;
  const project=(e: number,n: number,h: number): Point=>[width/2+across(e,n)*scale,height*.55+depth(e,n)*scale*.50-(h-low)*vertical];
  const ground=(x: number,y: number)=>elevation[y*size+x];
  const cells: {sort: number; z: number; corners: Point[]; shade: Shadow}[]=[];
  context.fillStyle=sun.altitude>0?'#151926':'#0f1221';
  context.fillRect(0,0,width,height);
  for(let row=0;row<size-1;row++)for(let col=0;col<size-1;col++){
    const east=(col-half)*step,north=(row-half)*step;
    const cellEast=east+step/2,cellNorth=north+step/2;
    const z=heightAt(grid,cellEast,cellNorth);
    if (z===null) continue;
    cells.push({sort:depth(cellEast,cellNorth),z,corners:[
      project(east,north,ground(col,row)),project(east+step,north,ground(col+1,row)),
      project(east+step,north+step,ground(col+1,row+1)),project(east,north+step,ground(col,row+1))
    ],shade:shadowAt(grid,cellEast,cellNorth,z+1,sun,building)});
  }
  function polygon(points: Point[],fill: string,stroke: string){
    context.beginPath();
    points.forEach(([x,y],i)=>i===0?context.moveTo(x,y):context.lineTo(x,y));
    context.closePath();context.fillStyle=fill;context.fill();
    context.strokeStyle=stroke;context.stroke();
  }
  for(const cell of cells.sort((a,b)=>a.sort-b.sort)){
    const fraction=(cell.z-low)/Math.max(1,high-low);
    const colors={sun:`hsl(${115-42*fraction} 35% ${42+12*fraction}%)`,night:'#2c3651',building:'#424d67',terrain:'#424e60'};
    polygon(cell.corners,colors[cell.shade],'#293348');
  }
  if(building && building.height>0){
    const {east,north,width:w,height:h}=building,base=heightAt(grid,east,north);
    if(base!==null){
      const footprint=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]): Point=>[east+x*w/2,north+y*w/2]);
      const bottom=footprint.map(([e,n])=>project(e,n,base));
      const top=footprint.map(([e,n])=>project(e,n,base+h));
      for(const [a,b] of [[0,1],[1,2],[2,3],[3,0]].sort((u,v)=>{
        const value=([i,j]: number[])=>depth(...footprint[i])+depth(...footprint[j]);
        return value(u)-value(v);
      }))polygon([bottom[a],bottom[b],top[b],top[a]],'#b47d52','#5e4639');
      polygon(top,'#edba83','#644a39');
    }
  }
  const centerHeight=heightAt(grid,0,0) ?? low;
  const [px,py]=project(0,0,centerHeight);
  context.beginPath();context.arc(px,py,5,0,2*Math.PI);
  context.fillStyle='#f7c779';context.fill();context.strokeStyle='#1a1c27';context.stroke();
  if(sun.altitude>0){
    const direction: Point=[Math.sin(sun.azimuth*rad)*step,Math.cos(sun.azimuth*rad)*step];
    const [sx,sy]=project(...direction,centerHeight);
    context.beginPath();context.moveTo(px,py);context.lineTo(sx,sy);context.strokeStyle='#ffdb96';context.lineWidth=2;context.stroke();
    context.lineWidth=1;
  }
}
