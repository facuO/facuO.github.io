// PymeSim: the rules. No DOM in this file, so the same code runs in a test.
"use strict";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const TEMPORADA = [0.9, 0.93, 1, 1, 1, 1.02, 1.04, 1, 1, 1.03, 1.05, 1.12];
// Rates read from public figures in December 2026 (INDEC, ARCA, MAV, Mercado Libre). The rest is invented for the game.
const TASAS = { inflacion: 0.02, descubierto: 0.05, recargoFiscal: 0.0275, comisionML: 0.1435 };
const DIAS = 20;                                            // working days in a month
const EMPRESAS = {
  trebol: { nombre: "Distribuidora El Trébol", corto: "EL TRÉBOL", rubro: "Mayorista de limpieza", dificil: "DIFÍCIL", unidad: "bultos",
    about: "Comprás lavandina, detergente y papel por pallet y les vendés a almacenes y autoservicios. Margen fino, mucho volumen y casi todo fiado.",
    personas: 6, D: 1000, costo: 20000, margen: 0.40, sueldo: 630000, alquiler: 900000, capPer: 200, caja: 4000000, fabrica: false },
  serrana: { nombre: "Dulces La Serrana", corto: "LA SERRANA", rubro: "Fábrica de dulces", dificil: "MÁS DIFÍCIL", unidad: "cajas",
    about: "Hacés dulce de leche y mermeladas en las sierras. Mejor margen, pero dependés de la planta, de la gente y de que no falte un insumo.",
    personas: 8, D: 600, costo: 24000, margen: 0.87, sueldo: 760000, alquiler: 2500000, capPer: 82, caja: 4000000, fabrica: true }
};
// The six people who are there all year. What you do to them comes back.
const GENTE = {
  tito: { nombre: "Tito Aguirre", rol: "Tu encargado", que: "Tu mano derecha. Abre el galpón, conoce a cada cliente y resuelve lo que le delegues, a su manera.", color: "#1f7a4d" },
  marta: { nombre: "Marta Sosa", rol: "Tu contadora", que: "Te dice lo que no querés escuchar sobre ARCA, los sueldos y la caja. Si la escuchás, los papeles se ordenan solos.", color: "#8a4fbf" },
  walter: { nombre: "Walter Díaz", rol: "El delegado", que: "Habla por la gente del galpón. Si está con vos hay paz. Si no, hay asamblea.", color: "#c23b22" },
  paula: { nombre: "Paula Rey", rol: "Tu oficial del banco", que: "Decide cuánto descubierto tenés y si te atiende el teléfono el día que no llegás.", color: "#16233b" },
  ernesto: { nombre: "Don Ernesto Paz", rol: "Tu cliente más grande", que: "Te compra una de cada cuatro ventas. Lo sabe, y negocia como quien lo sabe.", color: "#f0b429" },
  sergio: { nombre: "Sergio Luna", rol: "El vendedor de tu proveedor", que: "De él depende que haya mercadería cuando falta y a qué precio te llega.", color: "#2f6fa8" }
};
const ORIGENES = {
  heredada: { t: "La heredaste de tu viejo", mas: "Clientes de toda la vida", menos: "El equipo te compara con él", f: s => { s.clientes += 8; s.equipo -= 8; s.gente.ernesto += 10; s.gente.tito -= 8; } },
  vendedor: { t: "Venías de vender en la calle", mas: "Conocés a cada cliente", menos: "Los papeles, flojos", f: s => { s.clientes += 6; s.gente.ernesto += 6; s.regla -= 14; s.gente.marta -= 10; } },
  contador: { t: "Sos de los números", mas: "Todo en regla y más caja", menos: "Los clientes no te conocen", f: s => { s.regla += 12; s.caja *= 1.2; s.gente.paula += 12; s.clientes -= 9; } },
  indemnizacion: { t: "La armaste con tu indemnización", mas: "El equipo te banca", menos: "Arrancás con menos caja", f: s => { s.equipo += 10; s.gente.walter += 12; s.caja *= 0.75; } }
};
const PROMESAS = {
  nadie: { t: "No echo a nadie", que: "Llegar a diciembre con la misma cantidad de gente, o más.", ok: s => s.personas >= s.personas0 },
  sueldos: { t: "Sueldos al día todo el año", que: "Ni un mes pagando tarde, ni un aguinaldo pateado.", ok: s => !s.flags.sueldoTarde },
  banco: { t: "Termino sin deberle al banco", que: "Cero descubierto y ningún crédito abierto en diciembre.", ok: s => s.deuda < 1000 && !s.cuotas.some(c => c.banco) },
  blanco: { t: "Todo en blanco", que: "Nunca comprar sin factura y terminar con los papeles en orden.", ok: s => !s.flags.negro && s.regla >= 65 },
  crecer: { t: "Más clientes que hoy", que: "Terminar el año con más clientes contentos que al empezar.", ok: s => s.clientes > s.clientes0 }
};

