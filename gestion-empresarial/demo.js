/* Empresa de ejemplo, ficticia. Se arma con las mismas reglas del núcleo, con fechas relativas a hoy. */
(function (root) {
const N = typeof module !== 'undefined' ? require('./nucleo.js') : root.N;
const TIPOS = { servicios: 'Servicios', produccion: 'Producción', ventas: 'Ventas', tienda: 'Tienda' };
function demo(tipo) {
  const H = N.hoy(), p0 = H.slice(0,7), M = i => N.masMes(p0, i), d = (i, x) => { const f = `${M(i)}-${N.pad(x,2)}`; return f > H ? H : f; }, y = +H.slice(0,4);
  const EMP = { servicios: ['Ceibo Asesores (ejemplo)', 9000, 9000], produccion: ['Maderas del Litoral (ejemplo)', 18000, 12000], ventas: ['Distribuidora Río Guayas (ejemplo)', 15000, 20000], tienda: ['Tienda La Esquina (ejemplo)', 6000, 9000] }[tipo];
  const D = N.nuevo({ id: 'demo-'+tipo, nombre: EMP[0], ruc: '0990000001001', dir: 'Guayaquil', tipo, estab: '001', pto: '001', obligado: true, inicio: M(-3)+'-01', saldoIni: EMP[1], cfg: { meta: EMP[2] } });
  const add = (c, ...xs) => D[c].push(...xs), set = (c, o) => { const i = D[c].findIndex(x => x.id === o.id); i < 0 ? D[c].push(o) : D[c][i] = o; };
  const P = (id,cod,nombre,t,precio,costo,stockIni,min,x) => add('productos',{id,cod,nombre,tipo:t,iva:15,precio,costo,costoIni:costo,stockIni,min,receta:[],mo:0,...x});
  const E = (id,nombre,cargo,area,sueldo,ingreso,x) => add('empleados',{id,nombre,ident:'090000000'+id.slice(1),cargo,area,sueldo,ingreso,decimosMensual:true,frMensual:true,rebaja:0,...x});
  const T = (rol, ...ns) => ns.forEach((nombre, i) => add('terceros',{id:(rol === 'cliente' ? 't' : 'q')+(i+1),nombre,ident:`09900000${rol === 'cliente' ? 1 : 2}${i+1}001`,rol}));
  add('terceros',{id:'t0',nombre:'CONSUMIDOR FINAL',ident:N.CF,rol:'cliente'});
  const comp = c => { const [x, ps] = N.comprar(D, c); ps.forEach(p => set('productos', p)); set('compras', x); return x; };
  const paga = (c, f) => c.pagos = [{ fecha: f, monto: N.totCompra(c).total }];
  const prod = (id,num,p,q,f) => { const [o, ps] = N.terminar(D, {id,num,p,q,estado:'proceso',inicio:f}, f); ps.forEach(x => set('productos', x)); set('ordenes', o); };
  let nv = 0;
  const vende = (cli, its, f, dias, cobro, x) => { nv++; let v = {id:'vt'+nv,num:'PE-'+N.pad(nv,4),fecha:f,cliente:cli,estado:'pedido',items:its.map(([p,q,pr]) => { const z = N.by(D,'productos',p); return {p,q,precio:pr||z.precio,iva:z.iva}; }),...x};
    v = N.facturar(D, v, f, dias); if (cobro) v.cobros = [{ fecha: cobro, monto: N.totales(v.items).total, ...(x && x.pago === 'efectivo' ? { medio: 'caja' } : {}) }]; set('ventas', v); return v; };
  const pide = (cli, its, x) => { nv++; add('ventas',{id:'vp'+nv,num:'PE-'+N.pad(nv,4),fecha:H,cliente:cli,estado:'pedido',items:its.map(([p,q]) => { const z = N.by(D,'productos',p); return {p,q,precio:z.precio,iva:z.iva}; }),...x}); };
  const gasto = (m, prov, cuenta, concepto, base, ret) => paga(comp({id:'g'+m+concepto,doc:'F-1'+(m+4)+D.compras.length,fecha:d(m,3),vence:d(m,8),prov,tipo:'gasto',cuenta,concepto,base,iva:15,ret,pagos:[]}), d(m,8));
  const cierraMes = nov => { for (let m = -3; m < 0; m++) { const n = N.aprobarNomina(D, M(m), m === -1 ? nov||{} : {}); n.pago = n.fecha; if (m < -1) n.pagoIess = d(m+1,14); set('nominas', n); }
    for (let m = -3; m < -1; m++) { const i = N.impuestos(D, M(m)); if (i.total > 0) set('pagosSRI', { ...i, fecha: d(m+1,10) }); } };
  const op = (id, cliente, its, etapa, vendedor, dias, nota) => add('oportunidades',{id,cliente,items:its.map(([p,q]) => { const z = N.by(D,'productos',p); return {p,q,precio:z.precio,iva:z.iva}; }),etapa,vendedor,cierre:N.mas(H,dias),nota});
  const rrhh = (cargo, area, e1, e2, curso) => {
    add('vacantes',{id:'v1',cargo,area,abierta:d(-1,10),estado:'abierta'});
    add('candidatos',{id:'c1',nombre:'Daniela Moreira',vacante:'v1',etapa:'Entrevista',puntaje:86,ident:'0900000011'},{id:'c2',nombre:'Kevin Suárez',vacante:'v1',etapa:'Postulado',puntaje:70,ident:'0900000012'},{id:'c3',nombre:'Rosa Intriago',vacante:'v1',etapa:'Oferta',puntaje:91,ident:'0900000013'});
    add('cursos',{id:'k1',nombre:curso,fecha:d(-2,18),horas:8,costo:0,inscritos:[e1,e2],completaron:[e1,e2]},{id:'k2',nombre:'Atención al cliente',fecha:N.mas(H,12),horas:12,costo:0,inscritos:[e1,'e1'],completaron:[]});
    add('evaluaciones',{id:'ev1',e:e1,periodo:M(-1),objetivos:92,competencias:85,nota:'Superó su meta del mes.'},{id:'ev2',e:e2,periodo:M(-1),objetivos:78,competencias:88,nota:'Mejorar los tiempos de entrega.'});
    add('ausencias',{id:'a1',e:e1,tipo:'Vacaciones',desde:N.mas(H,20),dias:7,estado:'aprobada'},{id:'a2',e:e2,tipo:'Permiso médico',desde:d(-1,14),dias:2,estado:'pendiente'}); };
  const pu = (...xs) => xs.forEach(([nombre,nivel,min,max],i) => add('puestos',{id:'pu'+i,nombre,nivel,min,max}));

  if (tipo === 'servicios') {
    pu(['Dirección','Directivo',1500,2600],['Consultoría','Profesional',900,1500],['Asistencia','Técnico',500,800]);
    E('e1','Verónica Lucas','Dirección','Dirección',1900,`${y-4}-02-01`); E('e2','Iván Cedeño','Consultoría','Proyectos',1200,`${y-2}-05-15`); E('e3','Karla Mendoza','Consultoría','Proyectos',1050,`${y-1}-03-01`,{decimosMensual:false}); E('e4','Luis Bajaña','Asistencia','Administración',560,M(-3)+'-01',{frMensual:false});
    P('s1','CON-01','Asesoría mensual','servicio',1450,0,0,0); P('s2','CON-02','Levantamiento de procesos','servicio',3800,0,0,0); P('s3','CON-03','Taller para equipos','servicio',620,0,0,0); P('s4','CON-04','Auditoría interna','servicio',2900,0,0,0);
    T('cliente','Hotel Malecón','Naviera del Golfo','Clínica San Eduardo','Agrícola Tres Ríos'); T('proveedor','Inmobiliaria Centro','Nube y Datos');
    const pr = (id,nombre,cliente,servicio,valor,horasPlan,ini,fin,hs) => add('proyectos',{id,nombre,cliente,servicio,valor,horasPlan,inicio:ini,fin,estado:'activo',horas:hs.map(([e,fecha,h,nota]) => ({e,fecha,h,nota}))});
    pr('pr1','Procesos de recepción','t1','s2',3800,120,d(-2,5),N.mas(H,15),[['e2',d(-2,12),28,'Entrevistas'],['e3',d(-2,20),24,'Mapas de proceso'],['e2',d(-1,10),30,'Rediseño']]);
    pr('pr2','Auditoría de compras','t2','s4',2900,80,d(-1,4),N.mas(H,-4),[['e3',d(-1,8),40,'Revisión de muestras'],['e2',d(-1,18),36,'Hallazgos'],['e1',d(-1,25),12,'Informe']]);
    pr('pr3','Manual de cargos','t4','s2',4200,130,d(0,1),N.mas(H,45),[['e3',d(0,2),10,'Diagnóstico']]);
    for (let m = -3; m < 0; m++) { gasto(m,'q1','5.3.01','Arriendo de oficina',480,10); gasto(m,'q2','5.3.05','Programas y nube',140,3);
      vende('t1',[['s1',1]],d(m,5),15,m < -1 ? d(m,22) : null,{vendedor:'e1'}); vende('t3',[['s1',1],['s3',2]],d(m,12),30,m < -1 ? d(m+1,8) : null,{vendedor:'e2'}); vende('t4',[['s1',1],['s3',1]],d(m,20),30,m < -2 ? d(m+1,22) : null,{vendedor:'e1'}); vende('t2',[['s1',1]],d(m,24),15,m < -1 ? d(m+1,5) : null,{vendedor:'e2'}); }
    vende('t1',[['s2',1,1900]],d(-1,15),30,null,{proyecto:'pr1',vendedor:'e2'}); if (H.slice(8) > '05') { vende('t1',[['s1',1]],d(0,4),15,null,{vendedor:'e1'}); vende('t3',[['s1',1],['s3',1]],d(0,5),30,null,{vendedor:'e2'}); } if (H.slice(8) > '16') { vende('t4',[['s1',1]],d(0,12),30,null,{vendedor:'e1'}); vende('t2',[['s1',1]],d(0,16),15,null,{vendedor:'e2'}); }
    cierraMes(); rrhh('Consultoría','Proyectos','e2','e3','Gestión de proyectos');
    pide('t3',[['s3',1]],{vendedor:'e2'});
    op('o1','t2',[['s2',1]],'Propuesta','e1',20,'Pidió cronograma'); op('o2','t3',[['s4',1]],'Contacto','e2',35,''); op('o3','t4',[['s3',3]],'Negociación','e1',9,'Revisa precio');
  }
  if (tipo === 'produccion') {
    pu(['Gerencia','Directivo',1500,2600],['Contabilidad','Profesional',800,1400],['Ventas','Técnico',550,1000],['Taller','Operativo',500,800]);
    E('e1','Lucía Andrade','Gerencia','Administración',2100,`${y-4}-02-01`); E('e2','Marco Villacís','Contabilidad','Financiero',1050,`${y-2}-05-15`,{decimosMensual:false}); E('e3','Paola Zambrano','Ventas','Ventas',720,`${y-2}-09-01`,{frMensual:false}); E('e4','Jorge Quimí','Taller','Producción',620,`${y-3}-03-10`,{decimosMensual:false}); E('e5','Andrés Pilay','Taller','Producción',540,M(-3)+'-01',{frMensual:false});
    P('i1','INS-01','Tablero MDF','insumo',0,28,60,20); P('i2','INS-02','Juego de herrajes','insumo',0,6.5,80,25); P('i3','INS-03','Barniz (litro)','insumo',0,9,60,10);
    P('p1','ESC-01','Escritorio ejecutivo','producto',340,95,14,6,{mo:32,receta:[{p:'i1',q:1.5},{p:'i2',q:1},{p:'i3',q:.5}]}); P('p2','LIB-01','Librero modular','producto',245,74,18,5,{mo:24,receta:[{p:'i1',q:1.2},{p:'i2',q:1},{p:'i3',q:.4}]}); P('p3','SIL-01','Silla ergonómica','producto',165,82,20,8); P('s1','SER-01','Instalación y armado','servicio',45,0,0,0);
    T('cliente','Oficinas Puerto Santa','Colegio Los Almendros','Clínica San Eduardo'); T('proveedor','Tableros del Pacífico','Herrajes Guayas','Inmobiliaria Centro');
    for (let m = -3; m < 0; m++) { gasto(m,'q3','5.3.01','Arriendo del taller',650,10);
      const c = comp({id:'m'+m,doc:'F-20'+(m+4),fecha:d(m,5),vence:N.mas(d(m,5),m === -1 ? 45 : 15),prov:'q1',tipo:'inventario',items:[{p:'i1',q:45,precio:28+(m+3)*.5},{p:'i2',q:25,precio:6.5}],iva:15,ret:2,pagos:[]}); if (m < -1) paga(c, c.vence);
      prod('o'+(m+4),'OP-000'+(m+4),'p1',24,d(m,12));
      vende('t1',[['p1',17-m],['s1',18]],d(m,14),30,m < -1 ? d(m+1,12) : null,{vendedor:'e3'}); vende('t2',[['p2',5],['p3',4],['s1',3]],d(m,20),15,m < -1 ? d(m+1,3) : null,{vendedor:'e3'}); vende('t3',[['p1',5-m],['p3',2]],d(m,26),30,m < -2 ? d(m+1,25) : null,{vendedor:'e1'}); }
    if (H.slice(8) > '10') vende('t3',[['p1',5],['p3',1],['s1',5]],d(0,9),30,null,{vendedor:'e3'}); if (H.slice(8) > '18') vende('t2',[['s1',8]],d(0,17),30,null,{vendedor:'e3'});
    cierraMes({e4:{h50:10}}); rrhh('Ventas','Ventas','e3','e4','Seguridad en taller');
    pide('t2',[['p1',2],['s1',2]],{vendedor:'e3'}); pide('t1',[['p2',18]],{vendedor:'e3'});
    add('ordenes',{id:'o4',num:'OP-0004',p:'p2',q:8,estado:'proceso',inicio:H},{id:'o5',num:'OP-0005',p:'p1',q:10,estado:'planificada',inicio:N.mas(H,3)},{id:'o6',num:'OP-0006',p:'p1',q:60,estado:'planificada',inicio:N.mas(H,8)});
    op('o1','t3',[['p1',6]],'Propuesta','e3',14,'');
  }
  if (tipo === 'ventas') {
    pu(['Gerencia','Directivo',1300,2400],['Ventas','Técnico',550,1000],['Bodega','Operativo',500,700]);
    E('e1','Fernando Icaza','Gerencia','Administración',1700,`${y-5}-01-10`); E('e2','Gabriela Tomalá','Ventas','Ventas',780,`${y-2}-04-01`); E('e3','Diego Plúas','Ventas','Ventas',720,`${y-1}-02-15`); E('e4','Mario Chóez','Bodega','Bodega',540,M(-3)+'-01',{frMensual:false});
    P('p1','PAP-01','Papel bond (caja)','producto',34,22,140,60); P('p2','TON-01','Tóner universal','producto',58,36,70,25); P('p3','LIM-01','Kit de limpieza','producto',26,15,90,40); P('p4','CAF-01','Café para oficina (caja)','producto',48,31,60,20,{iva:0}); P('p5','ARC-01','Archivador metálico','producto',165,108,18,6);
    T('cliente','Universidad del Sur','Banco Costero','Cooperativa Nueva Era','Constructora Daule','Colegio Los Almendros'); T('proveedor','Importadora Andes','Inmobiliaria Centro','Transportes Yaguachi');
    for (let m = -3; m < 0; m++) { gasto(m,'q2','5.3.01','Arriendo de bodega',700,10); gasto(m,'q3','5.3.03','Reparto a clientes',380,1);
      const c = comp({id:'m'+m,doc:'F-20'+(m+4),fecha:d(m,4),vence:N.mas(d(m,4),30),prov:'q1',tipo:'inventario',items:[{p:'p1',q:190,precio:22},{p:'p2',q:95,precio:36},{p:'p3',q:120,precio:15},{p:'p4',q:55,precio:31},{p:'p5',q:16,precio:108}],iva:15,ret:2,pagos:[]}); if (m < -1) paga(c, c.vence);
      vende('t1',[['p1',90],['p2',30]],d(m,8),30,m < -1 ? d(m+1,10) : null,{vendedor:'e2'}); vende('t2',[['p2',40],['p4',35],['p5',8]],d(m,13),30,m < -1 ? d(m+1,14) : null,{vendedor:'e2'}); vende('t3',[['p1',60],['p3',50]],d(m,18),15,m < -1 ? d(m+1,2) : null,{vendedor:'e3'}); vende('t4',[['p5',9],['p3',30]],d(m,23),30,m < -2 ? d(m+1,24) : null,{vendedor:'e3'}); vende('t5',[['p1',35],['p3',45],['p4',15]],d(m,26),15,m < -1 ? d(m+1,11) : null,{vendedor:'e3'}); }
    if (H.slice(8) > '05') vende('t1',[['p1',60],['p2',22],['p4',18]],d(0,5),30,null,{vendedor:'e2'}); if (H.slice(8) > '09') vende('t3',[['p1',30],['p3',35]],d(0,9),15,null,{vendedor:'e3'});
    cierraMes(); rrhh('Ventas','Ventas','e2','e3','Técnicas de negociación');
    op('o1','t2',[['p5',4],['p2',10]],'Negociación','e2',6,'Espera firma'); op('o2','t4',[['p1',40]],'Propuesta','e3',12,''); op('o3','t5',[['p3',30],['p4',10]],'Contacto','e3',25,'Llamar el lunes'); op('o4','t1',[['p2',30]],'Contacto','e2',30,''); op('o5','t3',[['p5',5]],'Propuesta','e2',18,'Comparan con otro proveedor');
    pide('t5',[['p1',20]],{vendedor:'e3'});
  }
  if (tipo === 'tienda') {
    pu(['Administración','Directivo',700,1200],['Caja','Operativo',500,650]);
    E('e1','Narcisa Bravo','Administración','Tienda',780,`${y-3}-06-01`); E('e2','Joel Mite','Caja','Tienda',510,M(-3)+'-01',{frMensual:false});
    const R = [['Arroz 5 kg',6.9,4.7,0],['Aceite 1 l',3.2,2.1,0],['Leche 1 l',1.15,.8,0],['Atún en lata',1.75,1.1,0],['Azúcar 2 kg',2.4,1.6,0],['Café molido',4.8,2.9,15],['Gaseosa 2 l',2.1,1.3,15],['Detergente 1 kg',3.9,2.4,15],['Jabón de tocador',1.1,.62,15],['Papel higiénico x12',5.6,3.5,15],['Galletas surtidas',2.3,1.35,15],['Shampoo',5.2,3.2,15]];
    R.forEach(([n,pr,c,iva],i) => P('p'+(i+1),'TI-'+N.pad(i+1,2),n,'producto',pr,c,170,35,{iva}));
    T('cliente','Comedor Doña Mery','Guardería Pasitos'); T('proveedor','Mayorista El Puerto','Inmobiliaria Centro');
    let z = 7; const az = n => (z = (z*1103515245+12345) % 2147483648, Math.floor(z/65536) % n);
    for (let m = -3; m < 1; m++) { if (m < 0) gasto(m,'q2','5.3.01','Arriendo del local',320,10);
      if (m > -3) { const c = comp({id:'m'+m,doc:'F-20'+(m+4),fecha:d(m,2),vence:N.mas(d(m,2),15),prov:'q1',tipo:'inventario',items:R.map((x,i) => ({p:'p'+(i+1),q:175,precio:x[2]})),iva:0,ret:2,pagos:[]}); if (c.vence <= H) paga(c, c.vence); }
      for (let k = 2; k <= 28; k += 1) { const f = `${M(m)}-${N.pad(k,2)}`; if (f > H) break; let ef = 0;
        for (let j = 0; j < 6; j++) { const st = N.stocks(D), its = {}; for (let q = 0; q < 9; q++) { const i = 'p'+(1+az(12)); its[i] = Math.min((its[i]||0)+1+az(2), 5); } const l = Object.entries(its).filter(([i,q]) => (st[i]||0) >= q+15); if (!l.length) continue;
          const pago = az(3) ? 'efectivo' : 'tarjeta'; while (N.totales(l.map(([p,q]) => ({q,precio:N.by(D,'productos',p).precio,iva:15}))).total > 50) l.pop(); const v = vende('t0',l,f,0,f,{pos:true,pago,vendedor:'e2'}); if (pago === 'efectivo') ef = N.r2(ef+v.cobros[0].monto); }
        if (ef && f < H) add('cierres',{id:'x'+f,fecha:f,esperado:ef,contado:ef}); } }
    for (let j = 0; j < 3 && +H.slice(8) > 28; j++) vende('t0',[['p'+(j+1),2],['p'+(j+6),1]],H,0,H,{pos:true,pago:j ? 'efectivo' : 'tarjeta',vendedor:'e2'});
    cierraMes(); rrhh('Caja','Tienda','e2','e1','Manejo de caja');
  }
  // Preferencias declaradas de algunos clientes
  [['t1','WhatsApp','Pide confirmar el pedido un día antes'],['t2','Correo','Necesita la orden de compra en la factura'],['t3','Llamada','Prefiere entregas por la mañana']].forEach(([i,canal,gusto]) => { const t = N.by(D,'terceros',i); if (t) Object.assign(t,{canal,gusto}); });
  return D;
}
demo.TIPOS = TIPOS;
if (typeof module !== 'undefined') module.exports = demo; else root.demo = demo;
})(this);
