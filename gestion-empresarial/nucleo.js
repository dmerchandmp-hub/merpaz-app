/* Núcleo de reglas: sin interfaz. La contabilidad y el inventario se derivan de los documentos,
   así un mismo dato nunca se digita dos veces. */
(function (root) {
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (a, f) => r2(a.reduce((t, x) => t + f(x), 0));
const COLS = ['empleados','puestos','vacantes','candidatos','cursos','evaluaciones','ausencias','nominas','beneficios',
  'productos','terceros','ventas','compras','ordenes','asientos','pagosSRI','proyectos','oportunidades','cierres'];

// Valores legales por año (Ecuador). Tabla: [desde, impuesto fracción básica, % excedente]
const LEY = {
  2026: { sbu: 482, tabla: [[0,0,0],[12208,0,5],[15549,167,10],[20188,631,12],[26700,1412,15],[35136,2678,20],[46575,4965,25],[62005,8823,30],[82679,15025,35],[109956,24572,37]] },
  2027: { sbu: 500, tabla: [[0,0,0],[12452,0,5],[15860,170,10],[20592,644,12],[27234,1441,15],[35839,2731,20],[47507,5065,25],[63246,9000,30],[84334,15326,35],[112157,25064,37]] }
};
const ley = a => LEY[a] || LEY[a < 2026 ? 2026 : 2027];
const CFG = { personal: 9.45, patronal: 11.15, ccc: 1, iva: 15, decimosIess: false, limiteCF: 50, cierre: '' };

const CTAS = {
  '1.1.00':'Caja',  '1.1.01':'Bancos','1.1.02':'Cuentas por cobrar clientes','1.1.03':'Inventario de productos','1.1.04':'Inventario de insumos',
  '1.1.05':'IVA en compras','1.2.01':'Muebles y equipos',
  '2.1.01':'Cuentas por pagar proveedores','2.1.02':'Sueldos por pagar','2.1.03':'IESS por pagar','2.1.04':'IVA en ventas',
  '2.1.05':'Retenciones por pagar','2.1.06':'Provisión de beneficios sociales','2.2.01':'Préstamos bancarios',
  '3.1.01':'Capital y aportes',
  '4.1.01':'Ventas de bienes','4.1.02':'Ventas de servicios','4.2.01':'Otros ingresos',
  '5.1.01':'Costo de ventas','5.2.01':'Sueldos y salarios','5.2.02':'Beneficios sociales y aporte patronal','5.2.03':'Capacitación',
  '5.3.01':'Arriendo y servicios básicos','5.3.02':'Publicidad y ventas','5.3.03':'Transporte','5.3.04':'Honorarios profesionales','5.3.05':'Otros gastos','5.3.06':'Gastos financieros',
  '5.9.01':'Mano de obra absorbida por producción'
};
const GASTOS = ['5.3.01','5.3.02','5.3.03','5.3.04','5.3.05','5.2.03','1.2.01'];
const pad = (n, l) => String(n).padStart(l, '0');
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1,2)}-${pad(d.getDate(),2)}`; };
const mas = (f, dias) => { const [a,m,d] = f.split('-').map(Number), x = new Date(a, m-1, d+dias); return `${x.getFullYear()}-${pad(x.getMonth()+1,2)}-${pad(x.getDate(),2)}`; };
const masMes = (p, n) => { const [a,m] = p.split('-').map(Number), x = new Date(a, m-1+n, 1); return `${x.getFullYear()}-${pad(x.getMonth()+1,2)}`; };
const finMes = p => { const [a,m] = p.split('-').map(Number); return `${p}-${pad(new Date(a,m,0).getDate(),2)}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nuevo = emp => Object.assign({ emp }, Object.fromEntries(COLS.map(c => [c, []])));
const by = (D, c, id) => D[c].find(x => x.id === id);
const cfg = D => Object.assign({}, CFG, D.emp.cfg);
class Regla extends Error {}
const exige = (ok, msg) => { if (!ok) throw new Regla(msg); };
const abierto = (D, f) => exige(!cfg(D).cierre || f > cfg(D).cierre, `El período está cerrado hasta el ${cfg(D).cierre}. Use una fecha posterior.`);

