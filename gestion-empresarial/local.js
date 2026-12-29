/* Guardado local para la aplicación instalada: mismos nombres que usa app.js, con IndexedDB en este equipo. */
(function () {
const M = new Map(), oyen = new Set(), canal = window.BroadcastChannel ? new BroadcastChannel('ge') : null;
const abre = new Promise((ok, mal) => { const r = indexedDB.open('gestion-empresarial', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
const lee = abre.then(b => new Promise((ok, mal) => { const c = b.transaction('docs').objectStore('docs').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return ok(); M.set(x.key, x.value); x.continue(); }; c.onerror = () => mal(c.error); }));
const padre = k => k.slice(0, k.lastIndexOf('/'));
const foto = c => ({ docs: [...M].filter(([k]) => padre(k) === c).map(([k, v]) => ({ id: k.slice(c.length+1), data: () => v })) });
const avisa = ks => { const cs = new Set(ks.map(padre)); oyen.forEach(o => { if (cs.has(o.c)) o.f(foto(o.c)); }); };
// Todos los cambios de una llamada se guardan juntos o no se guarda ninguno
async function escribe(pares) { const b = await abre; await lee;
  await new Promise((ok, mal) => { const t = b.transaction('docs','readwrite'), s = t.objectStore('docs'); pares.forEach(([k, v]) => v === undefined ? s.delete(k) : s.put(v, k)); t.oncomplete = ok; t.onerror = t.onabort = () => mal(t.error || new Error('no hay espacio')); });
  aplica(pares); if (canal) canal.postMessage(pares); }
function aplica(pares) { pares.forEach(([k, v]) => v === undefined ? M.delete(k) : M.set(k, v)); avisa(pares.map(p => p[0])); }
if (canal) canal.onmessage = ev => lee.then(() => aplica(ev.data));
const db = {
  doc: k => ({ set: v => { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); return escribe([[k, v]]); }, delete: () => escribe([[k, undefined]]) }),
  collection: c => ({ onSnapshot: (f, mal) => { const o = { c, f }; let vivo = true; lee.then(() => { if (vivo) { oyen.add(o); f(foto(c)); } }, mal); return () => { vivo = false; oyen.delete(o); }; } })
};
const movil = matchMedia('(pointer:coarse)').matches;
async function save({ filename, data }) {
  const b = data instanceof Blob ? data : new Blob([data], { type: filename.endsWith('.csv') ? 'text/csv' : filename.endsWith('.json') ? 'application/json' : 'application/xml' });
  const a0 = new File([b], filename, { type: b.type });
  if (movil && navigator.canShare && navigator.canShare({ files: [a0] })) try { await navigator.share({ files: [a0], title: filename }); return { status: 'saved' }; } catch (x) { if (x.name === 'AbortError') throw { code: 'declined' }; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return { status: 'saved' };
}
window.claude = { use: async n => n === 'db' ? lee.then(() => db, () => null) : n === 'downloads' ? { save } : null };

let pide = null; const puesta = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
const boton = () => { const b = document.querySelector('#instalar'); if (b) b.hidden = !pide; };
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); pide = ev; boton(); });
addEventListener('appinstalled', () => { pide = null; boton(); });
const RUTA = /^empresas\/[\w.-]{1,60}(\/[a-zA-Z]{3,20}\/[\w.-]{1,60})?$/;
window.GE_LOCAL = {
  // Avisa si nunca hubo copia o si la última tiene más de 30 días
  vieja() { let f = ''; try { f = localStorage.getItem('ge-copia')||''; } catch (x) { /* sin almacenamiento */ } const d = f ? Math.floor((Date.now()-Date.parse(f))/864e5) : 0; return !f ? 'Todavía no tiene ninguna copia de sus datos' : d >= 30 ? `La última tiene ${d} días` : ''; },
  panel: () => `<h2>Copia de seguridad</h2><p>Sus datos se guardan solo en este equipo y en este navegador. Si borra los datos del navegador o cambia de equipo, los pierde. Descargue una copia con frecuencia y guárdela en un lugar privado, porque incluye sueldos y clientes.</p><div class="acc"><button class="pri" data-a="local" data-id="respalda">Descargar copia</button><button data-a="local" data-id="restaura">Restaurar una copia</button>${puesta ? '' : `<button id="instalar" data-a="local" data-id="instala" ${pide ? '' : 'hidden'}>Instalar la aplicación</button>`}</div>${puesta ? '' : '<p class="nota">En iPhone se instala desde Safari: Compartir y luego Agregar a inicio.</p>'}`,
  async respalda(aviso) { await lee; if (!M.size) return aviso('Todavía no hay empresas creadas. Los ejemplos no se guardan.', 1); const f = new Date().toISOString().slice(0,10); try { await save({ filename: `respaldo-gestion-empresarial-${f}.json`, data: JSON.stringify({ app: 'gestion-empresarial', version: 1, fecha: f, docs: Object.fromEntries(M) }) }); try { localStorage.setItem('ge-copia', f); } catch (x) { /* sin almacenamiento */ } aviso('Copia lista.'); } catch (x) { aviso('No se descargó la copia.', 1); } },
  restaura(aviso) { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.id = 'fcopia'; i.hidden = true; document.body.append(i);
    i.onchange = async () => { try { const c = JSON.parse(await i.files[0].text()), ks = Object.keys(c.docs||{}); if (c.app !== 'gestion-empresarial' || !ks.length || !ks.every(k => RUTA.test(k) && c.docs[k] && typeof c.docs[k] === 'object')) throw 0;
        const em = ks.filter(k => k.split('/').length === 2), ya = em.filter(k => M.has(k)); if (ya.length && !confirm(`Esta copia reemplaza los datos actuales de: ${ya.map(k => M.get(k).nombre).join(', ')}. ¿Continuar?`)) return;
        const viejos = [...M.keys()].filter(k => em.some(z => k === z || k.startsWith(z+'/')) && !(k in c.docs)); await escribe([...viejos.map(k => [k, undefined]), ...ks.map(k => [k, c.docs[k]])]); aviso(em.length === 1 ? 'Copia restaurada: 1 empresa.' : `Copia restaurada: ${em.length} empresas.`);
      } catch (x) { aviso('Ese archivo no es una copia válida de Gestión empresarial.', 1); } finally { i.remove(); } }; i.oncancel = () => i.remove(); i.click(); },
  async instala() { if (!pide) return; pide.prompt(); await pide.userChoice; pide = null; boton(); }
};
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
