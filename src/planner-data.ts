import type {Terrain} from './solar-terrain.js';
type Operation = 'places' | 'forecast' | 'terrain';
interface Coordinates {lat: number; lng: number}
interface Place {name: string; admin1?: string; country?: string; latitude: number; longitude: number; timezone?: string}
export interface Forecast {
  timezone: string;
  hourly: {time: number[]; cloud_cover: number[]; precipitation_probability: number[]; temperature_2m: number[]};
}
const service='https://api.open-meteo.com';
const size=9;
const step=180;

export function planningData(operation: 'places', values: {name: string}, signal: AbortSignal): Promise<{results?: Place[]}>;
export function planningData(operation: 'forecast', values: Coordinates, signal: AbortSignal): Promise<Forecast>;
export function planningData(operation: 'terrain', values: Coordinates, signal: AbortSignal): Promise<Terrain>;
export async function planningData(operation: Operation, values: Coordinates | {name: string}, signal: AbortSignal){
  const {lat=0,lng=0,name=''}=values as Partial<Coordinates & {name: string}>;
  let url;
  if(operation==='places'){
    url=new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.search=new URLSearchParams({name,count:'6',language:'en',format:'json'}).toString();
  }else if(operation==='forecast'){
    url=new URL('/v1/forecast',service);
    url.search=new URLSearchParams({latitude:String(lat),longitude:String(lng),
      hourly:'temperature_2m,cloud_cover,precipitation_probability',forecast_days:'5',timezone:'auto',timeformat:'unixtime'}).toString();
  }else{
    url=new URL('/v1/elevation',service);
    const latitude: string[]=[],longitude: string[]=[],half=(size-1)/2;
    const lonMeters=111320*Math.cos(lat*Math.PI/180);
    for(let row=-half;row<=half;row++)for(let col=-half;col<=half;col++){
      latitude.push((lat+row*step/111320).toFixed(5));
      const east=lng+col*step/lonMeters;
      longitude.push((((east+540)%360)-180).toFixed(5));
    }
    url.search=new URLSearchParams({latitude:latitude.join(','),longitude:longitude.join(',')}).toString();
  }
  const controller=new AbortController();
  const stop=()=>controller.abort();
  if(signal.aborted)stop();
  else signal.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(stop,12000);
  try{
    const response=await fetch(url.href,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw new Error('The planning data provider could not respond. Try again shortly.');
    const data=await response.json();
    if(operation!=='terrain')return data;
    if(data.elevation?.length!==size*size||!data.elevation.every(Number.isFinite)){
      throw new Error('A terrain grid was not available for this pin.');
    }
    return {size,step,elevation:data.elevation};
  }catch(error){
    if((error instanceof Error && error.name==='AbortError')||error instanceof TypeError)throw new Error('Could not reach the planning data provider. Try again shortly.');
    throw error;
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',stop);
  }
}