/* ---------- Nómina ---------- */
function irAnual(base, anio, rebaja) {
  const t = ley(anio).tabla.filter(x => base > x[0]).pop() || [0,0,0];
  return Math.max(0, r2(t[1] + (base - t[0]) * t[2] / 100 - (rebaja || 0)));
}
const activo = (e, p) => e.ingreso <= finMes(p) && (!e.salida || e.salida >= p + '-01');
function diasMes(e, p) {
  let d = 30;
  if (e.ingreso.slice(0,7) === p) d = Math.max(0, 31 - Math.min(30, +e.ingreso.slice(8)));
  if (e.salida && e.salida.slice(0,7) === p) d -= Math.max(0, 30 - Math.min(30, +e.salida.slice(8)));
  return Math.max(0, d);
}
function linea(e, nov, p, c) {
  const anio = +p.slice(0,4), P = ley(anio), n = Object.assign({ dias: diasMes(e,p), h50: 0, h100: 0, bono: 0, prestamo: 0 }, nov);
  const vh = e.sueldo / 240, sueldo = r2(e.sueldo * n.dias / 30), extras = r2(n.h50*vh*1.5 + n.h100*vh*2);
  const grav = r2(sueldo + extras + n.bono), d3 = r2(grav/12), d4 = r2(P.sbu/12*n.dias/30);
  const conFR = mas(e.ingreso, 365) <= finMes(p), fr = conFR ? r2(grav*.0833) : 0;
  const dMes = e.decimosMensual ? r2(d3+d4) : 0, sobreDec = c.decimosIess && anio >= 2027 ? dMes : 0;
  const iess = r2((grav+sobreDec)*c.personal/100), patronal = r2(grav*(c.patronal+c.ccc)/100 + sobreDec*c.patronal/100);
  const ir = r2(irAnual(e.sueldo*12*(1-c.personal/100), anio, e.rebaja)/12 * n.dias/30), vac = r2(grav/24);
  const frMes = e.frMensual ? fr : 0, frIess = r2(fr-frMes);
  const neto = r2(grav + dMes + frMes - iess - ir - n.prestamo);
  return { e: e.id, nombre: e.nombre, cargo: e.cargo, ...n, sueldo, extras, grav, d3, d4, fr, dMes, frMes, frIess, iess, patronal, ir, vac, neto,
    provision: r2((e.decimosMensual ? 0 : d3+d4) + vac), costo: r2(grav + d3 + d4 + fr + vac + patronal) };
}
function calcNomina(D, p, novedades) {
  const c = cfg(D);
  return D.empleados.filter(e => activo(e, p)).map(e => linea(e, (novedades||{})[e.id], p, c));
}
function aprobarNomina(D, p, novedades) {
  exige(!by(D,'nominas',p), 'La nómina de ese mes ya está aprobada.');
  abierto(D, finMes(p));
  const lineas = calcNomina(D, p, novedades);
  exige(lineas.length, 'No hay personal activo en ese mes.');
  exige(lineas.every(l => l.neto >= 0), 'Hay un empleado con neto negativo. Revise los descuentos.');
  return { id: p, fecha: finMes(p), lineas, pago: '', pagoIess: '' };
}
const iessNomina = n => sum(n.lineas, l => l.iess + l.patronal + l.frIess + l.prestamo);
const netoNomina = n => sum(n.lineas, l => l.neto);

