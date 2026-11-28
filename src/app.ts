import {lookup, required} from './dom.js';

type Assignment = (typeof assignments)[number];
type Lesson = (typeof lessons)[number];
type Scores = Record<string, number>;
interface ProgressState {
  lessons: Record<string, boolean>;
  tasks: Record<string, Record<string, boolean>>;
  assignments: Record<string, boolean>;
  skills: Record<string, boolean>;
  milestones: Record<string, boolean>;
  notes: Record<string, string>;
  reviews: {title: string; scores: Scores; notes: string; date: string}[];
}

import {practicePage,bindPractice} from './practice.js';
import {photoLabPage,bindPhotoLab,showroomPage,bindShowroom} from './photo-lab.js';
import {plannerPage,bindPlanner} from './planner.js';
import {isInstalled,prepareInstallation} from './install.js';
import { lessonStudy } from './studies.js';
import { submissionPanel, bindSubmission } from './submissions.js';
import { editLab, bindEditLab } from './edit-lab.js';
import { tracks, levels, lessons, assignments, milestones, criteria, scale } from './course.js';

const icons = {
  aperture:'<circle cx="12" cy="12" r="9"/><path d="m14.5 3.5-3 5.1m8.5-1.7H14m6.3 9.7-3-5.1m-7.8 9 3-5.1M4 17.1h6m-6.3-9.7 3 5.1"/>',
  home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 21v-7h6v7"/>',
  book:'<path d="M12 6a7 7 0 0 0-9-2v15a7 7 0 0 1 9 2 7 7 0 0 1 9-2V4a7 7 0 0 0-9 2Zm0 0v15"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  list:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 4V2h8v2M8 10l1 1 2-2m2 1h3m-8 6 1 1 2-2m2 1h3"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  chart:'<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>',
  phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  camera:'<path d="M5 6h3l2-3h4l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/>',
  film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7.5 4v16m9-16v16M3 9h4.5M3 15h4.5m9-6H21m-4.5 6H21"/>',
  sliders:'<path d="M4 7h4m4 0h8M4 17h8m4 0h4"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  chevron:'<path d="m9 6 6 6-6 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play:'<path d="m8 5 11 7-11 7Z"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1"/>',
  map:'<path d="M20 10c0 6-8 10-8 10S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  award:'<circle cx="12" cy="8" r="5"/><path d="m8.8 12-2 9 5.2-3 5.2 3-2-9"/>',
};

const nav: {label:string; pages:[string, string, keyof typeof icons][]}[] = [
  {label:'Training', pages:[
    ['dashboard','Overview','home'], ['practice','First Principles','book'], ['lessons','Lessons','layers'], ['assignments','Assignments','target'], ['skills','Skills checklist','list']
  ]},
  {label:'Studio', pages:[['planner','Shoot Planner','map'], ['photo-lab','Photo Lab','camera'], ['edit-lab','Edit Lab','sliders'], ['showroom','Showroom','image']]},
  {label:'Review', pages:[['portfolio','Milestones','award'], ['assessment','Self-assessment','chart']]}
];
const pageLabels = Object.fromEntries(nav.flatMap(group => group.pages.map(([route, label]) => [route,label])));
const trackById = Object.fromEntries(tracks.map(track => [track.id, track]));
const assignmentById = Object.fromEntries(assignments.map(item => [item.id, item]));
const lessonById = Object.fromEntries(lessons.map(item => [item.id, item]));
const reviewSubjects = [...assignments, ...milestones];
const displayName = document.querySelector<HTMLMetaElement>('meta[name=fieldnotes-name]')?.content.trim() || '';
const storageKey = 'fieldnotes-studio-a17-v1';

const blankState: ProgressState = { lessons:{}, tasks:{}, assignments:{}, skills:{}, milestones:{}, notes:{}, reviews:[] };
let state = blankState;
let storageAvailable = true;
try {
  const raw = localStorage.getItem(storageKey);
  const saved: Partial<ProgressState> | null = raw ? JSON.parse(raw) : null;
  if (saved) state = {...blankState, ...saved};
  storageAvailable = localStorage.getItem(storageKey) !== null || probeStorage();
} catch {
  storageAvailable = false;
}

