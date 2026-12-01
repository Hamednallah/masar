import { Kind } from '../core/model';

/** 48 x 48 stroke pictograms, drawn like wayfinding signs. */
export const ICONS: Record<Kind, string> = {
  client: 'M15 6h18a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM21 37h6',
  svc: 'M24 5l16 9v20l-16 9-16-9V14zM8 14l16 9 16-9M24 23v20',
  db: 'M9 12c0-8 30-8 30 0v24c0 8-30 8-30 0zM9 12c0 8 30 8 30 0M9 24c0 8 30 8 30 0',
  cache: 'M27 4L10 27h12l-2 17 18-24H26z',
  queue: 'M7 12h34v8H7zM7 28h34v8H7zM15 12v8M15 28v8',
  log: 'M4 17h40v14H4zM14 17v14M24 17v14M34 17v14',
  worker: 'M24 16a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM24 5v7M24 36v7M5 24h7M36 24h7M11 11l5 5M32 32l5 5M37 11l-5 5M16 32l-5 5',
  lock: 'M11 21h26v21H11zM16 21v-6a8 8 0 0 1 16 0v6M24 29v6',
  doc: 'M12 5h16l9 9v29H12zM28 5v9h9M18 24h12M18 32h12',
  node: 'M7 8h34v13H7zM7 27h34v13H7zM14 14.5h.1M14 33.5h.1M22 14.5h12M22 33.5h12',
  pod: 'M24 5a19 19 0 1 0 0 38 19 19 0 0 0 0-38zM24 15l8 4.500v9L24 33l-8-4.500v-9z',
  lb: 'M24 43V27M24 27L9 11M24 27l15-16M24 27V7M9 11V5M39 11V5',
  flag: 'M13 44V5M13 7h22l-6 8 6 8H13',
  clock: 'M24 5a19 19 0 1 0 0 38 19 19 0 0 0 0-38zM24 13v11l8 6',
  bin: 'M9 13h30M13 13l3 30h16l3-30M19 13V7h10v6',
};