/* ---------- Inventario ---------- */
function movs(D) {
  const m = [];
  D.productos.forEach(p => p.stockIni && m.push({ fecha: D.emp.inicio, p: p.id, q: p.stockIni, doc: 'Saldo inicial' }));
  D.compras.forEach(c => c.tipo === 'inventario' && c.items.forEach(i => m.push({ fecha: c.fecha, p: i.p, q: i.q, doc: 'Compra ' + c.doc })));
  D.ventas.forEach(v => { if (!v.factura) return; v.items.forEach(i => { if (i.tipo === 'servicio') return;
    m.push({ fecha: v.factura.fecha, p: i.p, q: -i.q, doc: 'Factura ' + v.factura.num });
    if (v.nc) m.push({ fecha: v.nc.fecha, p: i.p, q: i.q, doc: 'Nota de crédito ' + v.nc.num }); }); });
  D.ordenes.forEach(o => { if (o.estado !== 'terminada') return;
    m.push({ fecha: o.fin, p: o.p, q: o.q, doc: 'Producción ' + o.num });
    o.consumo.forEach(i => m.push({ fecha: o.fin, p: i.p, q: -i.q, doc: 'Consumo ' + o.num })); });
  return m.sort((a,b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
}
const stocks = D => movs(D).reduce((s, m) => (s[m.p] = Math.round(((s[m.p]||0)+m.q)*1e4)/1e4, s), {});
const stock = (D, id) => stocks(D)[id] || 0;
const promedio = (D, prod, q, costo) => { const s = Math.max(0, stock(D, prod.id)); return s+q ? (s*prod.costo + q*costo)/(s+q) : costo; };

/* ---------- Ventas y facturación ---------- */
function totales(items) {
  const base = sum(items, i => r2(i.q*i.precio)), g = {};
  items.forEach(i => g[i.iva] = r2((g[i.iva]||0) + r2(i.q*i.precio)));
  const iva = sum(Object.keys(g), k => r2(g[k]*k/100));
  return { base, iva, total: r2(base+iva), grupos: g };
}
function claveAcceso(fecha, tipo, ruc, serie, sec, cod, amb) {
  const [a,m,d] = fecha.split('-'), c = d+m+a+tipo+ruc+(amb||'1')+serie+pad(sec,9)+cod+'1';
  let f = 2, s = 0; for (let i = c.length-1; i >= 0; i--) { s += +c[i]*f; f = f === 7 ? 2 : f+1; }
  let v = 11 - s%11; if (v === 11) v = 0; if (v === 10) v = 1;
  return c + v;
}
const CF = '9999999999999';
const saldoVenta = v => !v.factura || v.nc ? 0 : r2(totales(v.items).total - sum(v.cobros||[], c => c.monto));
function secuencial(D, tipo) {
  const l = tipo === '04' ? D.ventas.filter(v => v.nc).map(v => v.nc.sec) : D.ventas.filter(v => v.factura).map(v => v.factura.sec);
  return Math.max(0, ...l) + 1;
}
function facturar(D, v, fecha, dias) {
  exige(!v.factura, 'Este pedido ya fue facturado.'); abierto(D, fecha);
  const cli = by(D,'terceros',v.cliente), t = totales(v.items), lim = cfg(D).limiteCF;
  exige(cli, 'El pedido no tiene cliente.');
  exige(cli.ident !== CF || t.total <= lim, `Una factura a consumidor final no puede superar USD ${lim}. Registre los datos del cliente.`);
  const st = stocks(D), pide = {};
  const items = v.items.map(i => { const p = by(D,'productos',i.p); if (p.tipo !== 'servicio') pide[p.id] = (pide[p.id]||0)+i.q; return { ...i, tipo: p.tipo, costo: p.tipo === 'servicio' ? 0 : p.costo }; });
  for (const k in pide) exige((st[k]||0) >= pide[k], `Falta stock de ${by(D,'productos',k).nombre}: hay ${st[k]||0} y se piden ${pide[k]}. Produzca o compre antes de facturar.`);
  const sec = secuencial(D), serie = D.emp.estab + D.emp.pto;
  return { ...v, items, estado: 'facturada', cobros: [], factura: { sec, num: `${D.emp.estab}-${D.emp.pto}-${pad(sec,9)}`, fecha, vence: mas(fecha, dias||0),
    clave: claveAcceso(fecha,'01',D.emp.ruc,serie,sec,pad(sec%1e8,8)) } };
}
// Devuelve [venta, productos con costo promedio actualizado]
function anular(D, v, fecha, motivo) {
  exige(v.factura && !v.nc, 'La factura no se puede anular.'); abierto(D, fecha);
  exige(fecha >= v.factura.fecha, 'La nota de crédito no puede ser anterior a la factura.');
  exige(!(v.cobros||[]).length, 'La factura tiene cobros. Primero elimine el cobro.');
  exige(by(D,'terceros',v.cliente).ident !== CF, 'Las facturas a consumidor final no se pueden anular.');
  const sec = secuencial(D,'04'), serie = D.emp.estab + D.emp.pto, prods = reponer(D, v.items.filter(i => i.tipo !== 'servicio'));
  return [{ ...v, estado: 'anulada', nc: { sec, num: `${D.emp.estab}-${D.emp.pto}-${pad(sec,9)}`, fecha, motivo, clave: claveAcceso(fecha,'04',D.emp.ruc,serie,sec,pad(sec%1e8,8)) } }, prods];
}
function reponer(D, items) {
  const s = stocks(D), out = {};
  items.forEach(i => { const p = out[i.p] || { ...by(D,'productos',i.p) }, q0 = Math.max(0, s[i.p]||0);
    p.costo = (q0*p.costo + i.q*i.costo)/(q0+i.q); s[i.p] = q0+i.q; out[i.p] = p; });
  return Object.values(out);
}
const xe = s => String(s).replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
const f2 = n => n.toFixed(2);
function xmlFactura(D, v) {
  const E = D.emp, c = by(D,'terceros',v.cliente), t = totales(v.items), F = v.factura, [a,m,d] = F.fecha.split('-');
  const tid = c.ident === CF ? '07' : c.ident.length === 13 ? '04' : c.ident.length === 10 ? '05' : '06', cod = k => ({0:'0',5:'5',15:'4'}[k]);
  const tag = (n, x) => `<${n}>${xe(x)}</${n}>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<factura id="comprobante" version="1.1.0">
<infoTributaria>${tag('ambiente','1')}${tag('tipoEmision','1')}${tag('razonSocial',E.nombre)}${tag('ruc',E.ruc)}${tag('claveAcceso',F.clave)}${tag('codDoc','01')}${tag('estab',E.estab)}${tag('ptoEmi',E.pto)}${tag('secuencial',pad(F.sec,9))}${tag('dirMatriz',E.dir||'Matriz')}</infoTributaria>
<infoFactura>${tag('fechaEmision',`${d}/${m}/${a}`)}${tag('obligadoContabilidad',E.obligado?'SI':'NO')}${tag('tipoIdentificacionComprador',tid)}${tag('razonSocialComprador',c.nombre)}${tag('identificacionComprador',c.ident)}${tag('totalSinImpuestos',f2(t.base))}${tag('totalDescuento','0.00')}<totalConImpuestos>${Object.keys(t.grupos).map(k => `<totalImpuesto>${tag('codigo','2')}${tag('codigoPorcentaje',cod(k))}${tag('baseImponible',f2(t.grupos[k]))}${tag('valor',f2(r2(t.grupos[k]*k/100)))}</totalImpuesto>`).join('')}</totalConImpuestos>${tag('propina','0.00')}${tag('importeTotal',f2(t.total))}${tag('moneda','DOLAR')}<pagos><pago>${tag('formaPago',{efectivo:'01',tarjeta:'19'}[v.pago]||'20')}${tag('total',f2(t.total))}</pago></pagos></infoFactura>
<detalles>${v.items.map(i => { const p = by(D,'productos',i.p), b = r2(i.q*i.precio); return `<detalle>${tag('codigoPrincipal',p.cod)}${tag('descripcion',p.nombre)}${tag('cantidad',f2(i.q))}${tag('precioUnitario',f2(i.precio))}${tag('descuento','0.00')}${tag('precioTotalSinImpuesto',f2(b))}<impuestos><impuesto>${tag('codigo','2')}${tag('codigoPorcentaje',cod(i.iva))}${tag('tarifa',i.iva)}${tag('baseImponible',f2(b))}${tag('valor',f2(r2(b*i.iva/100)))}</impuesto></impuestos></detalle>`; }).join('')}</detalles>
</factura>`;
}

/* ---------- Compras ---------- */
function totCompra(c) {
  const base = c.tipo === 'inventario' ? sum(c.items, i => r2(i.q*i.precio)) : r2(c.base), iva = r2(base*c.iva/100), ret = r2(base*c.ret/100);
  return { base, iva, ret, total: r2(base+iva-ret) };
}
const saldoCompra = c => r2(totCompra(c).total - sum(c.pagos||[], p => p.monto));
function comprar(D, c) {
  abierto(D, c.fecha); exige(totCompra(c).base > 0, 'La compra debe tener un valor mayor que cero.');
  return [{ pagos: [], ...c }, c.tipo === 'inventario' ? reponer(D, c.items.map(i => ({ p: i.p, q: i.q, costo: i.precio }))) : []];
}

/* ---------- Producción ---------- */
function necesidades(D, o) {
  const st = stocks(D), p = by(D,'productos',o.p);
  return (p.receta||[]).map(i => { const x = by(D,'productos',i.p), q = r2(i.q*o.q); return { p: i.p, nombre: x.nombre, q, hay: st[i.p]||0, falta: Math.max(0, r2(q-(st[i.p]||0))), costo: x.costo }; });
}
function terminar(D, o, fecha) {
  exige(o.estado !== 'terminada', 'La orden ya está terminada.'); abierto(D, fecha);
  const n = necesidades(D, o), f = n.filter(x => x.falta), p = by(D,'productos',o.p);
  exige(!f.length, 'Faltan insumos: ' + f.map(x => `${x.nombre} (${x.falta})`).join(', ') + '.');
  const consumo = n.map(x => ({ p: x.p, q: x.q, costo: x.costo })), mo = r2((p.mo||0)*o.q);
  const costo = (sum(consumo, x => x.q*x.costo) + mo)/o.q;
  return [{ ...o, estado: 'terminada', fin: fecha, consumo, moTotal: mo, costo }, reponer(D, [{ p: o.p, q: o.q, costo }])];
}

/* ---------- Contabilidad automática ---------- */
function asientos(D) {
  const A = [], add = (fecha, mod, ref, glosa, l) => { l = l.filter(x => r2(x[1]) || r2(x[2])).map(x => [x[0], r2(x[1]), r2(x[2])]); if (l.length) A.push({ fecha, mod, ref, glosa, l }); };
  const inv = id => (by(D,'productos',id)||{}).tipo === 'insumo' ? '1.1.04' : '1.1.03';
  const nom = id => (by(D,'terceros',id)||{}).nombre || '';
  const agr = xs => { const g = {}; xs.forEach(([k,v]) => g[k] = r2((g[k]||0)+v)); return Object.entries(g); };
  const ini = agr(D.productos.filter(p => p.stockIni).map(p => [inv(p.id), r2(p.stockIni*p.costoIni)])), b0 = D.emp.saldoIni||0;
  add(D.emp.inicio,'Apertura','AP-1','Saldos iniciales',[['1.1.01',b0,0],...ini.map(([k,v]) => [k,v,0]),['3.1.01',0,b0+sum(ini,x => x[1])]]);
  D.ventas.forEach(v => { if (!v.factura) return; const t = totales(v.items), F = v.factura;
    const ing = agr(v.items.map(i => [i.tipo === 'servicio' ? '4.1.02' : '4.1.01', r2(i.q*i.precio)]));
    const cos = agr(v.items.filter(i => i.tipo !== 'servicio').map(i => [inv(i.p), r2(i.q*i.costo)])), ct = sum(cos, x => x[1]);
    const L = [['1.1.02',t.total,0],...ing.map(([k,x]) => [k,0,x]),['2.1.04',0,t.iva],['5.1.01',ct,0],...cos.map(([k,x]) => [k,0,x])];
    add(F.fecha,'Facturación',F.num,'Factura a '+nom(v.cliente),L);
    (v.cobros||[]).forEach(c => add(c.fecha,'Tesorería','CO '+F.num,'Cobro a '+nom(v.cliente),[[c.medio === 'caja' ? '1.1.00' : '1.1.01',c.monto,0],['1.1.02',0,c.monto]]));
    if (v.nc) add(v.nc.fecha,'Facturación','NC '+v.nc.num,'Nota de crédito a '+nom(v.cliente),L.map(x => [x[0],x[2],x[1]])); });
  D.compras.forEach(c => { const t = totCompra(c);
    const d = c.tipo === 'inventario' ? agr(c.items.map(i => [inv(i.p), r2(i.q*i.precio)])) : [[c.cuenta,t.base]];
    add(c.fecha,'Compras',c.doc,(c.concepto ? c.concepto+', ' : 'Compra a ')+nom(c.prov),[...d.map(([k,x]) => [k,x,0]),['1.1.05',t.iva,0],['2.1.05',0,t.ret],['2.1.01',0,t.total]]);
    (c.pagos||[]).forEach(p => add(p.fecha,'Tesorería','PA '+c.doc,'Pago a '+nom(c.prov),[['2.1.01',p.monto,0],['1.1.01',0,p.monto]])); });
  D.nominas.forEach(n => { const s = k => sum(n.lineas, l => l[k]);
    add(n.fecha,'Nómina','NO '+n.id,'Nómina de '+n.id,[['5.2.01',s('grav'),0],['5.2.02',r2(s('costo')-s('grav')),0],['2.1.03',0,iessNomina(n)],['2.1.05',0,s('ir')],['2.1.06',0,s('provision')],['2.1.02',0,netoNomina(n)]]);
    if (n.pago) add(n.pago,'Tesorería','PS '+n.id,'Pago de sueldos '+n.id,[['2.1.02',netoNomina(n),0],['1.1.01',0,netoNomina(n)]]);
    if (n.pagoIess) add(n.pagoIess,'Tesorería','PI '+n.id,'Planilla IESS '+n.id,[['2.1.03',iessNomina(n),0],['1.1.01',0,iessNomina(n)]]); });
  D.beneficios.forEach(b => { add(b.fecha,'Tesorería','BE',b.concepto,[['2.1.06',b.bruto,0],['5.2.02',b.patronal,0],['2.1.03',0,r2(b.personal+b.patronal)],['1.1.01',0,r2(b.bruto-b.personal)]]);
    if (b.pagoIess) add(b.pagoIess,'Tesorería','PI BE','Aporte IESS de '+b.concepto,[['2.1.03',r2(b.personal+b.patronal),0],['1.1.01',0,r2(b.personal+b.patronal)]]); });
  D.ordenes.forEach(o => { if (o.estado !== 'terminada') return;
    const cs = agr(o.consumo.map(i => [inv(i.p), r2(i.q*i.costo)]));
    add(o.fin,'Producción',o.num,'Producción de '+(by(D,'productos',o.p)||{}).nombre,[[inv(o.p),r2(sum(cs,x => x[1])+o.moTotal),0],...cs.map(([k,x]) => [k,0,x]),['5.9.01',0,o.moTotal]]); });
  D.cierres.forEach(c => { const df = r2(c.contado-c.esperado); add(c.fecha,'Tesorería','CC','Cierre de caja y depósito',[['1.1.01',c.contado,0],['5.3.05',df < 0 ? -df : 0,0],['1.1.00',0,c.esperado],['4.2.01',0,df > 0 ? df : 0]]); });
  D.pagosSRI.forEach(p => add(p.fecha,'Tesorería','SRI '+p.id,'Impuestos de '+p.id,[['2.1.04',p.ivaV,0],['2.1.05',p.ret,0],['1.1.05',0,p.usado],['1.1.01',0,r2(p.ivaV-p.usado+p.ret)]]));
  D.asientos.forEach(a => add(a.fecha,'Manual',a.ref,a.glosa,a.l.map(x => [x.c,x.d||0,x.h||0])));
  return A.sort((a,b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
}
// saldos por cuenta (debe - haber) entre fechas
function saldos(D, desde, hasta) {
  const s = {}; asientos(D).forEach(a => { if ((!desde || a.fecha >= desde) && (!hasta || a.fecha <= hasta)) a.l.forEach(([c,d,h]) => { const x = s[c] = s[c] || { d: 0, h: 0 }; x.d = r2(x.d+d); x.h = r2(x.h+h); }); });
  Object.values(s).forEach(x => x.s = r2(x.d-x.h)); return s;
}
function resultado(D, desde, hasta) {
  const s = saldos(D, desde, hasta), t = p => -sum(Object.keys(s).filter(k => k.startsWith(p)), k => s[k].s);
  const ingresos = t('4'), costo = -t('5.1'), gastos = r2(-t('5') - costo);
  return { s, ingresos, costo, gastos, utilidad: r2(ingresos-costo-gastos) };
}

/* ---------- Tesorería e impuestos ---------- */
function impuestos(D, p) {
  const en = f => f && f.slice(0,7) === p;
  const ivaV = r2(sum(D.ventas.filter(v => v.factura && en(v.factura.fecha)), v => totales(v.items).iva) - sum(D.ventas.filter(v => v.nc && en(v.nc.fecha)), v => totales(v.items).iva));
  const cs = D.compras.filter(c => c.fecha.slice(0,7) <= p);
  const credito = r2(sum(cs, c => totCompra(c).iva) - sum(D.pagosSRI.filter(x => x.id < p), x => x.usado));
  const ret = r2(sum(cs.filter(c => en(c.fecha)), c => totCompra(c).ret) + sum(D.nominas.filter(n => n.id === p), n => sum(n.lineas, l => l.ir)));
  const usado = Math.max(0, Math.min(credito, ivaV));
  return { id: p, ivaV, credito, usado, ret, total: r2(ivaV-usado+ret) };
}
const venceSRI = (D, p) => { const n = +D.emp.ruc[8]; return `${masMes(p,1)}-${pad(n ? 8+2*n : 28, 2)}`; };
function pendientes(D) {
  const L = [], H = hoy();
  D.compras.forEach(c => { const s = saldoCompra(c); if (s > 0) L.push({ k: 'compra', id: c.id, que: (by(D,'terceros',c.prov)||{}).nombre+', '+c.doc, tipo: 'Proveedor', vence: c.vence, monto: s }); });
  D.nominas.forEach(n => { if (!n.pago) L.push({ k: 'sueldos', id: n.id, que: 'Sueldos de '+n.id, tipo: 'Nómina', vence: n.fecha, monto: netoNomina(n) });
    if (!n.pagoIess) L.push({ k: 'iess', id: n.id, que: 'Planilla IESS de '+n.id, tipo: 'IESS', vence: masMes(n.id,1)+'-15', monto: iessNomina(n) }); });
  D.beneficios.forEach(b => { if (!b.pagoIess && b.personal+b.patronal > 0) L.push({ k: 'iessBen', id: b.id, que: 'Aporte IESS de '+b.concepto, tipo: 'IESS', vence: masMes(b.fecha.slice(0,7),1)+'-15', monto: r2(b.personal+b.patronal) }); });
  for (let p = D.emp.inicio.slice(0,7); p < H.slice(0,7); p = masMes(p,1)) if (!by(D,'pagosSRI',p)) { const i = impuestos(D,p); if (i.total > 0) L.push({ k: 'sri', id: p, que: 'IVA y retenciones de '+p, tipo: 'SRI', vence: venceSRI(D,p), monto: i.total }); }
  return L.sort((a,b) => a.vence < b.vence ? -1 : 1);
}
const porCobrar = D => D.ventas.filter(v => saldoVenta(v) > 0).map(v => ({ id: v.id, que: (by(D,'terceros',v.cliente)||{}).nombre, num: v.factura.num, vence: v.factura.vence, monto: saldoVenta(v) })).sort((a,b) => a.vence < b.vence ? -1 : 1);
const caja = D => (saldos(D)['1.1.00'] || { s: 0 }).s;
const banco = (D, f) => (saldos(D, null, f)['1.1.01'] || { s: 0 }).s;
// sim: { ventas: nuevas ventas al mes, margen: 0 a 1, retraso: días que tardan de más los clientes }
function flujo(D, semanas, sim) {
  sim = Object.assign({ ventas: 0, margen: 0, retraso: 0 }, sim);
  const H = hoy(), W = Array.from({ length: semanas }, (_, i) => ({ de: mas(H, i*7), entra: 0, sale: 0 }));
  const pon = (f, k, v) => { let i = Math.floor((Date.parse(f)-Date.parse(H))/6048e5); if (i < 0) i = 0; if (i < semanas) W[i][k] = r2(W[i][k]+v); };
  porCobrar(D).forEach(x => pon(mas(x.vence < H ? H : x.vence, sim.retraso),'entra',x.monto)); pendientes(D).forEach(x => pon(x.vence,'sale',x.monto));
  const u = D.nominas.map(n => n.id).sort().pop();
  if (u) for (let p = masMes(u,1); finMes(p) <= mas(H, semanas*7); p = masMes(p,1)) if (finMes(p) >= H) { const l = calcNomina(D,p); pon(finMes(p),'sale',sum(l, x => x.neto)); }
  W.forEach(w => w.entra = r2(w.entra + sim.ventas*sim.margen*12/52));
  let s = r2(banco(D)+caja(D)); W.forEach(w => w.saldo = s = r2(s+w.entra-w.sale)); return W;
}
// Ingresos, egresos y utilidad por mes, en una sola pasada
function mensual(D, n) {
  const p0 = hoy().slice(0,7), M = Array.from({ length: n }, (_, i) => ({ p: masMes(p0, i-n+1), ing: 0, egr: 0 }));
  asientos(D).forEach(a => { const m = M.find(x => x.p === a.fecha.slice(0,7)); if (m) a.l.forEach(([c,d,h]) => { if (c[0] === '4') m.ing = r2(m.ing+h-d); if (c[0] === '5') m.egr = r2(m.egr+d-h); }); });
  return M.filter(m => m.p >= D.emp.inicio.slice(0,7));
}
/* ---------- Proyectos de servicio ---------- */
function proyecto(D, p) {
  const horas = sum(p.horas, h => h.h);
  const costo = sum(p.horas, h => { const e = by(D,'empleados',h.e); return e ? h.h*linea(e, { dias: 30 }, h.fecha.slice(0,7), cfg(D)).costo/160 : 0; });
  const fact = sum(D.ventas.filter(v => v.proyecto === p.id && !v.nc), v => totales(v.items).base);
  return { horas, costo, fact, avance: p.horasPlan ? horas/p.horasPlan : 0, margen: r2(p.valor-costo), porFacturar: r2(p.valor-fact) };
}
const ventasMes = (D, p, vend) => sum(D.ventas.filter(v => v.factura && !v.nc && v.factura.fecha.slice(0,7) === p && (!vend || v.vendedor === vend)), v => totales(v.items).base);
/* ---------- Preferencias de un cliente, según lo que ha comprado y pagado ---------- */
function perfil(D, id) {
  const vs = D.ventas.filter(v => v.cliente === id && v.factura && !v.nc).sort((a,b) => a.factura.fecha < b.factura.fecha ? -1 : 1), g = {}, med = {};
  vs.forEach(v => { v.items.forEach(i => { const x = g[i.p] = g[i.p] || { p: i.p, q: 0, veces: 0, monto: 0 }; x.q = r2(x.q+i.q); x.veces++; x.monto = r2(x.monto+i.q*i.precio); }); if (v.pago) med[v.pago] = (med[v.pago]||0)+1; });
  const dias = [...new Set(vs.map(v => v.factura.fecha))], dif = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/864e5), total = sum(vs, v => totales(v.items).base);
  const cada = dias.length > 2 ? Math.round(dif(dias[0], dias[dias.length-1])/(dias.length-1)) : null, ultima = dias[dias.length-1] || '';
  const pag = vs.filter(v => !v.pos && (v.cobros||[]).length && saldoVenta(v) <= 0).map(v => Math.max(0, dif(v.factura.vence, v.cobros[v.cobros.length-1].fecha)));
  const pago = Object.entries(med).sort((a,b) => b[1]-a[1])[0];
  return { n: vs.length, total, ticket: vs.length ? r2(total/vs.length) : 0, ultima, cada, proxima: cada && ultima ? mas(ultima, cada) : '', favoritos: Object.values(g).sort((a,b) => b.veces-a.veces || b.monto-a.monto).slice(0,5), pago: pago ? pago[0] : '', facturasPagadas: pag.length, atraso: pag.length ? Math.round(pag.reduce((a,b) => a+b,0)/pag.length) : null };
}
// Quince días por año cumplido y uno más por cada año desde el sexto
function vacaciones(D, x, H) { const [a,m,d] = x.ingreso.split('-').map(Number), h = H.split('-').map(Number), y = Math.max(0, h[0]-a-((h[1] < m || (h[1] === m && h[2] < d)) ? 1 : 0)), g = 15*y + Math.max(0, y-5)*(y+1-5)/2, t = sum(D.ausencias.filter(z => z.e === x.id && z.tipo === 'Vacaciones' && z.estado === 'aprobada'), z => z.dias); return { y, g, t, s: r2(g-t) }; }
const N = { vacaciones, perfil, r2, mensual, proyecto, ventasMes, caja, sum, COLS, LEY, ley, CFG, CTAS, GASTOS, CF, pad, hoy, mas, masMes, finMes, uid, nuevo, by, cfg, Regla, exige, abierto, irAnual, linea, calcNomina, aprobarNomina, iessNomina, netoNomina, movs, stocks, stock, promedio, reponer, totales, claveAcceso, saldoVenta, facturar, anular, xmlFactura, totCompra, saldoCompra, comprar, necesidades, terminar, asientos, saldos, resultado, impuestos, pendientes, porCobrar, banco, flujo };
if (typeof module !== 'undefined') module.exports = N; else root.N = N;
})(this);