const $ = lookup(document);
const main = $('main');
const sidebar = $('sidebar');
const topbar = $('topbar');
const toast = $('toast');
let toastTimer: number | undefined;
let menuOpen = false;
let panelController: AbortController | undefined;
let view = currentView();

function probeStorage() {
  const key = storageKey + '-probe';
  localStorage.setItem(key, '1');
  localStorage.removeItem(key);
  return true;
}

function icon(name: keyof typeof icons, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}
function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'} as Record<string, string>)[char] ?? char);
}
function tile(name: keyof typeof icons, color = 'lime') {
  return `<span class="tile-icon ${color}">${icon(name)}</span>`;
}
function pill(label: string, style = '') {
  return `<span class="pill ${style}">${label}</span>`;
}
function link(label: string, route: string, style = '') {
  return `<a class="button ${style}" href="#${route}">${label}</a>`;
}
function progress(value: number, max: number, label: string) {
  return `<progress value="${value}" max="${max}" aria-label="${label}"></progress>`;
}
function heading(title: string, description: string, action = '') {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}
function checkLabel(id: string, text: string, checked: boolean | undefined, caption = '') {
  return `<label class="check"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}><span>${text}${caption ? `<small class="minor check-caption">${caption}</small>` : ''}</span></label>`;
}
function announce(message: string) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    storageAvailable = true;
    return true;
  } catch {
    storageAvailable = false;
    $('storage-note').textContent = 'Browser storage is unavailable. Progress is kept for this visit only.';
    announce('Browser storage is unavailable. Changes are kept for this visit only.');
    return false;
  }
}
type Route = 'dashboard' | 'lessons' | 'lesson' | 'assignments' | 'assignment' |
  'skills' | 'portfolio' | 'assessment' | 'edit-lab' | 'practice' | 'photo-lab' | 'planner' | 'showroom';
interface View {page: Route; detail: string; section: string}

