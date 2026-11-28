import type * as Leaflet from 'leaflet';
import type {LightBands, Point} from './solar-terrain.js';
import type {Forecast} from './planner-data.js';

interface PinInput {lat: number; lng: number; label?: string; zone?: string}
interface Shot {
  id: string;
  title: string;
  collection: string;
  note: string;
  pin: Required<PinInput>;
  date: string;
  minute: number;
  time: string;
}
import {lookup,listenUntil,errorMessage} from './dom.js';
import {planningData} from './planner-data.js';
import {dayKey,drawTerrain,heightAt,lightWindows,localMidnight,nextDate,sampleTerrain,shadowAt,sunPosition} from './solar-terrain.js';
import {element,readLocal,writeLocal} from './field-data.js';

const defaultPin={lat:18.5204,lng:73.8567,label:'Pune',zone:'Asia/Kolkata'};
const minutes=60000;
const pickFormat=(options: Intl.DateTimeFormatOptions,zone: string)=>new Intl.DateTimeFormat('en-IN',{...options,timeZone:zone});
let leafletPromise: Promise<unknown> | undefined;

export function plannerPage(){
  return `<div class="page-heading"><div><h1>Shoot Planner</h1><p>Choose a spot, compare light and weather, then build a shot list.</p></div></div>
  <div class="planner-grid" id="shoot-planner">
    <section class="panel">
      <h2>Find a spot</h2>
      <form id="place-search" class="field"><label class="form-label" for="place-name">City or town</label><div class="planner-inline">
        <input id="place-name" type="text" maxlength="75" placeholder="Pune"><button class="button small" type="submit">Search</button>
      </div></form>
      <div id="place-results" aria-live="polite"></div>
      <div id="shoot-map" aria-label="Map for selecting a shooting location"></div>
      <p class="minor" id="map-message">Tap the map to move the pin. You can also enter coordinates.</p>
      <form id="coordinates" class="field">
        <div class="coordinate-fields">
          <label>Latitude<input id="pin-lat" type="number" step="any" min="-85" max="85" value="18.5204" required></label>
          <label>Longitude<input id="pin-lng" type="number" step="any" min="-180" max="180" value="73.8567" required></label>
        </div>
        <div class="button-row field"><button type="submit" class="button small">Set pin</button>
          <button type="button" class="button small primary" id="load-forecast">Load sky forecast</button>
          <button type="button" class="button small" id="load-terrain">Load elevation</button></div>
      </form>
      <p class="minor" id="planner-location">Pune · Asia/Kolkata</p>
      <p class="minor planner-credit">Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report a map issue</a></p>
    </section>

    <section class="panel">
      <h2>Sky & light</h2>
      <div class="field"><label class="form-label" for="shoot-date">Date at the pin</label><input id="shoot-date" type="date"></div>
      <div class="weather-cards" id="light-windows"></div>
      <div class="section-gap">
        <label class="planner-slider" for="sun-time"><strong>Time of day</strong><output id="sun-clock"></output></label>
        <input type="range" id="sun-time" min="0" max="1439" value="960" step="1">
      </div>
      <p id="sun-reading" class="minor"></p><p id="forecast-reading" class="minor"></p><p id="forecast-status" class="minor" role="status">Load a forecast to see the next five days of clouds, rain and temperature.</p>
      <div id="forecast-opportunities"></div>
      <p class="minor planner-credit">Atmospheric windows are approximate. Forecast and elevation requests send the selected coordinates to Open-Meteo. <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather by Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p>
    </section>

    <section class="panel planner-wide">
      <div class="section-title"><h2>Terrain & shadows</h2><span class="pill" id="terrain-source">Demo terrain</span></div>
      <canvas id="terrain-view" width="740" height="305" aria-label="Projected 3D terrain mesh showing sun direction and estimated shadows"></canvas>
      <div class="planner-time">
        <div><strong id="shadow-reading"></strong><p class="minor" id="terrain-status" role="status">Sample hill. Load elevation to simulate the selected pin.</p></div>
        <div><label for="terrain-bearing">Rotate view</label><input id="terrain-bearing" type="range" min="0" max="359" value="40"></div>
      </div>
      <details class="building-settings"><summary>Add an estimated building</summary>
        <div class="coordinate-fields">
          <label>Height (m)<input id="building-height" type="number" min="0" max="400" value="0"></label>
          <label>Width (m)<input id="building-width" type="number" min="5" max="300" value="30"></label>
          <label>East of pin (m)<input id="building-east" type="number" min="-650" max="650" value="50"></label>
          <label>North of pin (m)<input id="building-north" type="number" min="-650" max="650" value="0"></label>
        </div>
        <p class="minor">Use negative offsets for west or south. Set height to zero to remove the building.</p>
      </details>
      <p class="minor planner-credit">The yellow point is your subject, modeled at 1.5 m above ground. Elevation is sampled around the pin. Trees, nearby structures and terrain outside the grid can change the shadow. <a href="https://open-meteo.com/en/docs/elevation-api" target="_blank" rel="noopener">Elevation by Open-Meteo</a></p>
    </section>

    <section class="panel planner-wide"><h2>Shot lists & collections</h2>
      <form id="shot-form" class="field">
        <div class="coordinate-fields">
          <label>Collection<input id="shot-collection" type="text" maxlength="60" list="collection-names" placeholder="Weekend trip" required></label>
          <label>Shot name<input id="shot-title" type="text" maxlength="80" placeholder="Window-light portrait" required></label>
        </div>
        <datalist id="collection-names"></datalist>
        <label class="form-label field" for="shot-notes">Shot notes</label><textarea id="shot-notes" rows="2" maxlength="500" placeholder="Framing, direction, light and backup idea"></textarea>
        <div class="button-row field"><button class="button primary small" type="submit">Save this pin and time</button></div>
      </form>
      <p class="minor" id="shot-status" role="status">Collections are saved in this browser.</p>
      <div id="shot-list" class="shot-list"></div>
    </section>
  </div>`;
}
function tileLink(){
  return '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
}
export function bindPlanner(root: HTMLElement,signal: AbortSignal){
  const $=lookup(root);
  const on=listenUntil(signal);
  let pin={...defaultPin}, forecast: Forecast | undefined, terrain=sampleTerrain(), version=0;
  let map: Leaflet.Map | undefined, marker: Leaflet.CircleMarker | undefined, guide: Leaflet.Polyline | undefined;
  let start: number, end: number, windows: LightBands, searchRequest=0;
  const date=$('shoot-date'), timeline=$('sun-time');
  date.value=dayKey(Date.now(),pin.zone);
  const clock=(epoch: number | null)=>epoch===null?'—':pickFormat({hour:'2-digit',minute:'2-digit',hour12:false},pin.zone).format(epoch);
  function updateDay(){
    if(!date.value)date.value=dayKey(Date.now(),pin.zone);
    start=localMidnight(date.value,pin.zone);
    end=localMidnight(nextDate(date.value),pin.zone);
    timeline.max=String(Math.round((end-start)/minutes)-1);
    windows=lightWindows(start,end,pin.lat,pin.lng);
    const periods=(value: Point[])=>value.length?value.map(([a,b])=>clock(a)+'–'+clock(b)).join(' · '):'No window';
    const cards=[['Sunrise / sunset',clock(windows.sunrise)+' / '+clock(windows.sunset)],['Golden hour',periods(windows.golden)],['Blue hour',periods(windows.blue)]];
    $('light-windows').replaceChildren(...cards.map(([label,value])=>{
      const cell=element('div','','weather-card');
      cell.append(element('small',label),element('strong',value));
      return cell;
    }));
    updateTime();
  }
  function currentTime(){return start+Number(timeline.value)*minutes;}
  function building() {
    function value(key: 'height'|'width'|'east'|'north',min: number,max: number,fallback: number){
      const raw=$(`building-${key}` as const).value;
      return raw===''?fallback:Math.max(min,Math.min(max,Number(raw)));
    }
    return {height:value('height',0,400,0),width:value('width',5,300,30),east:value('east',-650,650,0),north:value('north',-650,650,0)};
  }
  function updateTime(){
    const time=currentTime(),sun=sunPosition(time,pin.lat,pin.lng);
    $('sun-clock').value=clock(time);
    $('sun-reading').textContent=`Sun altitude ${sun.altitude.toFixed(1)}° · bearing ${sun.azimuth.toFixed(0)}° from north · ${pin.zone}`;
    const hours=forecast?.hourly;
    const index=hours?.time.findIndex(epoch=>Math.abs(epoch*1000-time)<=30*minutes) ?? -1;
    const view=(values: number[],i: number,unit: string)=>Number.isFinite(values?.[i])?values[i]+unit:'—';
    $('forecast-reading').textContent=hours && index>=0
      ?`Cloud ${view(hours.cloud_cover,index,'%')} · Rain chance ${view(hours.precipitation_probability,index,'%')} · ${view(hours.temperature_2m,index,' °C')} · Nearest forecast hour ${clock(hours.time[index]*1000)}`
      :forecast?'Hourly data is outside this date or time.':'';
    const obstacle=building();
    const state=shadowAt(terrain,0,0,(heightAt(terrain,0,0) ?? 0)+1.5,sun,obstacle);
    $('shadow-reading').textContent={night:'Sun below horizon',terrain:'Subject in estimated terrain shadow',building:'Subject in estimated building shadow',sun:'Direct sunlight in this simulation'}[state];
    drawTerrain($('terrain-view'),terrain,sun,obstacle,Number($('terrain-bearing').value));
    if(guide){
      const north=Math.cos(sun.azimuth*Math.PI/180)*.009;
      const east=Math.sin(sun.azimuth*Math.PI/180)*.009/Math.cos(pin.lat*Math.PI/180);
      guide.setLatLngs(sun.altitude>0?[[pin.lat,pin.lng],[pin.lat+north,pin.lng+east]]:[]);
    }
  }
  function pick(next: PinInput,center=false){
    const lat=Number(next.lat),lng=Number(next.lng);
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180)return;
    version++;
    pin={lat,lng,label:next.label||[lat.toFixed(4),lng.toFixed(4)].join(', '),zone:next.zone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'};
    forecast=undefined;
    date.removeAttribute('min');date.removeAttribute('max');
    terrain=sampleTerrain();
    $('terrain-source').textContent='Demo terrain';
    $('terrain-status').textContent='Sample hill. Load elevation for this pin.';
    $('forecast-opportunities').replaceChildren();
    $('forecast-status').textContent='Load the forecast to confirm the pin’s time zone and hourly conditions.';
    $('load-forecast').disabled=$('load-terrain').disabled=false;
    $('pin-lat').value=String(lat);
    $('pin-lng').value=String(lng);
    $('planner-location').textContent=pin.label+' · '+pin.zone+(next.zone?'':' (device time zone until forecast loads)');
    marker?.setLatLng([lat,lng]);
    if(center)map?.setView([lat,lng],Math.max(map.getZoom(),11));
    updateDay();
  }
  async function setupMap(){
    try{
      leafletPromise??=import('./vendor/leaflet.js').catch(error=>{leafletPromise=undefined;throw error;});
      await leafletPromise;
      if(signal.aborted)return;
      const L=globalThis.leaflet;
      if (!L) throw new Error('Leaflet unavailable');
      map=L.map($('shoot-map'),{minZoom:3,maxZoom:19,scrollWheelZoom:false}).setView([pin.lat,pin.lng],11);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:tileLink(),maxZoom:19})
        .on('tileerror',()=>{$('map-message').textContent='Map tiles are unavailable. Search for a city or enter coordinates to continue.';}).addTo(map);
      marker=L.circleMarker([pin.lat,pin.lng],{radius:8,color:'#20251e',weight:2,fillColor:'#d7f875',fillOpacity:1}).addTo(map);
      guide=L.polyline([],{color:'#e7a63f',weight:2,dashArray:'4 4',interactive:false}).addTo(map);
      map.on('click',({latlng})=>pick({lat:Math.max(-85,Math.min(85,latlng.lat)),lng:latlng.wrap().lng}));
      signal.addEventListener('abort',()=>map?.remove(),{once:true});
      updateTime();
    }catch{if(!signal.aborted)$('map-message').textContent='Interactive map unavailable. Search or enter coordinates to plan the shoot.';}
  }
  on($('place-search'),'submit',async event=>{
    event.preventDefault();
    const name=$('place-name').value.trim(),request=++searchRequest;
    if(name.length<2){$('place-results').textContent='Enter at least two letters.';return;}
    $('place-results').textContent='Searching…';
    try{
      const data=await planningData('places',{name},signal);
      if(signal.aborted||request!==searchRequest)return;
      $('place-results').replaceChildren();
      if(!data.results?.length){$('place-results').textContent='No places found. Try a larger nearby city.';return;}
      for(const place of data.results){
        const label=[...new Set([place.name,place.admin1,place.country].filter(Boolean))].join(', ');
        const button=element('button',label,'button small quiet place-choice');
        button.type='button';
        on(button,'click',()=>{
          pick({lat:place.latitude,lng:place.longitude,label,zone:place.timezone},true);
          $('place-results').replaceChildren();
        });
        $('place-results').append(button);
      }
    }catch(error){if(!signal.aborted&&request===searchRequest)$('place-results').textContent=errorMessage(error);}
  });
  on($('coordinates'),'submit',event=>{
    event.preventDefault();
    pick({lat:$('pin-lat').valueAsNumber,lng:$('pin-lng').valueAsNumber},true);
  });
  function dirtyPin() {
    const lat=$('pin-lat').valueAsNumber,lng=$('pin-lng').valueAsNumber;
    if(lat===pin.lat&&lng===pin.lng)return true;
    if(!$('coordinates').reportValidity())return false;
    pick({lat,lng},true);
    return true;
  }
  function showForecastWindows(data: Forecast){
    const candidate: {day: string; from: number; to: number; cloud: number; rain: number}[]=[];
    let day=date.min;
    while(day<=date.max){
      const bounds: Point=[localMidnight(day,pin.zone),localMidnight(nextDate(day),pin.zone)];
      for(const [from,to] of lightWindows(...bounds,pin.lat,pin.lng).golden){
        const middle=(from+to)/2;
        if(to<Date.now())continue;
        const i=data.hourly.time.findIndex(utc=>Math.abs(utc*1000-middle)<=30*minutes);
        const cloud=data.hourly.cloud_cover[i], rain=data.hourly.precipitation_probability[i];
        if(i>=0&&Number.isFinite(cloud)&&Number.isFinite(rain))candidate.push({day,from,to,cloud,rain});
      }
      day=nextDate(day);
    }
    const target=$('forecast-opportunities');
    target.replaceChildren();
    if(!candidate.length)return;
    target.append(element('h3','Upcoming golden-hour options','section-gap'));
    const choices=element('ol','','showroom-list');
    for(const window of candidate.sort((a,b)=>a.rain-b.rain||a.cloud-b.cloud).slice(0,3)){
      const item=element('li');
      const description=pickFormat({month:'short',day:'numeric'},pin.zone).format(window.from)
        +' · '+clock(window.from)+'–'+clock(window.to);
      const select=element('button',description,'text-link bare-button');
      select.type='button';
      on(select,'click',()=>{
        date.value=window.day;
        timeline.value=String(Math.round((window.from-localMidnight(window.day,pin.zone))/minutes));
        updateDay();
      });
      item.append(select,element('span',` · ${window.cloud}% cloud · ${window.rain}% rain chance`,'minor'));
      choices.append(item);
    }
    target.append(choices,element('p','Sorted by lowest rain chance, then cloud cover near the middle of the window.','minor'));
  }
  on($('load-forecast'),'click',async()=>{
    if(!dirtyPin())return;
    const request=version;
    $('load-forecast').disabled=true;
    $('forecast-status').textContent='Loading the latest forecast…';
    try{
      const data=await planningData('forecast',{lat:pin.lat,lng:pin.lng},signal);
      if(signal.aborted||request!==version)return;
      if(!data.hourly?.time?.length)throw new Error('No hourly forecast was returned.');
      pin.zone=data.timezone||pin.zone;
      forecast=data;
      date.min=dayKey(data.hourly.time[0]*1000,pin.zone);
      date.max=dayKey(data.hourly.time[data.hourly.time.length-1]*1000,pin.zone);
      if(date.value<date.min||date.value>date.max)date.value=date.min;
      $('planner-location').textContent=pin.label+' · '+pin.zone;
      $('forecast-status').textContent='Forecast loaded for this pin.';
      updateDay();
      showForecastWindows(data);
    }catch(error){if(!signal.aborted&&request===version)$('forecast-status').textContent=errorMessage(error);}
    finally{if(!signal.aborted&&request===version)$('load-forecast').disabled=false;}
  });
  on($('load-terrain'),'click',async()=>{
    if(!dirtyPin())return;
    const request=version;
    $('load-terrain').disabled=true;
    $('terrain-status').textContent='Loading the elevation grid…';
    try{
      const data=await planningData('terrain',{lat:pin.lat,lng:pin.lng},signal);
      if(signal.aborted||request!==version)return;
      terrain=data;
      $('terrain-source').textContent='Terrain at your pin';
      $('terrain-status').textContent=`Approx. ${Math.round(heightAt(terrain,0,0) ?? 0)} m above sea level. Elevation sampled every ${terrain.step} m.`;
      updateTime();
    }catch(error){if(!signal.aborted&&request===version)$('terrain-status').textContent=errorMessage(error)+' The sample terrain is still visible.';}
    finally{if(!signal.aborted&&request===version)$('load-terrain').disabled=false;}
  });
  on(date,'change',updateDay);
  for(const input of root.querySelectorAll('#sun-time,#terrain-bearing,.building-settings input'))on(input,'input',updateTime);
  let shotId: string | undefined;
  function shotList(){
    const saved=readLocal<Shot[]>('shot-collections',[]);
    $('shot-list').replaceChildren();
    $('collection-names').replaceChildren();
    for(const name of new Set(saved.map(shot=>shot.collection))){
      const option=document.createElement('option');
      option.value=name;$('collection-names').append(option);
      const group=element('section','','collection');
      group.append(element('h3',name));
      for(const shot of saved.filter(entry=>entry.collection===name)){
        const row=element('article','','collection-shot');
        const open=element('button','Open shot','button small quiet');
        open.type='button';
        on(open,'click',()=>{
          pick(shot.pin,true);
          date.value=shot.date;
          timeline.value=String(shot.minute);
          shotId=shot.id;
          $('shot-collection').value=shot.collection;$('shot-title').value=shot.title;$('shot-notes').value=shot.note;
          $('shot-status').textContent='Loaded shot from '+shot.collection+'. Saving will update it.';
          updateDay();
        });
        row.append(element('strong',shot.title),element('p',shot.pin.label+' · '+shot.date+' · '+shot.time,'minor'),element('p',shot.note,'minor'),open);
        group.append(row);
      }
      $('shot-list').append(group);
    }
    if(!saved.length)$('shot-list').textContent='No saved shots yet.';
  }
  on($('shot-form'),'submit',event=>{
    event.preventDefault();
    if(!dirtyPin())return;
    const title=$('shot-title').value.trim(),collection=$('shot-collection').value.trim();
    if(!title||!collection){$('shot-status').textContent='Enter both a shot name and a collection.';return;}
    const previous=readLocal<Shot[]>('shot-collections',[]);
    const shot={id:shotId||crypto.randomUUID(),title,collection,note:$('shot-notes').value.trim(),pin:{...pin},date:date.value,minute:Number(timeline.value),time:clock(currentTime())};
    if(!writeLocal('shot-collections',[shot,...previous.filter(item=>item.id!==shot.id)])){$('shot-status').textContent='Could not save to browser storage.';return;}
    shotId=undefined;
    $('shot-title').value=$('shot-notes').value='';
    $('shot-status').textContent='Saved to '+collection+'.';
    shotList();
  });
  updateDay();
  shotList();
  setupMap();
}