function rand(s) { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const W = s => s.personas * s.sueldo;                      // the monthly wage bill, the yardstick for most costs
function pagar(s, x) { s.caja -= x; s.gastoMes += x; }
function mover(s, k, d) { s[k] = clamp(Math.round(s[k] + d), 0, 100); }
function rel(s, k, d) { s.gente[k] = clamp(Math.round(s.gente[k] + d), 0, 100); }
function luego(s, meses, cosa) { s.pend.push(Object.assign({ en: meses }, cosa)); }
function durante(s, meses, cosa) { s.mods.push(Object.assign({ meses }, cosa)); }
const mult = (s, k) => s.mods.reduce((m, x) => m * (x[k] || 1), 1);
const limite = s => W(s) * (1.4 + s.gente.paula / 45);

function valor(s) { return s.caja + s.stock * s.costo + s.aCobrar - s.deuda - s.cuotas.reduce((t, c) => t + c.n * c.cap, 0) - s.pend.reduce((t, p) => t + (p.debe || 0), 0); }
function indice(s) { return Math.round(valor(s) / s.ipc / s.valor0 * 1000) / 10; }
function demandaEsperada(s) { return s.D * (0.75 * (0.55 + 0.6 * s.clientes / 100) + 0.25 * Math.min(1.2, s.gente.ernesto / 58)) * TEMPORADA[Math.min(s.mes, 11)] * mult(s, "dem"); }
function capacidad(s) { return s.personas * s.capPer * (0.8 + 0.2 * Math.min(1.15, s.equipo / 70)) * (0.96 + s.gente.tito / 1500) * mult(s, "cap"); }
function compra(s, f) { const q = Math.max(0, demandaEsperada(s) * f - s.stock) * (s.gente.sergio < 25 ? 0.8 : 1); return s.fabrica ? Math.min(q, capacidad(s)) : q; }
function plata(x) { if (Math.abs(x) < 500) return "$0"; const a = Math.abs(x), t = a >= 1e6 ? (a / 1e6).toLocaleString("es-AR", { maximumFractionDigits: a >= 1e7 ? 0 : 1 }) + " M" : Math.round(a / 1000).toLocaleString("es-AR") + " mil"; return (x < 0 ? "−$" : "$") + t; }
function num(x) { return Math.round(x).toLocaleString("es-AR"); }

// ---- the problems. `d` is the days an option takes; `tags` is what it visibly moves (cl clientes, eq equipo, re en regla, or a person).
// An option with no tags is one whose price you find out later. `buena` is what a sensible owner would do; `vence` is what happens if nobody decides.
const CARTAS = {
  aguinaldo: { quien: "marta", lugar: "oficina", plazo: 0, buena: 0, titulo: "Llegó el aguinaldo", texto: s => "Este mes se paga medio sueldo más a cada persona. Son " + plata(W(s) / 2) + ".",
    op: [
      { t: "Pagarlo entero y en fecha", d: 1, c: s => W(s) / 2, tags: "eq+ walter+", f: s => { pagar(s, W(s) / 2); mover(s, "equipo", 4); rel(s, "walter", 5); return "Pagaste en fecha. En el galpón se nota."; } },
      { t: "Pagarlo en dos partes", d: 2, c: s => W(s) / 4, tags: "eq- walter-", f: s => { pagar(s, W(s) / 4); luego(s, 1, { caja: -W(s) / 4, debe: W(s) / 4, msg: "Pagaste la segunda mitad del aguinaldo." }); mover(s, "equipo", -6); rel(s, "walter", -6); s.flags.sueldoTarde = 1; return "La mitad ahora y la otra el mes que viene. Nadie festejó."; } },
      { t: "Decir que este mes no se puede", d: 1, tags: "eq--- walter--- re-", f: s => { luego(s, 2, { caja: -W(s) / 2 * 1.1, debe: W(s) / 2, msg: "Tuviste que pagar el aguinaldo atrasado, con intereses." }); mover(s, "equipo", -18); mover(s, "regla", -8); rel(s, "walter", -20); s.flags.sueldoTarde = 1; s.flags.conflicto = 1; return "Lo pateaste. Walter ya está juntando firmas."; } } ],
    vence: 2 },
  paritaria: { quien: "walter", lugar: "galpon", plazo: 1, buena: 0, titulo: "Cerró la paritaria: 12%", texto: s => "El gremio firmó 12% de aumento. Hoy pagás " + plata(W(s)) + " de sueldos por mes. Walter quiere saber cuándo.",
    op: [
      { t: "Dar el 12% desde este mes", d: 1, tags: "eq++ walter++", f: s => { s.sueldo *= 1.12; mover(s, "equipo", 6); rel(s, "walter", 8); return "Aumento completo. La gente lo agradece y los costos lo sienten."; } },
      { t: "Sentarte a negociar dos tramos", d: 4, tags: "eq- walter-", f: s => { s.sueldo *= 1.06; luego(s, 2, { sueldo: 1.0566, msg: "Entró el segundo tramo del aumento de sueldos." }); mover(s, "equipo", -2); rel(s, "walter", -3); return "Seis ahora y seis en dos meses. Lo aceptaron sin entusiasmo."; } },
      { t: "«Ahora no hay plata»", d: 1, tags: "eq--- walter---", f: s => { mover(s, "equipo", -14); rel(s, "walter", -18); s.flags.conflicto = 1; luego(s, 1, { carta: "asamblea" }); return "No diste aumento. El ambiente quedó espeso."; } } ],
    vence: 2 },
  asamblea: { quien: "walter", lugar: "galpon", plazo: 0, buena: 0, vuelve: 1, titulo: "Walter paró el galpón", texto: () => "Asamblea en horario de trabajo por el aumento que no diste. Hay camiones esperando en la puerta.",
    op: [
      { t: "Dar el aumento que pedían", d: 2, tags: "eq+ walter+", f: s => { s.sueldo *= 1.12; mover(s, "equipo", 5); rel(s, "walter", 6); s.flags.conflicto = 0; return "Aflojaste. Volvieron a trabajar a la hora."; } },
      { t: "Ofrecer un bono y seguir hablando", d: 5, c: s => W(s) * 0.15, tags: "walter+", f: s => { pagar(s, W(s) * 0.15); rel(s, "walter", 3); luego(s, 2, { carta: "paritaria" }); return "Compraste dos meses de paz. El tema vuelve."; } },
      { t: "Descontar las horas de paro", d: 1, tags: "eq--- walter--- !Puede_escalar", f: s => { mover(s, "equipo", -15); rel(s, "walter", -20); durante(s, 2, { cap: 0.7 }); return "Descontaste. Trabajan a reglamento: durante dos meses sale todo más lento."; } } ],
    vence: 2 },
  cbu: { quien: "sergio", lugar: "oficina", plazo: 0, buena: 1, titulo: "«Cambiamos de cuenta bancaria»", texto: s => "Llega un correo con el logo de tu proveedor: desde hoy, todos los pagos van a un CBU nuevo. Justo vence una factura de " + plata(W(s) * 0.6) + ".",
    op: [
      { t: "Pagar al CBU nuevo, como piden", d: 1, c: s => W(s) * 0.6, tags: "", f: s => { pagar(s, W(s) * 0.6); rel(s, "sergio", -4); return "Transferiste. A los tres días Sergio te reclama la factura: el correo era trucho y esa plata no vuelve."; } },
      { t: "Llamar a Sergio antes de pagar", d: 2, tags: "", f: s => { s.flags.cbuOk = 1; mover(s, "regla", 2); rel(s, "sergio", 3); return "Lo llamaste. Nunca cambiaron de cuenta. Te ahorraste un disgusto por dos minutos de teléfono."; } },
      { t: "Dejar ese pago para más adelante", d: 0, tags: "sergio-", f: s => { rel(s, "sergio", -6); pagar(s, W(s) * 0.03); return "No pagaste nada. El proveedor de verdad te cobró intereses por la demora."; } } ],
    vence: 0 },
  cheque: { quien: "paula", lugar: "banco", plazo: 1, buena: 2, titulo: "Volvió un cheque rechazado", texto: s => "Un cliente te pagó con un cheque de " + plata(W(s) * 0.5) + " y volvió sin fondos.",
    op: [
      { t: "Ir a verlo y cortarle el fiado", d: 4, tags: "cl-", f: s => { s.aCobrar -= W(s) * 0.5; luego(s, 1, { caja: W(s) * 0.3, msg: "El cliente del cheque rechazado pagó una parte y no volvió a comprar." }); mover(s, "clientes", -4); return "Le cortaste la cuenta corriente. Algo vas a recuperar."; } },
      { t: "Arreglar tres cuotas por teléfono", d: 1, tags: "", f: s => { s.aCobrar -= W(s) * 0.5; const paga = rand(s) < 0.6; for (let i = 1; i <= 3; i++) luego(s, i, paga || i === 1 ? { caja: W(s) * 0.5 / 3, msg: "Entró una cuota del cheque rechazado." } : i === 2 ? { clientes: -1, msg: "El del cheque rechazado dejó de pagar las cuotas." } : {}); return "Le diste aire. Ahora depende de él."; } },
      { t: "Pasárselo al abogado", d: 2, c: s => W(s) * 0.05, tags: "cl-", f: s => { s.aCobrar -= W(s) * 0.5; pagar(s, W(s) * 0.05); luego(s, 4, { caja: W(s) * 0.4, msg: "El abogado cobró el cheque rechazado, menos sus honorarios." }); mover(s, "clientes", -2); return "Va por la vía legal. Es lento, pero suele cobrarse."; } } ],
    vence: s => { s.aCobrar -= W(s) * 0.5; return "El cheque rechazado quedó en un cajón. Esa plata ya no se cobra."; } },
  renuncia: { quien: "tito", lugar: "galpon", plazo: 0, buena: 0, titulo: "«Me ofrecieron otro trabajo»", texto: () => "Tito tiene una oferta 15% arriba en la competencia. Te lo dice de frente, antes de contestarles.",
    op: [
      { t: "Igualarle la oferta", d: 1, tags: "tito++", f: s => { s.sueldo *= 1 + 0.15 / s.personas; rel(s, "tito", 12); mover(s, "equipo", 2); return "Se queda. El resto se enteró del aumento, obvio."; } },
      { t: "Ofrecerle un porcentaje de la ganancia", d: 3, tags: "tito+", f: s => { s.flags.socioTito = 1; rel(s, "tito", 8); return "Aceptó. Desde ahora se lleva una parte de cada mes que cierre arriba."; } },
      { t: "Desearle suerte", d: 1, tags: "tito--- eq--", f: s => { rel(s, "tito", -100); s.personas -= 1; mover(s, "equipo", -9); mover(s, "clientes", -4); s.flags.sinTito = 1; return "Se fue. Con él se fueron el teléfono de cada cliente y quién resolvía todo. Ya no tenés a quién delegarle."; } } ],
    vence: 2 },
  arca: { quien: "marta", lugar: "oficina", plazo: 1, buena: 0, titulo: "Te llegó una intimación de ARCA", texto: s => "Encontraron diferencias en declaraciones viejas. Reclaman " + plata(W(s) * 0.45) + ". Marta dice que algo de razón tienen.",
    op: [
      { t: "Pagar todo y cerrar el tema", d: 1, c: s => W(s) * 0.45, tags: "re++ marta+", f: s => { pagar(s, W(s) * 0.45); mover(s, "regla", 10); rel(s, "marta", 4); return "Pagaste. Dormís tranquilo."; } },
      { t: "Armar un plan de seis cuotas", d: 3, tags: "re+", f: s => { s.cuotas.push({ n: 6, monto: W(s) * 0.45 * 1.17 / 6, cap: W(s) * 0.45 / 6 }); mover(s, "regla", 4); return "Plan de pagos: seis cuotas con el interés de ARCA, 2,75% por mes."; } },
      { t: "Discutirla con un descargo", d: 6, tags: "marta-", f: s => { rel(s, "marta", -3); if (rand(s) < 0.4) { mover(s, "regla", 6); return "Una semana juntando papeles. Te dieron la razón en casi todo."; } s.cuotas.push({ n: 6, monto: W(s) * 0.5 * 1.17 / 6, cap: W(s) * 0.5 / 6 }); return "Una semana juntando papeles y la rechazaron. Terminás en un plan, con multa."; } } ],
    vence: s => { mover(s, "regla", -22); rel(s, "marta", -8); luego(s, 2, { caja: -W(s) * 0.7, debe: W(s) * 0.45, msg: "ARCA te embargó la cuenta por la intimación que no contestaste, con multa." }); return "La intimación de ARCA venció sin respuesta."; } },
  ml: { quien: "tito", lugar: "oficina", plazo: 2, buena: 0, titulo: "«¿Y si vendemos por Mercado Libre?»", texto: () => "Tito dice que la competencia ya está. Armar la tienda, las fotos y el despacho lleva plata y días. Mercado Libre se queda con 14,35% de cada venta.",
    op: [
      { t: "Abrir la tienda", d: 7, c: s => W(s) * 0.25, tags: "cl+ tito+", f: s => { pagar(s, W(s) * 0.25); s.flags.ml = 1; s.mods.push({ meses: 99, dem: 1.12 }); rel(s, "tito", 4); return "Tienda abierta. Entran ventas nuevas, con comisión."; } },
      { t: "Ahora no", d: 0, tags: "", f: () => "Lo dejás para más adelante. Seguís vendiendo como siempre." } ],
    vence: 1 },
  plazo: { quien: "ernesto", lugar: "calle", plazo: 0, buena: 1, titulo: "Don Ernesto quiere un pedido grande, a 60 días", texto: () => "Abre una sucursal. Quiere media venta del mes, con 10% de descuento y pagando a 60 días. «Nos conocemos hace años», dice.",
    op: [
      { t: "Aceptar como lo pide", d: 2, tags: "ernesto++ !Riesgo_de_cobro", f: s => { const u = Math.min(s.stock, s.D * 0.5), x = u * s.precio * 0.9; s.stock -= u; const paga = rand(s) < 0.8; luego(s, 2, paga ? { caja: x, msg: "Don Ernesto pagó el pedido grande a los 60 días." } : { caja: x * 0.5, carta: "ernestoDebe", msg: "Don Ernesto pagó la mitad del pedido grande." }); s.extraCobrar += x; rel(s, "ernesto", 10); return "Salió el camión lleno. La plata, en dos meses."; } },
      { t: "Ir a negociarlo: contado con 5%", d: 4, tags: "ernesto+", f: s => { if (rand(s) < 0.55) { const u = Math.min(s.stock, s.D * 0.5), x = u * s.precio * 0.95; s.stock -= u; s.caja += x; s.ventaExtra += x; rel(s, "ernesto", 3); return "Café de por medio, aceptó. Cobraste " + plata(x) + " en el momento."; } rel(s, "ernesto", -3); return "No quiso. Le compró a otro, sin rencor."; } },
      { t: "Decirle que no", d: 1, tags: "ernesto--", f: s => { rel(s, "ernesto", -9); return "Lo dejaste pasar. Se acordó de eso todo el año."; } } ],
    vence: 2 },
  ernestoDebe: { quien: "ernesto", lugar: "calle", plazo: 1, buena: 1, vuelve: 1, titulo: "Don Ernesto pide más plazo", texto: s => "Pagó la mitad del pedido grande. La sucursal nueva no arranca y te pide 60 días más por el resto.",
    op: [
      { t: "Darle los 60 días", d: 1, tags: "ernesto++ !Riesgo_de_cobro", f: s => { rel(s, "ernesto", 8); const x = s.D * 0.25 * s.precio * 0.9; luego(s, 2, rand(s) < 0.6 ? { caja: x, msg: "Don Ernesto terminó de pagar el pedido grande." } : { msg: "Don Ernesto cerró la sucursal. Lo que faltaba no se cobra." }); return "Le diste aire."; } },
      { t: "Cobrarle en mercadería devuelta", d: 4, tags: "ernesto-", f: s => { s.stock += s.D * 0.2; rel(s, "ernesto", -4); return "Fuiste con el camión y te trajiste lo que no vendió."; } },
      { t: "Cortarle la cuenta hasta que pague", d: 1, tags: "ernesto---", f: s => { rel(s, "ernesto", -25); luego(s, 1, { caja: s.D * 0.15 * s.precio, msg: "Don Ernesto pagó una parte más y se llevó la cuenta a otro proveedor." }); return "Se ofendió. Era una de cada cuatro ventas."; } } ],
    vence: 2 },
  dolar: { quien: "sergio", lugar: "cielo", plazo: 0, buena: 0, titulo: "Saltó el dólar", texto: () => "Sergio avisa que la lista nueva viene 8% arriba desde mañana.",
    op: [
      { t: "Remarcar todo hoy mismo", d: 2, tags: "cl-", f: s => { s.costo *= 1.08; s.precio *= 1.08; mover(s, "clientes", -4); return "Remarcaste antes que nadie. Algunos clientes protestaron."; } },
      { t: "Aguantar los precios un mes", d: 0, tags: "cl+", f: s => { s.costo *= 1.08; mover(s, "clientes", 3); return "Mantuviste precios. Vendés lo mismo y ganás menos por cada venta."; } },
      { t: "Stockearte hoy al precio viejo", d: 3, c: s => s.D * 0.5 * s.costo, tags: "cl- sergio+", f: s => { pagar(s, s.D * 0.5 * s.costo); s.gastoMes -= s.D * 0.5 * s.costo; s.stock += s.D * 0.5; s.costo *= 1.08; s.precio *= 1.08; mover(s, "clientes", -4); rel(s, "sergio", 4); return "Compraste medio mes de mercadería de contado antes del aumento, y remarcaste."; } } ],
    vence: 1 },
  credito: { quien: "paula", lugar: "banco", plazo: 1, buena: 1, titulo: "Paula te ofrece un crédito", texto: s => "Te presta " + plata(W(s) * 1.5) + " a devolver en 12 cuotas de " + plata(W(s) * 1.5 * 1.36 / 12) + ". Tiene que llegar a su objetivo del trimestre.",
    op: [
      { t: "Tomarlo", d: 2, tags: "paula++", f: s => { s.caja += W(s) * 1.5; s.cuotas.push({ n: 12, monto: W(s) * 1.5 * 1.36 / 12, cap: W(s) * 1.5 / 12, banco: 1 }); rel(s, "paula", 10); return "Entró la plata. Las cuotas arrancan este mes."; } },
      { t: "No, gracias", d: 0, tags: "paula-", f: s => { rel(s, "paula", -4); return "Seguís con lo tuyo. Paula anotó."; } } ],
    vence: 1 },
  rotura: { quien: "tito", lugar: "deposito", plazo: 1, buena: 0, titulo: s => s.fabrica ? "Se rompió la paila grande" : "Se rompió la camioneta", texto: () => "Sin eso trabajás a media máquina. Tito ya pidió tres presupuestos.",
    op: [
      { t: "Arreglo bueno, con repuesto original", d: 2, c: s => W(s) * 0.3, tags: "", f: s => { pagar(s, W(s) * 0.3); return "Quedó como nueva."; } },
      { t: "Atarlo con alambre", d: 1, c: s => W(s) * 0.08, tags: "", f: s => { pagar(s, W(s) * 0.08); if (rand(s) < 0.5) { durante(s, 2, { cap: 0.75 }); return "Aguantó una semana. Se volvió a romper y ahora tarda dos meses."; } return "Contra todo pronóstico, aguanta."; } } ],
    vence: s => { durante(s, 3, { cap: 0.78 }); return "Nadie arregló lo que se rompió: tres meses entregando menos."; } },
  paro: { quien: "ernesto", lugar: "calle", plazo: 0, buena: 0, titulo: "Paro de transporte toda la semana", texto: () => "No entran ni salen camiones. Tus clientes igual necesitan la mercadería.",
    op: [
      { t: "Salir a repartir vos con fletes", d: 6, c: s => W(s) * 0.12, tags: "cl+ ernesto+", f: s => { pagar(s, W(s) * 0.12); mover(s, "clientes", 3); rel(s, "ernesto", 5); return "Una semana arriba de un flete. Entregaste igual y te lo van a recordar."; } },
      { t: "Esperar a que pase", d: 0, tags: "", f: s => { durante(s, 1, { dem: 0.78 }); return "Semana perdida. Este mes vas a vender menos."; } } ],
    vence: 1 },
  competidor: { quien: "ernesto", lugar: "calle", plazo: 1, buena: 1, titulo: "La competencia bajó 10%", texto: () => "Un competidor nuevo está regalando precio. Don Ernesto ya te mandó la lista de ellos por WhatsApp, sin comentario.",
    op: [
      { t: "Bajar igual que ellos", d: 1, tags: "cl+ ernesto+", f: s => { s.precio *= 0.92; mover(s, "clientes", 4); rel(s, "ernesto", 4); return "Bajaste. Conservás clientes y resignás margen."; } },
      { t: "Visitar a cada cliente y cuidar el servicio", d: 7, c: s => W(s) * 0.06, tags: "ernesto+", f: s => { pagar(s, W(s) * 0.06); mover(s, "clientes", -1); rel(s, "ernesto", 4); return "Una semana de visitas y entregas en el día. Casi nadie se fue."; } } ],
    vence: s => { mover(s, "clientes", -8); rel(s, "ernesto", -8); return "No contestaste la baja de la competencia. Varios clientes ya probaron al nuevo."; } },
  licencia: { quien: "walter", lugar: "galpon", plazo: 0, buena: 0, titulo: "Licencia de dos meses", texto: () => "Una de tus personas se operó. El sueldo se sigue pagando y el trabajo hay que hacerlo igual.",
    op: [
      { t: "Tomar un reemplazo temporario", d: 3, c: s => s.sueldo * 1.6, tags: "walter+", f: s => { pagar(s, s.sueldo * 1.6); rel(s, "walter", 3); return "Cubriste el puesto dos meses."; } },
      { t: "Pedirle horas extra al resto", d: 1, c: s => s.sueldo * 0.6, tags: "eq- walter-", f: s => { pagar(s, s.sueldo * 0.6); mover(s, "equipo", -6); rel(s, "walter", -4); return "Lo cubren entre todos. Están cansados."; } },
      { t: "Cubrir el puesto vos", d: 12, tags: "eq+", f: s => { mover(s, "equipo", 4); return "Doce días cargando cajas. El equipo te vio y lo valora. El resto de tus cosas, sin hacer."; } } ],
    vence: s => { durante(s, 2, { cap: 0.86 }); mover(s, "equipo", -3); return "Nadie cubrió la licencia: dos meses entregando un poco menos."; } },
  adelanto: { quien: "sergio", lugar: "deposito", plazo: 0, buena: 2, titulo: "Sergio necesita cerrar el mes", texto: s => "Le falta para llegar a su objetivo. Si le comprás hoy dos meses de mercadería de contado te hace 10%. Son " + plata(s.D * 2 * s.costo * 0.9) + ". «Haceme la gamba», dice.",
    op: [
      { t: "Comprarle los dos meses", d: 1, c: s => s.D * 2 * s.costo * 0.9, tags: "sergio+++", f: s => { pagar(s, s.D * 2 * s.costo * 0.9); s.gastoMes -= s.D * 2 * s.costo * 0.9; s.stock += s.D * 2; rel(s, "sergio", 15); return "Galpón lleno y comprado barato. La caja quedó flaca. Sergio te debe una."; } },
      { t: "Comprarle un mes", d: 1, c: s => s.D * s.costo * 0.9, tags: "sergio+", f: s => { pagar(s, s.D * s.costo * 0.9); s.gastoMes -= s.D * s.costo * 0.9; s.stock += s.D; rel(s, "sergio", 7); return "Un mes de mercadería con descuento."; } },
      { t: "«Este mes no puedo, después lo vemos»", d: 0, tags: "", f: s => { rel(s, "sergio", -6); luego(s, 2, { carta: "sergioCobra" }); return "Dijo que no hay problema."; } } ],
    vence: 2 },
  sergioCobra: { quien: "sergio", lugar: "deposito", plazo: 0, buena: 0, vuelve: 1, titulo: "Falta mercadería y Sergio se acuerda", texto: () => "La fábrica entrega con cuentagotas. Sergio reparte lo poco que hay entre sus clientes, y vos le dijiste «después lo vemos».",
    op: [
      { t: "Pagar sobreprecio para que te guarde", d: 1, c: s => s.D * s.costo * 0.06, tags: "sergio+", f: s => { pagar(s, s.D * s.costo * 0.06); rel(s, "sergio", 5); return "Pagaste 6% más por la mercadería del mes. Hubo."; } },
      { t: "Salir a buscar otro proveedor", d: 8, tags: "sergio--", f: s => { rel(s, "sergio", -10); durante(s, 1, { costoCompra: 1.04 }); return "Ocho días de llamados. Conseguiste, un poco más caro, y Sergio se enteró."; } },
      { t: "Arreglarte con lo que te mande", d: 0, tags: "cl-", f: s => { durante(s, 1, { cap: 0.7 }); return "Te mandó poco. Este mes vas a entregar menos."; } } ],
    vence: 2 },
  juicio: { quien: "marta", lugar: "oficina", plazo: 1, buena: 0, titulo: "Carta documento de un ex empleado", texto: s => "Alguien que se fue hace un año reclama diferencias. Su abogado propone arreglar por " + plata(s.sueldo * 3) + ".",
    op: [
      { t: "Arreglar ahora", d: 2, c: s => s.sueldo * 3, tags: "", f: s => { pagar(s, s.sueldo * 3); return "Firmaron y se terminó."; } },
      { t: "Ir a juicio", d: 4, tags: "!Riesgo_de_sentencia", f: s => { if (rand(s) < 0.4) luego(s, 5, { msg: "Ganaste el juicio laboral. No pagás nada." }); else luego(s, 4, { caja: -s.sueldo * 7, debe: s.sueldo * 3, msg: "Perdiste el juicio laboral: pagás el reclamo, intereses y costas." }); return "Tu abogado dice que hay chances. La respuesta llega en unos meses."; } } ],
    vence: s => { luego(s, 3, { caja: -s.sueldo * 8, debe: s.sueldo * 3, msg: "El reclamo laboral que no contestaste salió en rebeldía: pagás todo, con costas." }); return "La carta documento venció sin respuesta."; } },
  moroso: { quien: "tito", lugar: "calle", plazo: 1, buena: 1, titulo: "«La semana que viene te pago, sin falta»", texto: () => "Un cliente lo dice por tercera vez. Te debe dos meses y hoy pide otro pedido. Tito pregunta qué le contesta.",
    op: [
      { t: "Entregarle igual: es buen cliente", d: 0, tags: "cl+ !Riesgo_de_cobro", f: s => { if (rand(s) < 0.4) { luego(s, 1, { msg: "El cliente de las promesas se puso al día." }); mover(s, "clientes", 2); } else { s.aCobrar *= 0.9; luego(s, 2, { msg: "El cliente de las promesas cerró el local. Lo que te debía no se cobra más." }); } return "Le mandaste el pedido."; } },
      { t: "Sólo si paga al recibir", d: 1, tags: "cl-", f: s => { mover(s, "clientes", -1); return "Se ofendió un poco, pagó el pedido y sigue debiendo lo viejo."; } },
      { t: "Ir a cobrarle en persona", d: 4, tags: "cl-", f: s => { mover(s, "clientes", -2); s.caja += s.aCobrar * 0.05; s.aCobrar *= 0.95; return "Te plantaste en el mostrador. Te pagó la mitad en efectivo y un cheque."; } } ],
    vence: s => { s.aCobrar *= 0.93; return "Nadie le contestó al cliente moroso. Siguió llevando fiado y después cerró."; } },
  feria: { quien: "ernesto", lugar: "cielo", plazo: 1, buena: 0, titulo: "Hay lugar en la feria regional", texto: () => "Tres días con stand propio. Va medio rubro.",
    op: [
      { t: "Poner un stand", d: 6, c: s => W(s) * 0.2, tags: "cl++", f: s => { pagar(s, W(s) * 0.2); luego(s, 1, { clientes: 9, msg: "Empezaron a comprar clientes que te conocieron en la feria." }); return "Tres días parado, sonriendo y repartiendo muestras."; } },
      { t: "Ir a caminarla un día", d: 2, c: s => W(s) * 0.02, tags: "cl+", f: s => { pagar(s, W(s) * 0.02); mover(s, "clientes", 2); return "Juntaste tarjetas y un par de contactos."; } } ],
    vence: 1 },
  negro: { quien: "sergio", lugar: "deposito", plazo: 0, buena: 1, titulo: "«Sin factura te lo dejo 15% menos»", texto: () => "Sergio baja la voz: la mercadería de todo el mes, sin factura. «Lo hacen todos».",
    op: [
      { t: "Aceptar", d: 0, tags: "re-- sergio+ marta-- !Riesgo_de_inspección", f: s => { torcer(s); durante(s, 1, { costoCompra: 0.85 }); mover(s, "regla", -16); rel(s, "sergio", 5); rel(s, "marta", -10); s.flags.negro = 1; if (rand(s) < 0.4) luego(s, 2, { carta: "inspeccionNegro" }); return "Este mes comprás barato. Mejor que no venga nadie a mirar."; } },
      { t: "No, todo con factura", d: 0, tags: "re+ marta+", f: s => { mover(s, "regla", 3); rel(s, "marta", 3); return "Seguís en blanco."; } } ],
    vence: 1 },
  inspeccionNegro: { quien: "marta", lugar: "deposito", plazo: 0, buena: 0, vuelve: 1, titulo: "Inspección en el galpón", texto: s => "Dos inspectores cuentan mercadería y piden las facturas de compra. Hay pallets que no las tienen. Uno deja caer que «esto se puede conversar».",
    op: [
      { t: "Pagar la multa", d: 2, c: s => W(s) * 0.5, tags: "re+", f: s => { pagar(s, W(s) * 0.5); mover(s, "regla", 6); return "Multa pagada y acta firmada."; } },
      { t: "«Conversarlo»", d: 1, c: s => W(s) * 0.15, tags: "re--- marta--- !Riesgo_de_denuncia", f: s => { torcer(s); pagar(s, W(s) * 0.15); mover(s, "regla", -20); rel(s, "marta", -25); if (rand(s) < 0.4) luego(s, 3, { caja: -W(s) * 1.2, msg: "La «conversación» con el inspector terminó en una denuncia. Multa grande y abogados." }); return "Se fueron. Marta te dejó de hablar una semana."; } } ],
    vence: 0 },
  comision: { quien: "tito", lugar: "calle", plazo: 1, buena: 0, titulo: "Tu mejor vendedora quiere comisión", texto: () => "Dice que trae la mitad de las ventas y cobra lo mismo que todos. Tito opina que tiene razón.",
    op: [
      { t: "Darle comisión por venta", d: 2, tags: "cl+ eq+ tito+", f: s => { s.mods.push({ meses: 99, dem: 1.06 }); s.sueldo *= 1 + 0.12 / s.personas; mover(s, "equipo", 2); rel(s, "tito", 3); return "Sale a vender con otras ganas."; } },
      { t: "Darle un premio por única vez", d: 1, c: s => s.sueldo * 0.5, tags: "eq+", f: s => { pagar(s, s.sueldo * 0.5); mover(s, "equipo", 2); luego(s, 4, { carta: "comision" }); return "Lo agradeció. El tema va a volver."; } } ],
    vence: s => { mover(s, "equipo", -7); mover(s, "clientes", -4); return "Tu mejor vendedora se cansó de esperar respuesta. Sigue viniendo, pero ya no empuja."; } },
  sistema: { quien: "marta", lugar: "oficina", plazo: 2, buena: 0, titulo: "«La planilla no da más»", texto: () => "El stock del Excel no coincide con el del galpón. Marta dice que cada mes se pierde mercadería que nadie sabe dónde está.",
    op: [
      { t: "Poner un sistema de gestión", d: 8, c: s => W(s) * 0.3, tags: "re+ eq+ marta++", f: s => { pagar(s, W(s) * 0.3); s.flags.sistema = 1; mover(s, "regla", 5); mover(s, "equipo", 2); rel(s, "marta", 8); return "Ocho días de caos cargando datos. Después, por fin, los números cierran."; } },
      { t: "Contar el galpón a mano", d: 4, tags: "marta+", f: s => { rel(s, "marta", 2); return "Un sábado entero contando. Este mes cierra. El que viene, se verá."; } } ],
    vence: s => { s.stock *= 0.95; rel(s, "marta", -4); return "Nadie ordenó el stock. Al contar el galpón faltó un 5% de la mercadería."; } },
  tormenta: { quien: "tito", lugar: "cielo", plazo: 0, buena: 0, titulo: "Alerta por tormenta fuerte", texto: () => "El techo del galpón tiene una chapa floja y el desagüe está tapado desde el invierno.",
    op: [
      { t: "Arreglar hoy", d: 2, c: s => W(s) * 0.07, tags: "", f: s => { pagar(s, W(s) * 0.07); return "Llovió dos días. No entró una gota."; } },
      { t: "Subir la mercadería a los racks de arriba", d: 3, tags: "eq-", f: s => { mover(s, "equipo", -2); if (rand(s) < 0.3) { s.stock *= 0.95; return "Entró agua, pero casi todo estaba arriba. Perdiste poco."; } return "Entró agua y no mojó nada."; } } ],
    vence: s => { if (rand(s) < 0.55) { s.stock *= 0.85; return "Nadie miró el techo. Entró agua y se arruinó el 15% de la mercadería."; } return "Nadie miró el techo. La tormenta pasó de largo. Esta vez."; } },
  habilitacion: { quien: "marta", lugar: "oficina", plazo: 1, buena: 0, titulo: "Inspección de habilitación", texto: () => "Falta renovar matafuegos y un cartel de salida. El inspector municipal dice que vuelve en diez días.",
    op: [
      { t: "Poner todo en regla", d: 3, c: s => W(s) * 0.06, tags: "re+", f: s => { pagar(s, W(s) * 0.06); mover(s, "regla", 6); return "Volvió, miró y firmó."; } },
      { t: "Mandar a Tito a comprar matafuegos", d: 0, c: s => W(s) * 0.04, tags: "tito-", f: s => { pagar(s, W(s) * 0.04); rel(s, "tito", -2); mover(s, "regla", 3); return "Matafuegos nuevos. El cartel quedó para después."; } } ],
    vence: s => { if (rand(s) < 0.6) { pagar(s, W(s) * 0.18); mover(s, "regla", -8); return "El inspector volvió y nadie había hecho nada. Multa y tres días de clausura."; } return "El inspector no volvió. Por ahora."; } },
  alquiler: { quien: "marta", lugar: "oficina", plazo: 1, buena: 1, titulo: "Vence el contrato del galpón", texto: s => "El dueño quiere renovar 30% arriba. Hoy pagás " + plata(s.alquiler) + " por mes.",
    op: [
      { t: "Firmar lo que pide", d: 1, tags: "", f: s => { s.alquiler *= 1.3; return "Firmaste. Un problema menos y un costo más."; } },
      { t: "Negociarlo cara a cara", d: 5, tags: "", f: s => { const x = rand(s) < 0.6 ? 1.15 : 1.25; s.alquiler *= x; return "Varias idas y vueltas. Cerraron en " + Math.round((x - 1) * 100) + "% de aumento."; } },
      { t: "Mudarte a uno más barato", d: 12, c: s => W(s) * 0.4, tags: "eq-- cl-", f: s => { pagar(s, W(s) * 0.4); s.alquiler *= 0.85; durante(s, 1, { cap: 0.7 }); mover(s, "equipo", -5); mover(s, "clientes", -2); return "Doce días de mudanza. Pagás menos y este mes casi no se trabajó."; } } ],
    vence: s => { s.alquiler *= 1.4; return "Se venció el contrato sin renovar. El dueño te cobra 40% más mes a mes."; } },
  robo: { quien: "tito", lugar: "deposito", plazo: 0, buena: 1, titulo: "Entraron al galpón a la noche", texto: () => "Forzaron el portón y se llevaron mercadería. Tito no descarta que alguien de adentro haya avisado.",
    op: [
      { t: "Poner alarma y cámaras", d: 3, c: s => W(s) * 0.12, tags: "tito+", f: s => { s.stock *= 0.93; pagar(s, W(s) * 0.12); s.flags.alarma = 1; rel(s, "tito", 3); return "Perdiste el 7% de la mercadería. No vuelve a pasar tan fácil."; } },
      { t: "Hacer la denuncia y reclamar al seguro", d: 5, tags: "", f: s => { s.stock *= 0.93; luego(s, 3, { caja: s.D * 0.04 * s.costo, msg: "El seguro pagó una parte del robo, tres meses después." }); return "Una semana entre la comisaría y el productor de seguros."; } },
      { t: "Interrogar al equipo", d: 2, tags: "eq--- walter--", f: s => { s.stock *= 0.93; mover(s, "equipo", -10); rel(s, "walter", -10); return "Nadie sabía nada y todos se sintieron acusados."; } } ],
    vence: s => { s.stock *= 0.9; return "Después del robo nadie hizo nada. Volvieron a entrar."; } },
  adelantoSueldo: { quien: "walter", lugar: "galpon", plazo: 0, buena: 0, titulo: "Un empleado pide un adelanto", texto: s => "Se le enfermó la madre. Pide " + plata(s.sueldo * 0.6) + " adelantados. Walter vino con él.",
    op: [
      { t: "Dárselo", d: 1, c: s => s.sueldo * 0.6, tags: "eq+ walter+", f: s => { s.caja -= s.sueldo * 0.6; luego(s, 2, { caja: s.sueldo * 0.6 }); mover(s, "equipo", 4); rel(s, "walter", 5); return "Se lo diste. Lo devuelve en dos meses."; } },
      { t: "«Si le doy a uno, le tengo que dar a todos»", d: 0, tags: "eq-- walter--", f: s => { mover(s, "equipo", -6); rel(s, "walter", -8); return "Tenés razón y nadie te la dio."; } } ],
    vence: s => { mover(s, "equipo", -6); rel(s, "walter", -8); return "No le contestaste al empleado que pedía un adelanto. Se enteró todo el galpón."; } },
  accidente: { quien: "walter", lugar: "galpon", plazo: 0, buena: 0, titulo: "Se lastimó uno en el galpón", texto: () => "Un pallet mal estibado. No es grave, pero hay que llevarlo a la guardia. El apuro te tienta a no hacer la denuncia a la ART.",
    op: [
      { t: "Acompañarlo y hacer la denuncia a la ART", d: 3, tags: "eq+ walter+ re+", f: s => { mover(s, "equipo", 3); rel(s, "walter", 5); mover(s, "regla", 2); return "Tres días de trámites. Cubierto y en regla."; } },
      { t: "Pagarle el médico por fuera", d: 1, c: s => s.sueldo * 0.3, tags: "!Riesgo_de_juicio", f: s => { pagar(s, s.sueldo * 0.3); if (rand(s) < 0.35) luego(s, 4, { carta: "juicio" }); return "Más rápido y sin papeles."; } } ],
    vence: s => { mover(s, "equipo", -8); rel(s, "walter", -12); luego(s, 3, { carta: "juicio" }); return "Nadie se ocupó del accidentado. Walter lo llevó a la guardia y a un abogado."; } },
  fallada: { quien: "sergio", lugar: "deposito", plazo: 0, buena: 2, titulo: "Llegó una partida fallada", texto: () => "Un tercio de lo que mandó Sergio vino con envases rotos o vencimiento corto. Los clientes ya lo están pidiendo.",
    op: [
      { t: "Devolver todo y esperar reposición", d: 2, tags: "sergio- cl-", f: s => { durante(s, 1, { cap: 0.8 }); rel(s, "sergio", -3); return "Lo devolviste. Este mes vas a entregar menos."; } },
      { t: "Venderla con descuento sin avisar", d: 0, tags: "!Riesgo_de_reclamos", f: s => { if (rand(s) < 0.6) { mover(s, "clientes", -7); rel(s, "ernesto", -8); return "Don Ernesto abrió una caja delante tuyo. No dijo nada. No hizo falta."; } return "Salió toda. Nadie se quejó."; } },
      { t: "Ir a la fábrica a pelear una nota de crédito", d: 5, tags: "sergio+", f: s => { s.caja += s.D * 0.05 * s.costo; rel(s, "sergio", 2); return "Cinco días y volviste con una nota de crédito y mercadería buena."; } } ],
    vence: s => { mover(s, "clientes", -5); return "La partida fallada salió a la calle sin que nadie la mirara. Hubo reclamos."; } },
  luz: { quien: "tito", lugar: "cielo", plazo: 0, buena: 0, titulo: "Tres días sin luz en la zona", texto: () => "Ola de calor y la distribuidora no da fecha. Sin luz no hay sistema, ni portón, ni cámara de frío.",
    op: [
      { t: "Alquilar un generador", d: 1, c: s => W(s) * 0.09, tags: "", f: s => { pagar(s, W(s) * 0.09); return "Ruidoso y caro. Trabajaron igual."; } },
      { t: "Facturar a mano y cargar todo después", d: 4, tags: "re-", f: s => { mover(s, "regla", -3); durante(s, 1, { cap: 0.92 }); return "Talonario y linterna. Cuatro días tuyos pasando todo en limpio."; } } ],
    vence: s => { durante(s, 1, { cap: 0.8 }); return "Tres días parados por el corte de luz."; } },
  moratoria: { quien: "marta", lugar: "oficina", plazo: 1, buena: 0, titulo: "Marta avisa: hay moratoria", texto: s => "Sale un régimen para regularizar deudas viejas con quita de intereses. Entrar cuesta " + plata(W(s) * 0.2) + " y cierra el mes que viene.",
    op: [
      { t: "Entrar", d: 3, c: s => W(s) * 0.2, tags: "re+++ marta++", f: s => { pagar(s, W(s) * 0.2); mover(s, "regla", 14); rel(s, "marta", 8); return "Tres días de formularios. Quedaste limpio."; } },
      { t: "«Siempre sale otra»", d: 0, tags: "marta-", f: s => { rel(s, "marta", -5); return "Marta suspiró."; } } ],
    vence: s => { rel(s, "marta", -6); return "La moratoria cerró y nadie le contestó a Marta."; } },
  limite: { quien: "paula", lugar: "banco", plazo: 0, buena: 0, titulo: "El banco revisa tu carpeta", texto: () => "Paula necesita balance, ventas y deudas actualizadas. Sin eso te bajan el descubierto.",
    op: [
      { t: "Juntar todo y llevárselo", d: 4, tags: "paula++", f: s => { rel(s, "paula", 12); return "Cuatro días de papeles. Te mantuvo el límite y te debe una sonrisa."; } },
      { t: "Pedirle a Marta que lo arme", d: 1, tags: "paula+ marta-", f: s => { rel(s, "paula", 6); rel(s, "marta", -5); return "Marta lo armó, a las apuradas y de mala gana."; } } ],
    vence: s => { rel(s, "paula", -18); return "No le llevaste la carpeta a Paula. El banco te bajó el descubierto."; } },
  vacaciones: { quien: "walter", lugar: "galpon", plazo: 0, buena: 1, titulo: "Todos quieren la misma quincena", texto: () => "Medio galpón pidió vacaciones la segunda de enero. Walter dice que por convenio les corresponde elegir.",
    op: [
      { t: "Darlas como las piden", d: 0, tags: "eq+ walter+", f: s => { mover(s, "equipo", 4); rel(s, "walter", 4); durante(s, 1, { cap: 0.75 }); return "Contentos todos. Este mes vas a entregar bastante menos."; } },
      { t: "Sentarte a armar turnos", d: 4, tags: "", f: s => { durante(s, 1, { cap: 0.93 }); return "Un rompecabezas de cuatro días. Quedó casi todo cubierto."; } },
      { t: "Imponer el calendario vos", d: 1, tags: "eq-- walter--", f: s => { mover(s, "equipo", -7); rel(s, "walter", -8); return "Calendario pegado en la pared. Nadie lo discutió en voz alta."; } } ],
    vence: 0 },
  hijo: { quien: "tito", lugar: "oficina", plazo: 1, buena: 1, titulo: "Tu cuñado necesita trabajo", texto: () => "En la mesa del domingo te lo pidieron delante de todos. No tiene experiencia. Tito ya te miró de costado.",
    op: [
      { t: "Tomarlo", d: 1, tags: "eq-- tito--", f: s => { s.personas += 1; mover(s, "equipo", -6); rel(s, "tito", -8); return "Empezó el lunes. Un sueldo más y nadie sabe bien qué hace."; } },
      { t: "Tomarlo a prueba, con Tito de jefe", d: 3, tags: "tito+", f: s => { if (rand(s) < 0.5) { s.personas += 1; rel(s, "tito", 4); return "Resultó laburador. Tito lo adoptó."; } rel(s, "tito", 2); return "A las tres semanas se fue solo. Lo intentaste."; } },
      { t: "Decir que no", d: 0, tags: "", f: () => "Los domingos van a estar raros un tiempo." } ],
    vence: 2 },
  exclusiva: { quien: "ernesto", lugar: "calle", plazo: 1, buena: 1, titulo: "Don Ernesto quiere precio especial", texto: () => "«Te compro todo a vos y dejo a los otros, pero 6% abajo y fijo.» Es mucho volumen. También es mucho depender de uno.",
    op: [
      { t: "Aceptar", d: 1, tags: "ernesto+++", f: s => { rel(s, "ernesto", 18); s.precio *= 0.985; s.mods.push({ meses: 99, dem: 1.07 }); return "Trato hecho. Vendés más y dependés más."; } },
      { t: "Ofrecerle el descuento por volumen, escalonado", d: 4, tags: "ernesto+", f: s => { rel(s, "ernesto", 7); s.mods.push({ meses: 99, dem: 1.03 }); return "Cuatro días armando la escala. Compra un poco más y no te ata."; } },
      { t: "Decirle que el precio es para todos igual", d: 1, tags: "ernesto--", f: s => { rel(s, "ernesto", -10); return "Lo entendió. No le gustó."; } } ],
    vence: s => { rel(s, "ernesto", -12); return "Don Ernesto se quedó esperando tu respuesta."; } },
  facturador: { quien: "marta", lugar: "oficina", plazo: 0, buena: 0, titulo: "Se cayó el facturador de ARCA", texto: () => "Fin de mes y la página no anda. Hay camiones cargados que no pueden salir sin factura.",
    op: [
      { t: "Esperar a que vuelva", d: 2, tags: "", f: s => { durante(s, 1, { cap: 0.94 }); return "Volvió a las ocho de la noche. Salió casi todo."; } },
      { t: "Despachar con remito y facturar después", d: 1, tags: "re- marta-", f: s => { mover(s, "regla", -4); rel(s, "marta", -3); return "Salieron los camiones. Marta va a estar tres días emprolijando."; } } ],
    vence: 0 },
  // ---- weather and disasters. Nobody is to blame and somebody still has to decide.
  inundacion: { quien: "tito", lugar: "cielo", plazo: 0, buena: 0, titulo: "Se inundó la zona", texto: () => "Llovieron 150 milímetros en una noche. La calle es un río y en el galpón hay veinte centímetros de agua. Tito está ahí desde las seis, con el agua a los tobillos.",
    op: [
      { t: "Alquilar una bomba y levantar todo hoy", d: 3, c: s => W(s) * 0.08, tags: "eq+ tito+", f: s => { pagar(s, W(s) * 0.08); s.stock *= 0.96; mover(s, "equipo", 2); rel(s, "tito", 4); luego(s, 1, { carta: "emergencia" }); return "Tres días con el equipo sacando agua. Se perdió lo que estaba en el piso, un 4% de la mercadería."; } },
      { t: "Documentar todo para el seguro antes de tocar nada", d: 5, tags: "", f: s => { const x = s.stock * 0.2 * s.costo; s.stock *= 0.8; durante(s, 1, { cap: 0.8 }); luego(s, 3, { caja: x * 0.6, msg: "El seguro pagó el 60% de lo que se arruinó en la inundación, tres meses después." }); luego(s, 1, { carta: "emergencia" }); return "Fotos, acta y perito. Mientras tanto el agua hizo lo suyo: se arruinó el 20% de la mercadería."; } },
      { t: "Esperar a que baje sola", d: 0, tags: "", f: s => { s.stock *= 0.75; durante(s, 1, { cap: 0.7 }); mover(s, "equipo", -4); luego(s, 1, { carta: "emergencia" }); return "Bajó a los cuatro días. Se pudrió un cuarto de la mercadería y el mes quedó a media máquina."; } } ],
    vence: 2 },
  emergencia: { quien: "paula", lugar: "banco", plazo: 0, buena: 1, vuelve: 1, titulo: "Declararon la emergencia en la zona", texto: s => "Por la inundación, el banco abre una línea blanda y ARCA da prórroga a quien la pida. Paula te ofrece " + plata(W(s)) + " en 12 cuotas, casi sin interés. Los dos trámites cierran este mes.",
    op: [
      { t: "Tomar el crédito blando", d: 2, tags: "paula+", f: s => { s.caja += W(s); s.cuotas.push({ n: 12, monto: W(s) * 1.1 / 12, cap: W(s) / 12, banco: 1 }); rel(s, "paula", 5); return "Entró la plata. Doce cuotas chicas."; } },
      { t: "Pedir la prórroga de impuestos con Marta", d: 2, tags: "marta+ re+", f: s => { const x = W(s) * 0.35; s.caja += x; s.gastoMes -= x; luego(s, 3, { caja: -x, debe: x, msg: "Venció la prórroga de impuestos de la emergencia y hubo que pagar." }); rel(s, "marta", 4); mover(s, "regla", 3); return "Tres meses de aire en los impuestos, con todos los papeles presentados."; } },
      { t: "No pedir nada", d: 0, tags: "", f: () => "Te arreglás con lo tuyo." } ],
    vence: 2 },
  granizo: { quien: "tito", lugar: "cielo", plazo: 1, buena: 0, titulo: "Cayó granizo como pelotas de golf", texto: () => "Diez minutos. Agujereó chapas del techo y dejó el vehículo de reparto sin parabrisas y abollado.",
    op: [
      { t: "Arreglar techo y vehículo esta semana", d: 2, c: s => W(s) * 0.16, tags: "", f: s => { pagar(s, W(s) * 0.16); return "Chapas nuevas y parabrisas puesto. Seguís repartiendo."; } },
      { t: "Arreglar sólo el techo", d: 1, c: s => W(s) * 0.09, tags: "", f: s => { pagar(s, W(s) * 0.09); durante(s, 2, { cap: 0.85 }); return "No llueve adentro. Dos meses repartiendo con un flete prestado, a media marcha."; } },
      { t: "Pasarle todo al seguro y esperar al perito", d: 4, tags: "", f: s => { durante(s, 1, { cap: 0.8 }); s.stock *= 0.96; luego(s, 2, { caja: -W(s) * 0.05, msg: "El seguro arregló el granizo. Pagaste la franquicia." }); return "El perito vino a los veinte días. Mientras tanto llovió adentro y se repartió poco."; } } ],
    vence: s => { s.stock *= 0.9; durante(s, 2, { cap: 0.85 }); return "Nadie arregló lo del granizo. Con la primera lluvia se mojó el 10% de la mercadería."; } },
  incendio: { quien: "walter", lugar: "cielo", plazo: 0, buena: 0, titulo: s => s.fabrica ? "Incendio en las sierras, a dos kilómetros" : "Se prende fuego el galpón de al lado", texto: s => (s.fabrica ? "El viento lo trae para este lado. Defensa Civil recomienda evacuar." : "Los bomberos están trabajando, pero las chispas caen sobre tu techo.") + " Walter pregunta qué hace la gente.",
    op: [
      { t: "Sacar la mercadería a un depósito alquilado", d: 5, c: s => W(s) * 0.12, tags: "walter+", f: s => { pagar(s, W(s) * 0.12); rel(s, "walter", 3); return "Cinco días de mudanza a las corridas. No se perdió nada."; } },
      { t: "Quedarte con el equipo a mojar el techo", d: 3, tags: "eq+ !Riesgo_de_perder_mercadería", f: s => { mover(s, "equipo", 4); if (rand(s) < 0.3) { s.stock *= 0.7; return "Lo pelearon toda la noche. Igual se quemó un sector: perdiste el 30% de la mercadería. Nadie salió lastimado."; } return "Lo pelearon toda la noche con mangueras y baldes. No pasó."; } },
      { t: "Mandar a todos a su casa y confiar en los bomberos", d: 0, tags: "walter+", f: s => { rel(s, "walter", 4); if (rand(s) < 0.5) { s.stock *= 0.6; durante(s, 2, { cap: 0.75 }); return "La gente, a salvo. El fuego llegó: se perdió el 40% de la mercadería y parte del galpón."; } return "La gente, a salvo. Los bomberos lo frenaron a media cuadra."; } } ],
    vence: 2 },
  sequia: { quien: "sergio", lugar: "cielo", plazo: 1, buena: 0, titulo: s => s.fabrica ? "Helada tardía: se perdió media cosecha de fruta" : "Sequía: la química trabaja a media máquina", texto: s => "Sergio avisa que por tres meses va a haber poco y caro" + (s.fabrica ? ": la fruta y la leche vienen 10% arriba." : ": falta agua para producir y la lista viene 10% arriba."),
    op: [
      { t: "Cerrar precio hoy por tres meses, con un adelanto", d: 2, c: s => W(s) * 0.2, tags: "sergio++", f: s => { pagar(s, W(s) * 0.2); s.gastoMes -= W(s) * 0.2; luego(s, 3, { caja: W(s) * 0.2 }); durante(s, 3, { costoCompra: 1.03 }); rel(s, "sergio", 8); return "Dejaste un adelanto a cuenta. Tres meses comprando sólo 3% más caro, y con mercadería asegurada."; } },
      { t: "Buscar un proveedor en otra provincia", d: 6, tags: "sergio-", f: s => { durante(s, 3, { costoCompra: 1.06 }); rel(s, "sergio", -5); return "Seis días de llamados. Conseguiste, con flete largo: 6% más caro por tres meses."; } },
      { t: "Pasarlo a precios y listo", d: 1, tags: "cl--", f: s => { durante(s, 3, { costoCompra: 1.1 }); s.precio *= 1.08; mover(s, "clientes", -5); return "Subiste 8%. Los clientes también leen el diario, pero igual protestaron."; } } ],
    vence: s => { durante(s, 3, { costoCompra: 1.12, cap: 0.92 }); return "Nadie le contestó a Sergio. Tres meses comprando 12% más caro, y lo que haya."; } },
  rayo: { quien: "marta", lugar: "oficina", plazo: 0, buena: 1, titulo: "Un rayo quemó la computadora de la oficina", texto: s => "Tormenta eléctrica a la madrugada. Ahí estaban la facturación, las cuentas corrientes y los precios. " + (s.flags.sistema ? "Por suerte el sistema nuevo guarda copia afuera." : "La última copia es de hace cuatro meses."),
    op: [
      { t: "Comprar una nueva hoy y seguir", d: 1, c: s => W(s) * 0.1, tags: "", f: s => { pagar(s, W(s) * 0.1); if (s.flags.sistema) return "Enchufaste, bajaste la copia y a las dos horas estabas facturando."; s.aCobrar *= 0.95; mover(s, "regla", -5); return "Computadora nueva, datos viejos. Hay cuentas corrientes que nadie sabe cuánto debían: algo se pierde."; } },
      { t: "Llevar el disco a recuperar y esperar", d: 4, c: s => W(s) * 0.06, tags: "", f: s => { pagar(s, W(s) * 0.06); durante(s, 1, { cap: 0.93 }); return "Cuatro días facturando a mano. Recuperaron casi todo."; } },
      { t: "Rehacer todo con Marta, de memoria y con papeles", d: 8, tags: "marta- re-", f: s => { rel(s, "marta", -5); mover(s, "regla", -3); s.aCobrar *= 0.98; return "Ocho días entre remitos y resúmenes del banco. Quedó casi bien."; } } ],
    vence: s => { s.aCobrar *= 0.92; mover(s, "regla", -8); durante(s, 1, { cap: 0.9 }); return "Nadie resolvió lo de la computadora quemada. Se facturó tarde y hay cuentas que no se pudieron reclamar."; } },
  // ---- the grey zone. None of these is in the deck: each one turns up only when the company is squeezed.
  medioBlanco: { quien: "marta", lugar: "oficina", plazo: 0, buena: 1, gris: 1, titulo: "No llegás con los sueldos en blanco", texto: s => "Entre sueldos y cargas se van " + plata(W(s)) + " por mes y el descubierto no da más. Marta baja la voz: «Muchos pasan una parte del sueldo por afuera y pagan menos cargas. No te lo recomiendo. Te lo cuento porque lo vas a escuchar igual.»",
    op: [
      { t: "Pasar un tercio de cada sueldo por afuera", d: 1, tags: "re-- walter- marta- !Riesgo_de_inspección", f: s => { torcer(s); s.sueldo *= 0.93; s.flags.negroSueldo = 1; s.flags.negro = 1; mover(s, "regla", -12); rel(s, "walter", -6); rel(s, "marta", -6); return "Desde este mes un tercio va en sobre. Pagás menos cargas. La gente cobra lo mismo en mano y aporta menos para jubilarse. Lo saben."; } },
      { t: "Todo en blanco, y pedirle aire a Paula", d: 2, si: s => s.deuda < limite(s) * 0.85, tags: "paula-", f: s => { rel(s, "paula", -4); return "Seguís en blanco. Paula te estiró el descubierto unos días más, sin ganas."; } },
      { t: "Hablar con la gente: este mes se cobra en dos veces", d: 2, tags: "eq-- walter-", f: s => { s.flags.sueldoTarde = 1; mover(s, "equipo", -8); rel(s, "walter", -6); const x = W(s) * 0.4; s.caja += x; s.gastoMes -= x; luego(s, 1, { caja: -x, debe: x, msg: "Pagaste la segunda parte de los sueldos del mes pasado." }); return "Diste la cara en el galpón. Lo entendieron. No les gustó."; } } ],
    vence: 2 },
  monotributo: { quien: "tito", lugar: "galpon", plazo: 1, buena: 1, gris: 1, titulo: "Falta una persona y no da el número", texto: () => "No dan abasto y no te alcanza para otro sueldo con cargas. Tito tiene un conocido que empieza mañana si le dejás facturarte como monotributista. Horario fijo, tus órdenes, tu galpón: es un empleado.",
    op: [
      { t: "Tomarlo como monotributista", d: 1, tags: "re-- !Riesgo_de_juicio", f: s => { torcer(s); s.sueldo *= (s.personas + 0.7) / (s.personas + 1); s.personas += 1; s.monos = (s.monos || 0) + 1; s.flags.negro = 1; mover(s, "regla", -8); return "Empezó el lunes. Te sale un 30% menos que un empleado. El día que se vaya enojado, te va a salir bastante más."; } },
      { t: "Tomarlo en blanco, como corresponde", d: 3, c: s => s.sueldo * 0.5, tags: "", f: s => { pagar(s, s.sueldo * 0.5); s.personas += 1; return "Alta temprana, ART, obra social. Un sueldo entero más todos los meses."; } },
      { t: "No tomar a nadie y pedir horas extra", d: 1, tags: "eq--", f: s => { mover(s, "equipo", -6); durante(s, 2, { cap: 1.07 }); return "Dos meses estirando al equipo que tenés. Entregan un poco más y se nota en las caras."; } } ],
    vence: 2 },
  cobroNegro: { quien: "ernesto", lugar: "calle", plazo: 0, buena: 1, gris: 1, titulo: "«Te pago hoy, en efectivo, sin factura»", texto: s => "Don Ernesto se enteró de que andás justo. Te debe " + plata(s.aCobrar * 0.3) + ". «Te lo traigo hoy en billetes si me hacés 10% y lo de este mes no me lo facturás.»",
    op: [
      { t: "Aceptar", d: 0, tags: "ernesto+ re-- !Riesgo_de_inspección", f: s => { torcer(s); const x = s.aCobrar * 0.3; s.aCobrar -= x; s.caja += x * 0.9 + s.D * s.precio * 0.02; s.flags.negro = 1; mover(s, "regla", -10); rel(s, "ernesto", 3); return "Billetes arriba del escritorio. Este mes pagás menos impuestos de los que corresponden, y hay una venta que no existe."; } },
      { t: "Con factura, y que pague cuando pueda", d: 0, tags: "ernesto-", f: s => { rel(s, "ernesto", -2); return "«Como quieras», dijo. Sigue debiendo."; } },
      { t: "Ofrecerle 5% por pagar ya, con factura", d: 2, tags: "", f: s => { if (rand(s) < 0.5) { const x = s.aCobrar * 0.3; s.aCobrar -= x; s.caja += x * 0.95; return "Lo pensó y aceptó. Cobraste hoy, con todos los papeles."; } return "No quiso: en blanco no le cierra. Sigue debiendo."; } } ],
    vence: 1 },
  inspeccionTrabajo: { quien: "marta", lugar: "galpon", plazo: 0, buena: 0, vuelve: 1, titulo: "Inspección del Ministerio de Trabajo", texto: () => "Dos inspectores piden el libro de sueldos y hablan con la gente, uno por uno, lejos tuyo.",
    op: [
      { t: "Regularizar a todos y pagar la multa", d: 3, c: s => W(s) * 0.5, tags: "re++ marta+ walter+", f: s => { pagar(s, W(s) * 0.5); blanquear(s); mover(s, "regla", 12); rel(s, "marta", 5); rel(s, "walter", 5); return "Multa pagada y todos en blanco. Los sueldos vuelven a costar lo que cuestan."; } },
      { t: "Discutir el acta con el abogado", d: 5, c: s => W(s) * 0.08, tags: "!Riesgo_de_multa_mayor", f: s => { pagar(s, W(s) * 0.08); if (rand(s) < 0.35) return "El acta tenía errores y se cayó. Seguís como estabas, con el Ministerio mirándote."; luego(s, 3, { caja: -W(s) * 0.9, debe: W(s) * 0.5, msg: "Quedó firme la multa del Ministerio de Trabajo, con recargos." }); return "El abogado ganó tiempo. La multa va a llegar igual, más grande."; } } ],
    vence: s => { const x = W(s) * 0.8; blanquear(s); s.caja -= x; s.gastoMes += x; mover(s, "regla", -6); return "Nadie atendió a los inspectores. Multa completa y regularización de oficio."; } },
  juicioMono: { quien: "marta", lugar: "oficina", plazo: 1, buena: 0, vuelve: 1, titulo: "El monotributista se fue y mandó carta documento", texto: s => "Reclama que era empleado: aguinaldos, vacaciones, aportes y las multas de la ley. Su abogado arregla por " + plata(s.sueldo * 5) + ".",
    op: [
      { t: "Arreglar ahora", d: 2, c: s => s.sueldo * 5, tags: "", f: s => { pagar(s, s.sueldo * 5); return "Firmaron. Lo que te ahorraste en cargas lo pagaste junto, y algo más."; } },
      { t: "Ir a juicio", d: 4, tags: "!Riesgo_de_sentencia", f: s => { if (rand(s) < 0.25) luego(s, 5, { msg: "Ganaste el juicio del monotributista. Es raro, pero pasa." }); else luego(s, 4, { caja: -s.sueldo * 10, debe: s.sueldo * 5, msg: "Perdiste el juicio del monotributista: relación de dependencia probada, con multas y costas." }); return "Tenía horario, jefe y uniforme. Tu abogado no es optimista."; } } ],
    vence: s => { luego(s, 3, { caja: -s.sueldo * 11, debe: s.sueldo * 5, msg: "El reclamo del monotributista salió en rebeldía: pagás todo." }); return "La carta documento del monotributista venció sin respuesta."; } },
  corteLuz: { quien: "tito", lugar: "calle", plazo: 0, buena: 0, gris: 1, titulo: "Vinieron a cortarte la luz", texto: s => "Hay dos facturas atrasadas: " + plata(W(s) * 0.12) + ". La cuadrilla ya tiene la escalera apoyada. El que anota dice, sin mirarte: «Con " + plata(W(s) * 0.02) + " yo paso de nuevo en un mes.»",
    op: [
      { t: "Pagar las dos facturas ahora", d: 1, c: s => W(s) * 0.12, tags: "", f: s => { pagar(s, W(s) * 0.12); return "Transferiste delante de ellos. Guardaron la escalera."; } },
      { t: "Darle lo que pide y ganar un mes", d: 0, c: s => W(s) * 0.02, tags: "re- !Vuelve_en_un_mes", f: s => { torcer(s); pagar(s, W(s) * 0.02); mover(s, "regla", -4); luego(s, 1, { caja: -W(s) * 0.14, debe: W(s) * 0.12, msg: "Pasó el mes: hubo que pagar la luz atrasada igual, con recargo." }); return "Se fueron. La deuda sigue ahí, y ahora también le debés un favor a alguien que no conocés."; } },
      { t: "Que corten: alquilar un generador", d: 2, c: s => W(s) * 0.05, tags: "eq-", f: s => { pagar(s, W(s) * 0.05); durante(s, 1, { cap: 0.8 }); mover(s, "equipo", -3); luego(s, 1, { caja: -W(s) * 0.15, debe: W(s) * 0.12, msg: "Pagaste la luz atrasada y la reconexión." }); return "Un mes a generador, con ruido, nafta y la mitad de las luces."; } } ],
    vence: 2 },
  muni: { quien: "marta", lugar: "calle", plazo: 0, buena: 0, gris: 1, titulo: "Cayó un inspector de la municipalidad", texto: s => "El entrepiso no tiene final de obra y la habilitación está vencida. Corresponde clausura preventiva. Cierra la carpeta y dice: «Esto se puede arreglar hoy, entre nosotros, por " + plata(W(s) * 0.06) + ".»",
    op: [
      { t: "Bancarte la clausura y hacer el trámite", d: 6, c: s => W(s) * 0.1, tags: "re++ marta+", f: s => { pagar(s, W(s) * 0.1); durante(s, 1, { cap: 0.7 }); mover(s, "regla", 10); rel(s, "marta", 5); return "Diez días con la faja en el portón. Planos, arquitecto y sellado. No vuelven más por eso."; } },
      { t: "Arreglarlo «entre nosotros»", d: 0, c: s => W(s) * 0.06, tags: "re-- marta-- !Puede_volver", f: s => { torcer(s); pagar(s, W(s) * 0.06); mover(s, "regla", -8); rel(s, "marta", -10); if (rand(s) < 0.5) luego(s, 3, { carta: "muniVuelve" }); return "Se fue sin labrar el acta. El entrepiso sigue igual de flojo de papeles."; } },
      { t: "Pedir plazo con un gestor", d: 3, c: s => W(s) * 0.04, tags: "", f: s => { pagar(s, W(s) * 0.04); if (rand(s) < 0.55) { mover(s, "regla", 4); luego(s, 4, { caja: -W(s) * 0.08, msg: "Venció el plazo de la municipalidad: pagaste el final de obra." }); return "El gestor consiguió 90 días para presentar los planos."; } durante(s, 1, { cap: 0.7 }); return "No hubo plazo. Clausura de diez días igual."; } } ],
    vence: s => { durante(s, 1, { cap: 0.6 }); mover(s, "regla", -6); return "Nadie atendió al inspector municipal. Clausuró, y levantar la faja tardó más de lo normal."; } },
  muniVuelve: { quien: "marta", lugar: "calle", plazo: 0, buena: 1, vuelve: 1, gris: 1, titulo: "Volvió la municipalidad, con otro inspector", texto: s => "Este sabe lo del anterior, y sabe que pagaste. Ahora son " + plata(W(s) * 0.1) + ".",
    op: [
      { t: "Pagar de nuevo", d: 0, c: s => W(s) * 0.1, tags: "re-- marta-- !Va_a_volver", f: s => { torcer(s); pagar(s, W(s) * 0.1); mover(s, "regla", -8); rel(s, "marta", -10); luego(s, 3, { carta: "muniVuelve" }); return "Pagaste. Ya sos un cliente fijo."; } },
      { t: "Cortarla: regularizar el entrepiso ahora", d: 6, c: s => W(s) * 0.15, tags: "re++ marta++", f: s => { pagar(s, W(s) * 0.15); durante(s, 1, { cap: 0.7 }); mover(s, "regla", 12); rel(s, "marta", 8); s.torcido = Math.max(0, (s.torcido || 0) - 1); return "Clausura, planos y sellado. Salió más caro que la primera vez, y se terminó."; } },
      { t: "Denunciarlo", d: 5, tags: "re+ marta+ !Riesgo_de_represalia", f: s => { mover(s, "regla", 6); rel(s, "marta", 6); if (rand(s) < 0.5) { durante(s, 1, { cap: 0.6 }); return "Hiciste la denuncia. A la semana tenías clausura por «riesgo estructural»."; } return "Hiciste la denuncia. Lo trasladaron. Nadie más vino."; } } ],
    vence: 0 },
  reetiquetar: { quien: "tito", lugar: "deposito", plazo: 0, buena: 1, gris: 1, titulo: "Hay mercadería que vence en quince días", texto: s => "Compraste de más y no salió. Es un décimo del stock, " + plata(s.stock * 0.1 * s.costo) + " al costo. Tito lo dice despacio: «Etiqueta nueva y sale. Nadie se da cuenta.»",
    op: [
      { t: "Reetiquetar y vender como si nada", d: 1, tags: "!Riesgo_con_los_clientes", f: s => { torcer(s); s.flags.negro = 1; mover(s, "regla", -6); if (rand(s) < 0.4) { mover(s, "clientes", -12); rel(s, "ernesto", -15); mover(s, "regla", -8); return "Un cliente lo notó y lo subió al grupo de comerciantes, con foto."; } return "Salió toda. Esta vez nadie miró la fecha."; } },
      { t: "Liquidarla al costo, avisando que vence", d: 2, tags: "cl+", f: s => { const u = s.stock * 0.1; s.stock -= u; s.caja += u * s.costo * 0.9; s.ventaExtra += u * s.costo * 0.9; mover(s, "clientes", 2); return "Salió casi toda, sin ganancia. Los clientes agradecen que avises."; } },
      { t: "Donarla y darla de baja", d: 1, tags: "eq+", f: s => { s.stock *= 0.9; mover(s, "equipo", 3); return "Fue al comedor del barrio. Una pérdida que se puede contar en la mesa."; } } ],
    vence: s => { s.stock *= 0.9; return "La mercadería por vencer se venció en el galpón. Hubo que tirarla."; } },
  precios: { fija: 1, op: [{ t: "No tocarlos", v: 1 }, { t: "Acompañar la inflación", v: 1.02 }, { t: "Subir 6%", v: 1.06 }] },
  reponer: { fija: 1, op: [{ t: "Poco", v: 0.75 }, { t: "Lo justo", v: 1.15 }, { t: "De más", v: 1.8 }] }
};
const MAZO = ["cbu", "cheque", "renuncia", "arca", "ml", "plazo", "dolar", "credito", "rotura", "paro", "competidor", "licencia", "adelanto", "juicio", "moroso", "feria", "negro", "comision", "sistema", "tormenta",
  "habilitacion", "alquiler", "robo", "adelantoSueldo", "accidente", "fallada", "luz", "moratoria", "limite", "hijo", "exclusiva", "facturador",
  "inundacion", "granizo", "incendio", "sequia", "rayo"];
const FIJAS = { 0: "vacaciones", 2: "paritaria", 5: "aguinaldo", 8: "paritaria", 11: "aguinaldo" };

// ---- what you start yourself. It takes days, and days are what you do not have.
const HACER = {
  vender: { t: "Salir a vender una semana", que: "Visitar clientes nuevos y viejos.", d: 7, tags: "cl++", cada: 2, f: s => { mover(s, "clientes", 5); return "Una semana de ruta. Volviste con pedidos y dos clientes nuevos."; } },
  ernesto: { t: "Almorzar con Don Ernesto", que: "Lo que se arregla comiendo no se rompe por WhatsApp.", d: 3, c: s => s.sueldo * 0.1, tags: "ernesto++", cada: 3, f: s => { pagar(s, s.sueldo * 0.1); rel(s, "ernesto", 9); return "Asado, sobremesa larga y un pedido que no esperabas."; } },
  equipo: { t: "Asado con el equipo", que: "Un viernes al mediodía, pagás vos.", d: 2, c: s => s.sueldo * 0.25, tags: "eq+ walter+ tito+", cada: 3, f: s => { pagar(s, s.sueldo * 0.25); mover(s, "equipo", 5); rel(s, "walter", 4); rel(s, "tito", 3); return "Se habló de todo menos de trabajo. Sirve más que una reunión."; } },
  papeles: { t: "Sentarte con Marta a ordenar papeles", que: "Lo que venís pateando desde marzo del año pasado.", d: 5, tags: "re++ marta++", cada: 2, f: s => { mover(s, "regla", 7); rel(s, "marta", 7); return "Cinco días aburridísimos. Quedaste al día."; } },
  proveedor: { t: "Ir a la fábrica de tu proveedor", que: "Conocer al jefe de Sergio y pelear condiciones.", d: 4, tags: "sergio+", cada: 4, f: s => { rel(s, "sergio", 8); if (s.gente.sergio > 65) { durante(s, 3, { costoCompra: 0.97 }); return "Te conocen la cara. Tres meses con 3% de descuento."; } return "Te atendieron bien. Todavía no sos de los que consiguen descuento."; } },
  banco: { t: "Tomar un café con Paula", que: "Contarle cómo venís antes de necesitarla.", d: 2, tags: "paula++", cada: 3, f: s => { rel(s, "paula", 9); return "Le contaste los números. Cuando la llames apurado, va a atender."; } },
  tito: { t: "Enseñarle a Tito lo que sólo sabés vos", que: "Precios, clientes difíciles, el banco.", d: 6, tags: "tito+++", cada: 4, f: s => { rel(s, "tito", 14); return "Seis días a la par. Ahora resuelve mejor lo que le delegás."; } },
  contratar: { t: "Tomar una persona más", que: "Más manos para entregar. Un sueldo más todos los meses.", d: 4, c: s => s.sueldo * 0.5, tags: "", cada: 1, f: s => { pagar(s, s.sueldo * 0.5); s.personas += 1; return "Arranca el lunes. Tarda un mes en rendir."; } },
  blanquear: { t: "Enderezar lo que quedó torcido", que: "Poner en blanco y en regla lo que hiciste por la banquina, antes de que sea costumbre.", d: 4, c: s => W(s) * 0.15, tags: "re++ marta++ walter+", cada: 1, f: s => { pagar(s, W(s) * 0.15); blanquear(s); s.torcido = Math.max(0, (s.torcido || 0) - 2); s.corregidas = (s.corregidas || 0) + 1; mover(s, "regla", 10); rel(s, "marta", 8); rel(s, "walter", 4); return "Altas, recibos, aportes y lo que había quedado torcido, al día. Sale caro y dormís mejor."; } },
  despedir: { t: "Despedir a una persona", que: "Un sueldo menos. Se paga indemnización.", d: 2, c: s => s.sueldo * 2.5, tags: "eq--- walter---", cada: 1, f: s => { pagar(s, s.sueldo * 2.5); s.personas -= 1; mover(s, "equipo", -12); rel(s, "walter", -14); return "Lo llamaste a la oficina. El galpón quedó en silencio toda la tarde."; } }
};

// Every time the owner takes the crooked way it is counted. Once is a bad month. Three uncorrected is how the company works.
function torcer(s) { s.veces = (s.veces || 0) + 1; s.torcido = (s.torcido || 0) + 1; }
const costumbre = s => (s.torcido || 0) >= 3;
function blanquear(s) {
  if (s.flags.negroSueldo) { s.sueldo /= 0.93; delete s.flags.negroSueldo; }
  if (s.monos) { s.sueldo *= s.personas / (s.personas - 0.3 * s.monos); s.monos = 0; }
}
const apretado = s => s.deuda > limite(s) * 0.55 || s.ahogo > 0;
// When each grey matter turns up. Only the state decides, never the dice, so a company that is doing well never sees them.
const GRIS = {
  medioBlanco: s => apretado(s) && !s.flags.negroSueldo,
  monotributo: s => (s.deuda > 0 || s.caja < W(s) * 0.6) && capacidad(s) < demandaEsperada(s) * 0.97,
  cobroNegro: s => s.deuda > limite(s) * 0.3 && s.gente.ernesto > 30,
  corteLuz: s => s.deuda > limite(s) * 0.45,
  muni: s => s.regla < 58,
  reetiquetar: s => s.stock > demandaEsperada(s) * 1.2 && (s.deuda > 0 || s.caja < W(s))
};
const enGris = s => [s.flags.negroSueldo ? "Un tercio de cada sueldo va por afuera" : "", s.monos ? (s.monos === 1 ? "Un empleado factura" : s.monos + " empleados facturan") + " como monotributista" : ""].filter(Boolean);
function nueva(clave, semilla, origen, promesas, nombre) {
  const e = EMPRESAS[clave];
  const s = { v: 2, clave, semilla, rng: semilla | 0, mes: 0, dueno: nombre || "", origen, promesas: promesas || [], nombre: e.nombre, fabrica: e.fabrica, unidad: e.unidad, D: e.D, capPer: e.capPer, costo: e.costo, precio: e.costo * (1 + e.margen), margen0: e.margen,
    personas: e.personas, personas0: e.personas, sueldo: e.sueldo, sueldo0: e.sueldo, alquiler: e.alquiler, caja: e.caja, deuda: 0, stock: e.D * 0.2, ipc: 1,
    aCobrar: e.D * e.costo * (1 + e.margen) * 0.4, cuotas: [], clientes: 72, equipo: 68, regla: 74, gente: { tito: 62, marta: 58, walter: 52, paula: 50, ernesto: 58, sergio: 52 },
    stats: { deleg: 0, venc: 0 }, mods: [], pend: [], flags: {}, hist: [], hechas: {}, gastoMes: 0, ventaExtra: 0, extraCobrar: 0, plan: { precio: 1, compra: 1 }, dias: DIAS, bandeja: [], delegadas: 0,
    fase: "mes", ultimo: null, informe: null, ahogo: 0, fin: null, titulares: [] };
  if (ORIGENES[origen]) ORIGENES[origen].f(s);
  for (const k of ["clientes", "equipo", "regla"]) s[k] = clamp(Math.round(s[k]), 0, 100);
  for (const k in s.gente) s.gente[k] = clamp(s.gente[k], 0, 100);
  s.clientes0 = s.clientes;
  const m = MAZO.slice();
  for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  s.mazo = m; s.valor0 = s.valorAntes = valor(s);
  repartir(s);
  return s;
}
function repartir(s) {
  const fija = FIJAS[s.mes], n = 3 + (s.mes >= 6 ? 1 : 0) - (fija ? 1 : 0);
  if (fija) s.bandeja.push({ id: fija, edad: 0 });
  for (let i = 0; i < n && s.mazo.length; i++) { const id = s.mazo.shift(); if (id === "renuncia" && s.flags.sinTito) continue; s.bandeja.push({ id, edad: 0 }); }
  s.gris = s.gris || {};
  const k = ["reetiquetar", "muni", "corteLuz", "cobroNegro", "monotributo", "medioBlanco"].sort((a, b) => (s.gris[a] ?? -99) - (s.gris[b] ?? -99)).find(k => (s.gris[k] === undefined || s.mes - s.gris[k] >= 4) && !s.bandeja.some(b => b.id === k) && GRIS[k](s));
  if (k && s.mes > 0) { s.gris[k] = s.mes; s.bandeja.push({ id: k, edad: 0 }); }
  s.dias = DIAS; s.delegadas = 0; s.fase = "mes";
}
const alcanza = (s, o) => (!o.si || o.si(s)) && (!o.c || o.c(s) <= s.caja + Math.max(0, limite(s) - s.deuda)) && (o.d || 0) <= s.dias;
function anotar(s, antes, texto, titulo) {
  const d = { caja: s.caja - antes.caja, clientes: s.clientes - antes.clientes, equipo: s.equipo - antes.equipo, regla: s.regla - antes.regla, gente: {} };
  for (const k in s.gente) if (s.gente[k] !== antes.gente[k]) d.gente[k] = s.gente[k] - antes.gente[k];
  s.ultimo = { texto, d, titulo }; s.fase = "resultado";
}
const foto = s => ({ caja: s.caja, clientes: s.clientes, equipo: s.equipo, regla: s.regla, gente: Object.assign({}, s.gente) });
function decidir(s, n, i) {
  const item = s.bandeja[n], carta = CARTAS[item.id], o = carta.op[i], antes = foto(s);
  s.dias -= o.d || 0;
  const texto = o.f(s);
  s.bandeja.splice(n, 1);
  anotar(s, antes, texto, typeof carta.titulo === "function" ? carta.titulo(s) : carta.titulo);
}
const puedeDelegar = s => !s.flags.sinTito && s.delegadas < 2;
function delegar(s, n) {
  const item = s.bandeja[n], carta = CARTAS[item.id], antes = foto(s);
  const posibles = carta.op.map((o, i) => i).filter(i => (!carta.op[i].si || carta.op[i].si(s)) && (!carta.op[i].c || carta.op[i].c(s) <= s.caja + Math.max(0, limite(s) - s.deuda)));
  let i = posibles.includes(carta.buena) && rand(s) < 0.3 + s.gente.tito / 180 ? carta.buena : posibles[Math.floor(rand(s) * posibles.length)];
  if (i === undefined) i = carta.op.length - 1;
  const texto = carta.op[i].f(s);
  s.delegadas++; if (s.stats) s.stats.deleg++; rel(s, "tito", s.delegadas > 1 ? -4 : -1);
  s.bandeja.splice(n, 1);
  anotar(s, antes, "Tito eligió: «" + carta.op[i].t + "». " + texto, typeof carta.titulo === "function" ? carta.titulo(s) : carta.titulo);
}
const puedeHacer = (s, k) => { const h = HACER[k]; return (s.hechas[k] === undefined || s.mes - s.hechas[k] >= h.cada) && h.d <= s.dias && (!h.c || h.c(s) <= s.caja + Math.max(0, limite(s) - s.deuda)) && (k !== "despedir" || s.personas > 3) && (k !== "tito" || !s.flags.sinTito) && (k !== "blanquear" || enGris(s).length > 0 || (s.torcido || 0) > 0); };
function hacer(s, k) {
  const h = HACER[k], antes = foto(s);
  s.dias -= h.d; s.hechas[k] = s.mes;
  anotar(s, antes, h.f(s), h.t);
}
function seguir(s) {
  if (s.fase === "resultado") { s.ultimo = null; s.fase = "mes"; }
  else if (s.fase === "informe") { if (s.fin) s.fase = "fin"; else repartir(s); }
}
function vistaPrevia(s) { const c = JSON.parse(JSON.stringify(s)); c.bandeja = []; cerrarMes(c, true); return c.informe; }

function cerrarMes(s, prueba) {
  const notas = [], antes = s.hist.length ? s.hist[s.hist.length - 1].indice : 100, antesN = foto(s);
  // what nobody decided
  for (const item of s.bandeja) item.edad++;
  for (const item of s.bandeja.filter(it => it.edad > (CARTAS[it.id].plazo || 0))) {
    const c = CARTAS[item.id], t = typeof c.titulo === "function" ? c.titulo(s) : c.titulo;
    const texto = typeof c.vence === "function" ? c.vence(s) : "Nadie decidió «" + t + "». " + c.op[c.vence].f(s);
    rel(s, c.quien, -5); notas.push(texto); item.fuera = 1; if (s.stats && !prueba) s.stats.venc++;
  }
  s.bandeja = s.bandeja.filter(it => !it.fuera);
  for (const item of s.bandeja) rel(s, CARTAS[item.id].quien, -3);
  // what was coming
  for (const p of s.pend) p.en--;
  for (const p of s.pend.filter(p => p.en <= 0)) {
    if (p.caja) { s.caja += p.caja; if (p.caja < 0) s.gastoMes -= p.caja; }
    for (const k of ["clientes", "equipo", "regla"]) if (p[k]) mover(s, k, p[k]);
    if (p.sueldo) s.sueldo *= p.sueldo;
    if (p.carta && !s.bandeja.some(b => b.id === p.carta)) s.bandeja.push({ id: p.carta, edad: 0, vuelve: 1 });
    if (p.msg) notas.push(p.msg);
  }
  s.pend = s.pend.filter(p => p.en > 0);
  // prices and purchases, as planned
  s.ipc *= 1 + TASAS.inflacion; s.costo *= 1 + TASAS.inflacion; s.alquiler *= 1 + TASAS.inflacion;
  s.precio *= CARTAS.precios.op[s.plan.precio].v;
  if (s.plan.precio === 0) mover(s, "clientes", 1); else if (s.plan.precio === 2) mover(s, "clientes", -3);
  const comprado = compra(s, CARTAS.reponer.op[s.plan.compra].v), costoCompra = comprado * s.costo * mult(s, "costoCompra") * (1.03 - s.gente.sergio * 0.0006);
  s.stock += comprado;
  const ref = s.costo * (1 + s.margen0), demanda = demandaEsperada(s) * Math.pow(ref / s.precio, s.precio > ref ? 3 : 1.4), cap = capacidad(s);
  const vendido = Math.max(0, Math.min(demanda, s.stock, cap));
  s.stock -= vendido;
  const falto = demanda > 0 ? (demanda - vendido) / demanda : 0;
  if (falto > 0.08) { mover(s, "clientes", -Math.round(falto * 22)); rel(s, "ernesto", -Math.round(falto * 14)); notas.push(vendido >= cap - 1 ? "No diste abasto: quedaron pedidos sin entregar y algunos clientes compraron en otro lado." : "Te quedaste sin mercadería: quedaron pedidos sin entregar."); }
  const ventas = vendido * s.precio, cmv = vendido * s.costo;
  const comision = s.flags.ml ? ventas * 0.107 * TASAS.comisionML : 0, sueldos = W(s), impuestos = ventas * 0.08, interes = s.deuda * TASAS.descubierto;
  const cuotas = s.cuotas.reduce((t, c) => t + c.monto, 0), cuotaInt = s.cuotas.reduce((t, c) => t + c.monto - c.cap, 0);
  s.cuotas.forEach(c => c.n--); s.cuotas = s.cuotas.filter(c => c.n > 0);
  s.caja += ventas * 0.6 + s.aCobrar - s.extraCobrar;
  s.caja -= costoCompra + sueldos + s.alquiler + impuestos + comision + interes + cuotas;
  s.aCobrar = ventas * 0.4 + s.extraCobrar; s.extraCobrar = 0;
  if (s.caja > 0 && s.deuda > 0) { const x = Math.min(s.caja, s.deuda); s.caja -= x; s.deuda -= x; }
  if (s.caja < 0) { s.deuda -= s.caja; s.caja = 0; }
  if (s.deuda > limite(s)) { s.ahogo++; mover(s, "equipo", -12); mover(s, "regla", -6); rel(s, "walter", -10); rel(s, "paula", -8); s.deuda *= 1.03; s.flags.sueldoTarde = 1; notas.push("No alcanzó ni con el descubierto: pagaste los sueldos tarde y en partes."); }
  else { s.ahogo = 0; if (s.deuda > 0) notas.push("Cerraste el mes usando " + plata(s.deuda) + " de descubierto, al 5% mensual."); }
  // people have their own momentum
  if (s.sueldo / s.sueldo0 / s.ipc < 0.93) { mover(s, "equipo", -3); rel(s, "walter", -3); notas.push("Los sueldos quedaron atrás de la inflación y se nota en el ánimo."); }
  if (s.gente.walter > 70) mover(s, "equipo", 1); else if (s.gente.walter < 30) { mover(s, "equipo", -2); if (rand(s) < 0.35) { durante(s, 1, { cap: 0.72 }); notas.push("Walter llamó a trabajar a reglamento. El mes que viene sale todo más lento."); } }
  if (s.gente.marta > 70) mover(s, "regla", 1); else if (s.gente.marta < 30) mover(s, "regla", -2);
  if (s.equipo < 30 && s.personas > 3 && rand(s) < 0.5) { s.personas--; notas.push("Renunció una persona del equipo. No aguantó más."); }
  if (s.regla < 30 && rand(s) < 0.4) { const x = W(s) * 0.4; s.caja -= x; s.gastoMes += x; if (s.caja < 0) { s.deuda -= s.caja; s.caja = 0; } mover(s, "regla", 10); notas.push("Te embargaron " + plata(x) + " de la cuenta por deudas impositivas."); }
  if (s.flags.sistema) mover(s, "regla", 1);
  // what is in the grey zone wears the papers down, and sooner or later somebody looks
  if (costumbre(s) && !prueba) {
    mover(s, "regla", -3); rel(s, "marta", -4);
    if (!s.flags.costumbre) { s.flags.costumbre = 1; notas.push("Ya no es una excepción: en el rubro se sabe cómo trabaja la empresa. Marta pidió hablar con vos."); }
  }
  if ((enGris(s).length || costumbre(s)) && !prueba) {
    mover(s, "regla", enGris(s).length ? -2 : 0);
    const esta = id => s.bandeja.some(b => b.id === id) || s.pend.some(p => p.carta === id);
    if (!esta("inspeccionTrabajo") && enGris(s).length && rand(s) < 0.1 + (s.gente.walter < 35 ? 0.08 : 0) + (costumbre(s) ? 0.12 : 0)) luego(s, 1, { carta: "inspeccionTrabajo" });
    else if (s.monos && !esta("juicioMono") && rand(s) < 0.08 && s.personas > 3) { s.sueldo *= (s.personas - 0.7) / (s.personas - 1) ; s.personas -= 1; s.monos -= 1; luego(s, 1, { carta: "juicioMono" }); }
  }
  if (s.dias >= 8 && !prueba) { mover(s, "equipo", 1); }
  s.mods.forEach(m => m.meses--); s.mods = s.mods.filter(m => m.meses > 0);
  let resultado = valor(s) - s.valorAntes;
  if (s.flags.socioTito && resultado > 0) { const x = resultado * 0.08; s.caja -= x; resultado -= x; notas.push("Tito se llevó " + plata(x) + " por su parte de la ganancia."); }
  const visto = ventas + s.ventaExtra - cmv - sueldos - s.alquiler - impuestos - comision - interes - cuotaInt - s.gastoMes;
  const ahora = indice(s), d = ahora - antes;
  const sevieneMes = s.mes + 1, seviene = [];
  if (FIJAS[sevieneMes]) seviene.push({ paritaria: "En " + MESES[sevieneMes] + " cierra la paritaria.", aguinaldo: "En " + MESES[sevieneMes] + " se paga el aguinaldo: " + plata(W(s) / 2) + ".", vacaciones: "" }[FIJAS[sevieneMes]]);
  if (s.bandeja.length) seviene.push("Arrastrás " + s.bandeja.length + (s.bandeja.length === 1 ? " problema sin decidir." : " problemas sin decidir."));
  if (s.deuda > limite(s) * 0.7) seviene.push("Estás cerca del tope del descubierto.");
  s.informe = { mes: s.mes, ventas: ventas + s.ventaExtra, cmv, sueldos, gastos: s.alquiler + comision + s.gastoMes, impuestos, interes: interes + cuotaInt, otros: resultado - visto, resultado, caja: s.caja, deuda: s.deuda, indice: ahora, d, notas, seviene: seviene.filter(Boolean),
    dClientes: s.clientes - antesN.clientes, dEquipo: s.equipo - antesN.equipo, dRegla: s.regla - antesN.regla, titular: titular(s, d, notas) };
  if (prueba) return;
  s.hist.push({ mes: s.mes, indice: ahora, color: d > 1 ? "v" : d < -1 ? "r" : "a" });
  s.valorAntes = valor(s); s.gastoMes = 0; s.ventaExtra = 0;
  s.mes++; s.fase = "informe";
  if (s.ahogo >= 4) s.fin = "concurso"; else if (s.mes >= 12) s.fin = "año";
}
// What the trade says about you this month, in the group chat everybody reads.
function titular(s, d, notas) {
  const n = EMPRESAS[s.clave].corto.replace(/^(EL|LA) /, m => m[0] + m.slice(1).toLowerCase()).replace(/[A-ZÁÉÍÓÚÑ]+$/, m => m[0] + m.slice(1).toLowerCase());
  const tiene = t => notas.some(x => x.includes(t));
  if (tiene("Ya no es una excepción")) return "«Con " + n + " todo se arregla por abajo de la mesa, dicen.»";
  if (tiene("sueldos tarde")) return "«En " + n + " cobraron en cuotas. Ojo al fiarles.»";
  if (tiene("embarg")) return "«A " + n + " le embargaron la cuenta, me contó el del banco.»";
  if (tiene("reglamento") || tiene("Walter paró")) return "«En " + n + " están a reglamento. Si necesitás entrega rápida, buscá otro.»";
  if (tiene("sin mercadería") || tiene("No diste abasto")) return "«¿Alguien más le compra a " + n + "? A mí me dejaron sin entrega.»";
  if (tiene("Renunció")) return "«Se está yendo gente de " + n + ". Algo pasa ahí.»";
  if (tiene("feria")) return "«Los de " + n + " la rompieron en la feria.»";
  if (d > 4) return "«" + n + " anda bien, eh. Camión nuevo no, pero casi.»";
  if (d > 1) return "«" + n + " entregó todo en fecha otra vez.»";
  if (d < -6) return "«Dicen que " + n + " no llega a fin de año.»";
  if (d < -1) return "«A " + n + " lo veo complicado este mes.»";
  return "«De " + n + " no hay novedades. En este país, eso es una buena noticia.»";
}
function promesasCumplidas(s) { return s.promesas.map(k => ({ k, t: PROMESAS[k].t, ok: !!PROMESAS[k].ok(s) })); }
function puntaje(s) { return Math.round((indice(s) + promesasCumplidas(s).reduce((t, p) => t + (p.ok ? 6 : -6), 0) - (costumbre(s) ? 10 : 0)) * 10) / 10; }
// How the year reads, in one line: never, once or twice, corrected, or a habit.
function banquina(s) {
  const v = s.veces || 0;
  if (!v) return "No fuiste ni una vez por la banquina.";
  const base = "Fuiste " + v + (v === 1 ? " vez" : " veces") + " por la banquina";
  if (costumbre(s)) return base + " y se te hizo costumbre: −10.";
  return base + ((s.corregidas || 0) ? " y lo enderezaste." : ". A veces no queda otra.");
}
function titulo(s) {
  const i = puntaje(s);
  if (s.fin === "concurso") return ["No pudiste sostenerla", "Cuatro meses seguidos sin poder pagar los sueldos. Te sentás con el banco y los proveedores a ver cómo se arregla cada deuda."];
  if (i < 50) return ["Llegaste, pero en rojo", "La empresa sigue abierta y vale menos de la mitad que en enero. Toca achicar y renegociar."];
  if (i < 90) return ["Aguantaste achicándote", "Terminaste el año con la persiana arriba y la empresa más chica."];
  if (i < 110) return ["Empataste el año", "Terminaste más o menos donde empezaste. En este país, eso es trabajo."];
  if (i < 135) return ["Creciste en un año difícil", "La empresa vale más que en enero, descontada la inflación."];
  return ["La rompiste", "Muy pocos dueños cierran un año así."];
}
// What a year can earn. Each one is a fact about the run, never an opinion.
const LOGROS = {
  persiana: ["Persiana arriba", "Llegar a diciembre.", s => s.fin === "año"],
  palabra: ["Palabra", "Cumplir las tres promesas.", s => s.fin === "año" && promesasCumplidas(s).length === 3 && promesasCumplidas(s).every(p => p.ok)],
  cbu: ["No me la creí", "Llamar antes de pagar a una cuenta nueva.", s => !!s.flags.cbuOk],
  limpio: ["Ni un peso al banco", "Terminar el año sin descubierto ni créditos.", s => s.fin === "año" && s.deuda < 1000 && !s.cuotas.some(c => c.banco)],
  blanco: ["Todo en blanco", "Terminar con «En regla» en 80 o más, sin comprar en negro.", s => s.fin === "año" && !s.flags.negro && s.regla >= 80],
  equipo: ["Nadie se bajó", "Terminar con todo el equipo y con Tito.", s => s.fin === "año" && s.personas >= s.personas0 && !s.flags.sinTito],
  verde: ["Año verde", "Ocho meses o más cerrando para arriba.", s => s.hist.filter(h => h.color === "v").length >= 8],
  solo: ["Con mis manos", "Terminar el año sin delegar nada.", s => s.fin === "año" && s.stats && s.stats.deleg === 0],
  aldia: ["Nada en el cajón", "Terminar el año sin dejar vencer un problema.", s => s.fin === "año" && s.stats && s.stats.venc === 0],
  zafaste: ["Zafaste", "Pagar sueldos tarde alguna vez y llegar igual a diciembre.", s => s.fin === "año" && !!s.flags.sueldoTarde],
  rompiste: ["La rompiste", "Terminar en 135 o más.", s => s.fin === "año" && puntaje(s) >= 135],
  derecho: ["Derecho viejo", "Llegar a diciembre sin ir ni una vez por la banquina.", s => s.fin === "año" && !(s.veces || 0)],
  enderezo: ["Lo enderecé", "Ir por la banquina, corregirlo y terminar sin que sea costumbre.", s => s.fin === "año" && (s.veces || 0) > 0 && (s.corregidas || 0) > 0 && !costumbre(s)],
  serrana: ["Dulce de leche", "Llegar a diciembre con la fábrica.", s => s.fin === "año" && s.clave === "serrana"]
};
function logros(s) { return Object.keys(LOGROS).filter(k => { try { return LOGROS[k][2](s); } catch (e) { return false; } }); }
// The same company and the same deck of problems, for someone else to play.
function codigo(s) { return s.clave[0].toUpperCase() + "-" + (s.semilla >>> 0).toString(36).toUpperCase(); }
function deCodigo(t) { const m = String(t || "").trim().toUpperCase().match(/^([TS])-?([0-9A-Z]{1,7})$/); if (!m) return null; const n = parseInt(m[2], 36); return n > 0xFFFFFFFF ? null : { clave: m[1] === "T" ? "trebol" : "serrana", semilla: n | 0 }; }
function compartir(s) {
  const c = { v: "🟩", a: "🟨", r: "🟥" }, p = promesasCumplidas(s);
  return "PymeSim · " + s.nombre + "\n" + s.hist.map(h => c[h.color]).join("") + "\nArranqué en 100 y terminé en " + puntaje(s).toLocaleString("es-AR") + ": " + titulo(s)[0].toLowerCase() + "." +
    (p.length ? "\nPromesas cumplidas: " + p.filter(x => x.ok).length + " de " + p.length + "." : "") + "\n" + banquina(s) + "\n¿Vos llegás a diciembre? Jugá la misma partida con el código " + codigo(s) + ".";
}
if (typeof module !== "undefined") module.exports = { alcanza, nueva, decidir, delegar, puedeDelegar, hacer, puedeHacer, seguir, cerrarMes, vistaPrevia, indice, puntaje, CARTAS, HACER, EMPRESAS, ORIGENES, PROMESAS, GENTE, titulo, compartir, valor, limite, promesasCumplidas, enGris, GRIS, banquina, costumbre, blanquear, LOGROS, logros, codigo, deCodigo };
