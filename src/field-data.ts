export type GearRow = [label: string, value?: string | null];
export interface Critique {
  score: number;
  categories: [label: string, score: number, comment: string][];
}
export interface PortfolioPhoto {
  id: string;
  title: string;
  note: string;
  file: File;
  gear: GearRow[];
  report?: Critique;
  mission?: string;
  savedAt: number;
  week?: string;
}
export function readLocal<T>(key: string, fallback: T): T {
  try {
    const value=localStorage.getItem('fieldnotes-'+key);
    return value===null ? fallback : JSON.parse(value) ?? fallback;
  }
  catch { return fallback; }
}

export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem('fieldnotes-'+key,JSON.stringify(value));
    return true;
  } catch { return false; }
}

let databaseRequest: Promise<IDBDatabase> | undefined;
function database() {
  databaseRequest ??= new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('fieldnotes-portfolio',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Close other Fieldnotes tabs and try again.'));
  }).catch(error=>{databaseRequest=undefined;throw error;});
  return databaseRequest;
}

async function access<T>(write: boolean, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction('photos',write?'readwrite':'readonly');
    const request=operation(transaction.objectStore('photos'));
    transaction.oncomplete=()=>resolve(request.result);
    transaction.onabort=()=>reject(transaction.error);
    transaction.onerror=()=>reject(transaction.error);
  });
}

export async function portfolioPhotos() {
  return (await access<PortfolioPhoto[]>(false,store=>store.getAll())).sort((a,b)=>b.savedAt-a.savedAt);
}
export const savePortfolioPhoto = (photo: PortfolioPhoto) => access(true,store=>store.put(photo));

export function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, text='', className=''): HTMLElementTagNameMap[Tag] {
  return Object.assign(document.createElement(tag),{textContent:text,className});
}

export function weekKey(instant=new Date()) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(instant);
  const date=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  const day=new Date(Date.UTC(Number(date.year),Number(date.month)-1,Number(date.day)));
  day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7);
  return day.toISOString().slice(0,10);
}

const briefs=[
  ['One subject, two lights','Photograph one object at the same angle in front light and side light. Select the frame with the clearest shape.','light-direction'],
  ['Freeze and flow','Find a safe moving subject. Make one deliberate blur and one sharper frame from the same spot.','shutter'],
  ['Frame within a frame','Find an arch, window or doorway. Try two distances. Keep the frame edges purposeful.','framing'],
  ['The blue-hour study','Plan for blue hour. Use a warm practical light as an accent and take one neutral and one cool version.','twilight'],
  ['Follow the line','Look for a railing or path that leads to a clear subject. Try a lower point of view.','leading-lines'],
  ['One color carries the frame','Photograph a dominant color with a small contrasting accent. Control saturation in Edit Lab.','color'],
  ['A quiet square','Make a square composition with equal visual weight on both sides. Test one small deliberate break in the pattern.','symmetry'],
  ['Highlights first','Photograph a bright scene and make a second version with lower exposure. Explain which highlights matter.','tradeoffs']
];
export function weeklyChallenge(instant=new Date()) {
  const key=weekKey(instant);
  const index=Math.floor((Date.parse(key)-Date.UTC(2026,10,23))/604800000);
  const [title,brief,lesson]=briefs[(index%briefs.length+briefs.length)%briefs.length];
  return {key,title,brief,lesson};
}
