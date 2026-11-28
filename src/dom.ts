type SpecializedElement = {
  'assignment-done': HTMLButtonElement;
  'assignment-notes': HTMLFormElement;
  'audio': HTMLInputElement;
  'building-east': HTMLInputElement;
  'building-height': HTMLInputElement;
  'building-north': HTMLInputElement;
  'building-width': HTMLInputElement;
  'camera-exposure': HTMLInputElement;
  'camera-exposure-value': HTMLOutputElement;
  'camera-zoom': HTMLInputElement;
  'camera-zoom-value': HTMLOutputElement;
  'capture': HTMLDetailsElement;
  'capture-fallback': HTMLDetailsElement;
  'close-camera': HTMLButtonElement;
  'close-install-help': HTMLButtonElement;
  'coordinates': HTMLFormElement;
  'critique-demo': HTMLButtonElement;
  'critique-file': HTMLInputElement;
  'critique-intent': HTMLSelectElement;
  'critique-run': HTMLButtonElement;
  'edit-apply': HTMLButtonElement;
  'edit-file': HTMLInputElement;
  'edit-goal': HTMLSelectElement;
  'edit-recipe': HTMLTextAreaElement;
  'edit-reset': HTMLButtonElement;
  'export': HTMLButtonElement;
  'install-help': HTMLDialogElement;
  'lesson-done': HTMLButtonElement;
  'live-preview': HTMLVideoElement;
  'load-forecast': HTMLButtonElement;
  'load-terrain': HTMLButtonElement;
  'media-files': HTMLInputElement;
  'menu': HTMLButtonElement;
  'native-photo': HTMLInputElement;
  'native-video': HTMLInputElement;
  'notes': HTMLTextAreaElement;
  'open-app-browser': HTMLAnchorElement;
  'photo': HTMLButtonElement;
  'photo-note': HTMLTextAreaElement;
  'photo-save': HTMLButtonElement;
  'photo-title': HTMLInputElement;
  'photo-weekly': HTMLInputElement;
  'pin-lat': HTMLInputElement;
  'pin-lng': HTMLInputElement;
  'place-name': HTMLInputElement;
  'place-search': HTMLFormElement;
  'play-trim': HTMLButtonElement;
  'practice-aperture': HTMLSelectElement;
  'practice-color': HTMLImageElement;
  'practice-crop': HTMLImageElement;
  'practice-frame': HTMLInputElement;
  'practice-grid': HTMLSelectElement;
  'practice-iso': HTMLSelectElement;
  'practice-light': HTMLSelectElement;
  'practice-shutter': HTMLSelectElement;
  'practice-warm': HTMLInputElement;
  'preview': HTMLCanvasElement;
  'ratio': HTMLSelectElement;
  'record': HTMLButtonElement;
  'record-live-video': HTMLButtonElement;
  'reflection': HTMLTextAreaElement;
  'reset-camera-settings': HTMLButtonElement;
  'review': HTMLFormElement;
  'review-subject': HTMLSelectElement;
  'review-title': HTMLInputElement;
  'save-submission': HTMLButtonElement;
  'shoot-date': HTMLInputElement;
  'shot-collection': HTMLInputElement;
  'shot-form': HTMLFormElement;
  'shot-notes': HTMLTextAreaElement;
  'shot-title': HTMLInputElement;
  'showroom-next': HTMLButtonElement;
  'showroom-prev': HTMLButtonElement;
  'standalone-capture': HTMLAnchorElement;
  'sun-clock': HTMLOutputElement;
  'sun-time': HTMLInputElement;
  'take-live-photo': HTMLButtonElement;
  'terrain-bearing': HTMLInputElement;
  'terrain-view': HTMLCanvasElement;
  'trim-end': HTMLInputElement;
  'trim-start': HTMLInputElement;
};

type LookupKind<Id extends string> = Id extends keyof SpecializedElement
  ? SpecializedElement[Id]
  : Id extends `grade-${number}` ? HTMLInputElement
  : Id extends `value-${number}` ? HTMLOutputElement
  : HTMLElement;

export interface Lookup {
  <Id extends string>(id: Id): LookupKind<Id>;
}

export function required<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector);
  if (!node) throw new Error('Missing Fieldnotes element ' + selector);
  return node;
}

export function lookup(root: ParentNode): Lookup {
  return <Id extends string>(id: Id) => required<LookupKind<Id>>(root, '#' + id);
}

type ListenerEvent<Name extends string> = Name extends keyof HTMLElementEventMap
  ? HTMLElementEventMap[Name] : Event;

export interface Listen {
  <Name extends string>(target: EventTarget, name: Name, callback: (event: ListenerEvent<Name>) => void): void;
}

export function listenUntil(signal: AbortSignal): Listen {
  return (target, name, callback) => target.addEventListener(name, callback as EventListener, {signal});
}

export function canvasContext(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const context = canvas.getContext('2d', options);
  if (!context) throw new Error('The browser could not open a 2D canvas.');
  return context;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