function currentView(): View {
  const [page, detail = ''] = location.hash.slice(1).split('/');
  if (page === 'lesson' && Object.hasOwn(lessonById, detail)) return { page, detail, section:'lessons' };
  if (page === 'assignment' && Object.hasOwn(assignmentById, detail)) return { page, detail, section:'assignments' };
  if (Object.hasOwn(pageLabels, page)) return { page: page as Route, detail, section:page };
  return { page:'dashboard', detail:'', section:'dashboard' };
}
function renderShell() {
  sidebar.classList.toggle('open', menuOpen);
  sidebar.innerHTML = `<a href="#dashboard" class="brand"><span class="brand-icon">${icon('aperture',25)}</span><span><strong>Fieldnotes Studio</strong><small>Mobile photography</small></span></a>
  <nav>${nav.map(group => `<div class="nav-group"><div class="nav-label">${group.label}</div>
    ${group.pages.map(([route, label, symbol]) => `<a class="nav-link" href="#${route}" ${view.section === route ? 'aria-current="page"' : ''}>${icon(symbol,18)}${label}</a>`).join('')}
  </div>`).join('')}</nav>
  <div class="sidebar-foot"><div class="device-card"><span class="device-icon">${icon('phone',19)}</span><div><strong>Galaxy A17</strong><small>Training device</small></div></div></div>`;
  topbar.innerHTML = `<div class="top-left"><button class="menu-toggle" aria-label="Toggle navigation" aria-controls="sidebar" aria-expanded="${menuOpen}" id="menu">${icon('menu',18)}</button>
    <div class="crumb"><span class="crumb-prefix">Studio</span><span class="mobile-wordmark" aria-hidden="true">Fieldnotes</span>${icon('chevron',13)}<b>${pageLabels[view.section]}</b></div></div>
    <div class="header-right"><button class="button small quiet install-app" type="button" data-install-app ${isInstalled() ? 'hidden' : ''}>Install app</button><span class="private">${icon('lock',13)} Private studio</span>${displayName ? `<span class="avatar" aria-label="${escapeHtml(displayName)}">${escapeHtml(Array.from(displayName)[0].toLocaleUpperCase())}</span>` : ''}</div>`;
}
function doneLessons(track?: string) {
  return lessons.filter(item => (!track || item.track === track) && state.lessons[item.id]).length;
}
function doneAssignments() {
  return assignments.filter(item => state.assignments[item.id]).length;
}
function doneSkills() {
  return lessons.filter(item => state.skills[item.id]).length;
}
function doneMilestones() {
  return milestones.filter(item => state.milestones[item.id]).length;
}
function taskCount(item: Assignment) {
  return item.tasks.filter((_, index) => state.tasks[item.id]?.[index]).length;
}
function assignmentStatus(item: Assignment) {
  if (state.assignments[item.id]) return pill('Complete', 'success');
  return pill(taskCount(item) ? 'In progress' : 'To do');
}
function trackLessons(track: string) {
  return lessons.filter(item => item.track === track).sort((a,b) => a.level - b.level);
}
function dashboard() {
  const next = lessons.find(item => !state.lessons[item.id]);
  const active = assignments.find(item => !state.assignments[item.id] && taskCount(item))
    ?? assignments.find(item => !state.assignments[item.id]);
  const stats: [keyof typeof icons, string, number, number, string, string][] = [
    ['book','lime',doneLessons(),lessons.length,'Lessons complete','lessons'],
    ['target','peach',doneAssignments(),assignments.length,'Assignments done','assignments'],
    ['list','lavender',doneSkills(),lessons.length,'Skills checked','skills'],
    ['award','blue',doneMilestones(),milestones.length,'Portfolio milestones','portfolio'],
  ];
  return `<div class="dashboard-intro">${heading(displayName ? 'Welcome, ' + escapeHtml(displayName) + '.' : 'Welcome to Fieldnotes.', 'Study real work, shoot on your Galaxy A17, and refine your photos and films.')}</div>
    <div class="hero-sequence">
      <article class="hero">
        <div class="hero-body">
          <span class="hero-label">${icon(next ? 'book' : 'award',15)}${next ? 'Up next' : 'Course complete'}</span>
          <h2>${next ? next.title : 'Build your portfolio'}</h2>
          <p>${next ? next.intro : 'Revisit your best work, finish your portfolio milestones, and assess how it has improved.'}</p>
          <div class="hero-meta">${next ? pill(levels[next.level]) + pill(icon('clock',13) + ' ' + next.minutes + ' min') + pill(trackById[next.track].name) : pill('All lessons complete')}</div>
          <div class="button-row hero-actions">
            ${next ? link(icon('play',15) + ' Start lesson', 'lesson/' + next.id, 'primary') : link('Open portfolio','portfolio','primary')}
            <button type="button" class="button quiet" data-studio-jump>Studio tools</button>
          </div>
        </div>
        <figure class="hero-camera">
          <div class="hero-bezel">
            <div class="hero-screen">
              <img class="hero-portal" src="./fieldnotes-hero.webp" alt="A photographer silhouetted on a mountain ridge at sunrise" fetchpriority="high">
            </div>
          </div>
          <figcaption><strong>Framing study</strong> The dark photographer stands out against the brighter valley. Notice how the space around the figure keeps the silhouette easy to read.</figcaption>
        </figure>
      </article>
    </div>
    <section class="studio-tools" aria-labelledby="studio-tools-heading">
      <h2 id="studio-tools-heading" tabindex="-1">Studio tools</h2>
      <nav class="field-shortcuts" aria-label="Studio shortcuts">
        <a class="button small quiet" href="#practice">${icon('book',16)} First Principles</a>
        <a class="button small quiet" href="#planner">${icon('map',16)} Plan a shoot</a>
        <a class="button small quiet" href="#photo-lab">${icon('camera',16)} Critique a photo</a>
        <a class="button small quiet" href="#showroom">${icon('image',16)} Weekly challenge</a>
      </nav>
    </section>
    <section class="stats" aria-label="Progress overview">
      ${stats.map(([symbol,color,value,total,label,route]) => `<a class="stat" href="#${route}">${tile(symbol,color)}<span><span class="stat-value">${value}<small> / ${total}</small></span><span class="stat-label">${label}</span></span></a>`).join('')}
    </section>
    <div class="dashboard-grid">
      <section><div class="section-title"><h2>Learning tracks</h2><a href="#lessons" class="text-link">All lessons</a></div>
        <div class="panel module-list">${tracks.map(track => {
          const count = doneLessons(track.id);
          const total = trackLessons(track.id).length;
          return `<a class="module-row ${track.color}" href="#lessons/${track.id}">${tile(track.icon as keyof typeof icons,track.color)}<div><strong>${track.name}</strong><small>${track.description}</small></div>
            <div><small class="count">${count} / ${total}</small>${progress(count,total,track.name + ' progress')}</div></a>`;
        }).join('')}</div>
      </section>
      <section><div class="section-title"><h2>Field practice</h2><a href="#assignments" class="text-link">All assignments</a></div>
        ${active ? `<article class="panel assignment-preview"><div class="card-head">${tile('target','peach')}<div class="card-head-text"><h3>${active.title}</h3><p class="minor">${trackById[active.track].name} · ${active.time}</p></div>${assignmentStatus(active)}</div>
          <p>${active.description}</p>${progress(taskCount(active),active.tasks.length,'Assignment tasks done')}<p class="minor">${taskCount(active)} of ${active.tasks.length} tasks checked</p>
          <div>${link('Open assignment', 'assignment/' + active.id,'small')}</div></article>`
        : `<div class="panel"><p>All assignments are complete. Review a piece to choose one improvement for your next shoot.</p><div class="section-gap">${link('Start a review','assessment','small')}</div></div>`}
      </section>
    </div>`;
}
function filters(page: string, selected: string) {
  return `<div class="filters" role="group" aria-label="Filter by track">${[{id:'',name:'All tracks'},...tracks].map(track =>
    `<button type="button" class="button small quiet" data-filter="${page}${track.id ? '/' + track.id : ''}" aria-pressed="${selected === track.id}">${track.name}</button>`
  ).join('')}</div>`;
}
function lessonList() {
  const selected = Object.hasOwn(trackById, view.detail) ? view.detail : '';
  return `${heading('Lessons', 'Work through each track from camera basics to a finished photo essay and microfilm.')}
    ${filters('lessons',selected)}
    <div class="grid-cards">${tracks.filter(track => !selected || track.id === selected).map(track => {
      const items = trackLessons(track.id);
      const done = doneLessons(track.id);
      return `<section class="panel track-panel ${track.color}">
        <div class="card-head">${tile(track.icon as keyof typeof icons,track.color)}<div class="card-head-text"><h2>${track.name}</h2><p class="minor">${track.description}</p></div>${pill(done + ' / ' + items.length,'accent')}</div>
        ${progress(done,items.length,track.name + ' progress')}
        ${items.map(item => `<a class="list-link" href="#lesson/${item.id}"><span><strong>${item.title}</strong><small>${levels[item.level]} · ${item.minutes} min</small></span>${state.lessons[item.id] ? pill('Done','success') : icon('chevron',16)}</a>`).join('')}
      </section>`;
    }).join('')}</div>`;
}
function lessonDetail() {
  const item = lessonById[view.detail];
  const track = trackById[item.track];
  const next = lessons.slice(lessons.indexOf(item) + 1).find(lesson => !state.lessons[lesson.id])
    ?? lessons.find(lesson => lesson.id !== item.id && !state.lessons[lesson.id]);
  return `<a class="back text-link" href="#lessons/${track.id}">Back to ${track.name}</a>
    ${heading(item.title, track.name + ' · ' + levels[item.level] + ' · ' + item.minutes + ' min')}
    ${lessonStudy(item.id)}
    <div class="detail-grid section-gap">
      <article class="panel"><h2>Lesson</h2><p>${item.intro}</p>
        <div class="section-gap">${item.concepts.map(([title, body]) => `<section class="lesson-section"><h3>${title}</h3><p>${body}</p></section>`).join('')}</div>
        ${item.source ? `<a class="source text-link" href="${item.source[1]}" target="_blank" rel="noopener noreferrer">${item.source[0]}</a>` : ''}
      </article>
      <div class="detail-side">
        <article class="panel"><h2>Hands-on drill</h2><p>${item.drill}</p><p><strong>Check your work.</strong> ${item.check}</p>
          <div class="button-row">${link('Open related assignment','assignment/' + item.assignment,'small')}
          ${item.track === 'edit' ? link('Open Edit Lab','edit-lab','small quiet') : ''}</div></article>
        <section class="panel"><h2>Lesson progress</h2><p>Complete the drill before marking the lesson done.</p>
          <div class="button-row"><button class="button ${state.lessons[item.id] ? 'quiet' : 'primary'}" id="lesson-done">${state.lessons[item.id] ? 'Reopen lesson' : 'Mark lesson complete'}</button>
          ${state.lessons[item.id] && next ? link('Next lesson', 'lesson/' + next.id) : ''}</div></section>
      </div>
    </div>`;
}
function assignmentList() {
  const selected = Object.hasOwn(trackById, view.detail) ? view.detail : '';
  return `${heading('Assignments', 'Follow a field brief, check the deliverables, and record what you learned.')}
    ${filters('assignments',selected)}
    <div class="grid-cards">${assignments.filter(item => !selected || item.track === selected).map(item => {
      const track = trackById[item.track];
      const done = taskCount(item);
      return `<article class="panel assignment-card ${track.color}">
        <div class="card-head">${tile(track.icon as keyof typeof icons,track.color)}<div class="card-head-text"><h2>${item.title}</h2><p class="minor">${track.name} · ${item.time}</p></div>${assignmentStatus(item)}</div>
        <p>${item.description}</p>${progress(done,item.tasks.length,item.title + ' progress')}
        <div class="button-row">${link('Open assignment','assignment/' + item.id,'small')}<span class="minor">${done} / ${item.tasks.length} tasks</span></div>
      </article>`;
    }).join('')}</div>`;
}
function assignmentDetail() {
  const item = assignmentById[view.detail];
  const track = trackById[item.track];
  const done = taskCount(item);
  return `<a class="back text-link" href="#assignments/${track.id}">Back to ${track.name} assignments</a>
    ${heading(item.title, track.name + ' · ' + levels[item.level] + ' · ' + item.time)}
    <div class="detail-grid">
      <section class="panel ${track.color}"><h2>Field brief</h2><p>${item.description}</p><p><strong>Deliverable.</strong> ${item.output}</p>
        <h2 class="section-gap">Task checklist</h2>
        <fieldset class="checklist" aria-label="Task checklist">${item.tasks.map((task,index) => checkLabel('task-' + index,task,state.tasks[item.id]?.[index])).join('')}</fieldset>
        <p class="minor" id="task-counter" aria-live="polite">${done} of ${item.tasks.length} tasks checked</p>
        <div class="button-row section-gap">
          <button class="button ${state.assignments[item.id] ? 'quiet' : 'primary'}" id="assignment-done" ${done < item.tasks.length ? 'disabled' : ''}>${state.assignments[item.id] ? 'Reopen assignment' : 'Mark assignment complete'}</button>
          ${link('Review this work', 'assessment/' + item.id, 'quiet')}
          <button class="button quiet" type="button" data-show-submission>Capture or attach</button>
        </div>
      </section>
      <form class="panel" id="assignment-notes"><h2>Field notes</h2><p>Record what worked, what you would change, or where you saved the results.</p>
        <div class="field"><label class="form-label" for="notes">Notes for this assignment</label>
        <textarea id="notes" name="notes" maxlength="2500" placeholder="The sharpest frame came from…">${escapeHtml(state.notes[item.id])}</textarea></div>
        <button class="button small" type="submit">Save notes</button>
      </form>
    </div>${submissionPanel()}`;
}
function skillList() {
  return `${heading('Skills checklist', 'Check a skill when you can repeat it on an independent shoot or edit.', pill(`<span id="skill-total">${doneSkills()} / ${lessons.length} checked</span>`,'success'))}
    <div class="grid-cards">${tracks.map(track => {
      const items = trackLessons(track.id);
      const done = items.filter(item => state.skills[item.id]).length;
      return `<section class="panel ${track.color}">
        <div class="card-head">${tile(track.icon as keyof typeof icons,track.color)}<div class="card-head-text"><h2>${track.name}</h2></div>${pill(`<span id="skills-${track.id}-count">${done} / ${items.length}</span>`,'accent')}</div>
        <fieldset class="checklist" aria-label="${track.name} skills">${items.map(item => checkLabel('skill-' + item.id,item.skill, state.skills[item.id],levels[item.level])).join('')}</fieldset>
      </section>`;
    }).join('')}</div>`;
}
function portfolio() {
  return `${heading('Portfolio milestones', 'Finish the linked assignments, then verify the deliverable in your own files.', link('Open your photo portfolio','showroom','small'))}
    <p class="minor"><span id="portfolio-total">${doneMilestones()} / ${milestones.length} complete</span></p>
    <div class="grid-cards">${milestones.map(item => {
      const ready = item.requires.every(id => state.assignments[id]);
      const done = !!state.milestones[item.id];
      return `<article class="panel milestone-card">
        <div class="card-head">${tile(item.icon as keyof typeof icons,'blue')}<div class="card-head-text"><h2>${item.title}</h2></div>${pill(`<span id="milestone-status-${item.id}">${done ? 'Complete' : ready ? 'Ready' : 'In training'}</span>`, done ? 'success' : '')}</div>
        <p>${item.description}</p><p><strong>Deliverable.</strong> ${item.output}</p>
        <ul>${item.requires.map(id => `<li><a class="text-link" href="#assignment/${id}">${assignmentById[id].title}</a> <span class="minor">· ${state.assignments[id] ? 'Complete' : 'To do'}</span></li>`).join('')}</ul>
        <label class="check"><input type="checkbox" id="milestone-${item.id}" ${done ? 'checked' : ''} ${ready ? '' : 'disabled'}><span>Deliverable is ready</span></label>
        <div class="button-row">${link('Review this work','assessment/' + item.id,'small quiet')}</div>
      </article>`;
    }).join('')}</div>`;
}
function average(scores: Scores) {
  return criteria.reduce((total, criterion) => total + scores[criterion.id], 0) / criteria.length;
}
function reviewHistory() {
  if (!state.reviews.length) return '<p class="empty">Your first saved review will appear here.</p>';
  return `<ul class="history-list">${state.reviews.map(row => {
    const lowest = criteria.reduce((best, item) => row.scores[item.id] < row.scores[best.id] ? item : best);
    const date = new Date(row.date).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
    return `<li><details><summary><span>${escapeHtml(row.title)} <span class="minor">· ${date}</span></span><strong>${average(row.scores).toFixed(1)} / 5</strong></summary>
      <dl>${criteria.map(item => `<dt>${item.title}</dt><dd>${row.scores[item.id]} / 5</dd>`).join('')}</dl>
      ${row.notes ? `<p class="user-note">${escapeHtml(row.notes)}</p>` : ''}
      <p class="minor"><strong>Next practice.</strong> ${lowest.action}</p></details></li>`;
  }).join('')}</ul>`;
}
function assessment() {
  const selected = reviewSubjects.some(item => item.id === view.detail) ? view.detail : 'custom';
  return `${heading('Self-assessment','Use the same five criteria each time. Review the finished file and name one change for your next attempt.')}
    <div class="detail-grid assess-grid">
      <form class="panel" id="review"><h2>New review</h2>
        <div class="field"><label class="form-label" for="review-subject">Work to review</label>
        <select id="review-subject" name="subject"><option value="custom">Choose your own work</option>
          ${reviewSubjects.map(item => `<option value="${item.id}" ${selected === item.id ? 'selected' : ''}>${item.title}</option>`).join('')}</select></div>
        <div class="field" id="review-title-field" ${selected === 'custom' ? '' : 'hidden'}>
          <label class="form-label" for="review-title">Work title</label><input type="text" id="review-title" name="title" maxlength="100" ${selected === 'custom' ? 'required' : 'disabled'} placeholder="Window light study"></div>
        ${criteria.map(criterion => `<fieldset class="rubric"><legend>${criterion.title}</legend><p class="minor">${criterion.description}</p>
          <div class="ratings">${scale.map(level => `<label><input type="radio" name="${criterion.id}" value="${level.value}" aria-label="${level.value} · ${level.name}" required><span aria-hidden="true">${level.value}</span></label>`).join('')}</div>
          <p class="selected-rating" id="rating-${criterion.id}">Select a score</p></fieldset>`).join('')}
        <div class="field"><label class="form-label" for="reflection">Reflection <span class="minor">(optional)</span></label>
          <textarea id="reflection" name="reflection" maxlength="1500" placeholder="What worked? What would you change?"></textarea></div>
        <div class="button-row"><button type="submit" class="button primary">Save assessment</button><span class="minor" id="review-average" aria-live="polite">Rate all five criteria</span></div>
      </form>
      <aside class="detail-side">
        <section class="panel"><h2>Scoring guide</h2><ol class="scale-list">${scale.map(level => `<li><strong>${level.value} · ${level.name}</strong><p>${level.anchor}</p></li>`).join('')}</ol></section>
        <section class="panel"><h2>Review history</h2><div id="history">${reviewHistory()}</div></section>
      </aside>
    </div>`;
}

const pages: Record<Route, () => string> = {
  dashboard,
  lessons:lessonList,
  lesson:lessonDetail,
  assignments:assignmentList,
  assignment:assignmentDetail,
  skills:skillList,
  portfolio,
  assessment,
  'edit-lab':editLab,
  practice:()=>practicePage(view.detail),
  'photo-lab':()=>photoLabPage(view.detail),
  planner:plannerPage,
  showroom:showroomPage,
};
function render() {
  panelController?.abort();
  panelController = new AbortController();
  renderShell();
  main.innerHTML = pages[view.page]() + `<p class="minor section-gap" id="storage-note">${storageAvailable ? 'Progress, notes, and reviews are saved in this browser.' : 'Browser storage is unavailable. Progress is kept for this visit only.'}</p>`;
  if (view.page === 'assignment') bindSubmission($('submission'),view.detail,panelController.signal);
  if (view.page === 'edit-lab') bindEditLab($('edit-lab'),panelController.signal);
  if (view.page === 'practice') bindPractice(main,view.detail,panelController.signal);
  if (view.page === 'photo-lab') bindPhotoLab(main,view.detail,panelController.signal);
  if (view.page === 'planner') bindPlanner($('shoot-planner'),panelController.signal);
  if (view.page === 'showroom') bindShowroom(main,panelController.signal);
  document.title = pageLabels[view.section] + ' · Fieldnotes Studio';
}
function setMenu(open: boolean, returnFocus = false) {
  menuOpen = open;
  sidebar.classList.toggle('open', open);
  $('menu').setAttribute('aria-expanded', String(open));
  if (open) required(sidebar,'.nav-link').focus();
  if (returnFocus) $('menu').focus();
}
function updateAssignment(item: Assignment) {
  const count = taskCount(item);
  const button = $('assignment-done');
  const done = !!state.assignments[item.id];
  $('task-counter').textContent = count + ' of ' + item.tasks.length + ' tasks checked';
  button.disabled = count < item.tasks.length;
  button.textContent = done ? 'Reopen assignment' : 'Mark assignment complete';
  button.classList.toggle('primary', !done);
  button.classList.toggle('quiet', done);
}
function reopenAssignment(id: string) {
  delete state.assignments[id];
  for (const item of milestones) {
    if (item.requires.includes(id)) delete state.milestones[item.id];
  }
}
function updateSkill(item: Lesson, checked: boolean) {
  state.skills[item.id] = checked;
  save();
  const items = trackLessons(item.track);
  const total = items.filter(lesson => state.skills[lesson.id]).length;
  $('skills-' + item.track + '-count').textContent = total + ' / ' + items.length;
  $('skill-total').textContent = doneSkills() + ' / ' + lessons.length + ' checked';
}
function updateMilestone(id: string, checked: boolean) {
  state.milestones[id] = checked;
  save();
  $('portfolio-total').textContent = doneMilestones() + ' / ' + milestones.length + ' complete';
  const status = $('milestone-status-' + id);
  status.textContent = checked ? 'Complete' : 'Ready';
  status.parentElement?.classList.toggle('success', checked);
}
function updateSubject(select: HTMLSelectElement) {
  const titleField = $('review-title-field');
  const titleInput = $('review-title');
  const custom = select.value === 'custom';
  titleField.hidden = !custom;
  titleInput.disabled = !custom;
  titleInput.required = custom;
}
function reviewScores(form: HTMLFormElement) {
  const data = new FormData(form);
  return Object.fromEntries(criteria.map(item => [item.id, Number(data.get(item.id))]));
}
function updateRating(input: HTMLInputElement) {
  const selected = scale.find(level => level.value === Number(input.value));
  $('rating-' + input.name).textContent = selected?.name ?? 'Select a score';
  if (!input.form) return;
  const scores = reviewScores(input.form);
  $('review-average').textContent = Object.values(scores).every(Boolean) ? average(scores).toFixed(1) + ' / 5 average' : 'Rate all five criteria';
}
function resetRatings(form: HTMLFormElement) {
  form.reset();
  updateSubject($('review-subject'));
  for (const criterion of criteria) $('rating-' + criterion.id).textContent = 'Select a score';
  $('review-average').textContent = 'Rate all five criteria';
}
function saveReview(form: HTMLFormElement) {
  const scores = reviewScores(form);
  const known = reviewSubjects.find(item => item.id === $('review-subject').value);
  const title = known?.title ?? $('review-title').value.trim();
  if (!title) {
    $('review-title').setCustomValidity('Enter a title for your work.');
    $('review-title').reportValidity();
    return;
  }
  if (!Object.values(scores).every(value => Number.isInteger(value) && value >= 1 && value <= 5)) return;
  state.reviews.unshift({ title, scores, notes:$('reflection').value.trim(), date:new Date().toISOString() });
  const persisted = save();
  resetRatings(form);
  const history = $('history');
  history.innerHTML = reviewHistory();
  const newest = history.querySelector('details');
  if (newest) newest.open = true;
  if (persisted) announce('Assessment saved.');
}

required(document,'.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange', () => {
  view = currentView();
  menuOpen = false;
  render();
  window.scrollTo(0,0);
  main.focus({preventScroll:true});
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuOpen) setMenu(false, true);
});
document.addEventListener('click', event => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('[data-show-submission]')) {
    const submission=main.querySelector('#submission');
    if (submission) {
      submission.scrollIntoView({block:'start'});
      submission.querySelector('input')?.focus({preventScroll:true});
    }
  }
  const button = target.closest('button');
  if (button?.hasAttribute('data-studio-jump')) {
    const studioHeading = $('studio-tools-heading');
    studioHeading.focus({preventScroll:true});
    studioHeading.scrollIntoView({block:'start'});
  }
  if (button?.id === 'menu') setMenu(!menuOpen);
  const navLink = target.closest<HTMLAnchorElement>('.nav-link');
  if (menuOpen && navLink?.hash === location.hash) setMenu(false,true);
  if (button?.dataset.filter) {
    location.hash = button.dataset.filter;
  }
  if (button?.id === 'lesson-done') {
    const complete = !state.lessons[view.detail];
    state.lessons[view.detail] = complete;
    if (save()) announce(complete ? 'Lesson complete.' : 'Lesson reopened.');
    render();
    $('lesson-done').focus();
  }
  if (button?.id === 'assignment-done') {
    const item = assignmentById[view.detail];
    if (taskCount(item) < item.tasks.length) return;
    const complete = !state.assignments[item.id];
    if (complete) state.assignments[item.id] = true;
    else reopenAssignment(item.id);
    if (save()) announce(complete ? 'Assignment complete.' : 'Assignment reopened.');
    updateAssignment(item);
  }
});
document.addEventListener('change', event => {
  const input = event.target;
  if (input instanceof HTMLSelectElement && input.id === 'review-subject') {
    updateSubject(input);
    return;
  }
  if (!(input instanceof HTMLInputElement)) return;
  if (input.id.startsWith('task-')) {
    const item = assignmentById[view.detail];
    state.tasks[item.id] ??= {};
    state.tasks[item.id][input.id.slice(5)] = input.checked;
    if (!input.checked && state.assignments[item.id]) {
      reopenAssignment(item.id);
      if (save()) announce('Assignment reopened because a task was unchecked.');
    } else save();
    updateAssignment(item);
  }
  if (input.id.startsWith('skill-')) updateSkill(lessonById[input.id.slice(6)],input.checked);
  if (input.id.startsWith('milestone-')) updateMilestone(input.id.slice(10),input.checked);
  if (input.type === 'radio' && input.form?.id === 'review') updateRating(input);
});
document.addEventListener('input', event => {
  if (event.target instanceof HTMLInputElement && event.target.id === 'review-title') event.target.setCustomValidity('');
});
document.addEventListener('submit', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.id === 'assignment-notes') {
    state.notes[view.detail] = $('notes').value.trim();
    if (save()) announce('Field notes saved.');
  }
  if (form.id === 'review') saveReview(form);
});

prepareInstallation();
render();
