"use client"

import NovedadesPopup from "./NovedadesPopup"
import AvisosCredencial from "./AvisosCredencial"
import { abiertaComoAplicacion } from "./instalacion"

import {
  FormEvent,
  UIEvent,
  useEffect,
  useRef,
  useState,
} from "react"

import QRCode from "qrcode"

type MensajePrivado = {id:string;titulo:string;mensaje:string;creado_en:string;mostrar_una_vez?:boolean}
const SALUDOS_ANO_NUEVO_2027_IDS = new Set(["4e5ee554-d248-42d3-bb3e-ea4279b258ec", "6f69a4b4-cfb7-4a4d-9747-e7bd2ecc1ca5", "682489e0-582d-4c17-bb52-08eb5b17ee88"])
const TITULO_BIENVENIDA_2027 = "¡Te damos la bienvenida a RENACLI!"
function esBienvenida2027(m:MensajePrivado){return m.id.startsWith("20270101-")&&m.titulo===TITULO_BIENVENIDA_2027&&m.mostrar_una_vez===true}
function esSaludo2027(m:MensajePrivado){return SALUDOS_ANO_NUEVO_2027_IDS.has(m.id)||esBienvenida2027(m)}
function MensajesPrivados({mensajes,dispositivoId}:{mensajes:MensajePrivado[];dispositivoId:string}){
 const [ocultos,setOcultos]=useState<string[]>([])
 const [ocupado,setOcupado]=useState<string|null>(null)
 const [error,setError]=useState("")
 const [errorId,setErrorId]=useState<string|null>(null)
 const [pospuesto,setPospuesto]=useState(false)
 const dialogo=useRef<HTMLDialogElement>(null)
 const visibles=mensajes.filter(m=>!ocultos.includes(m.id))
 const saludo=visibles.find(esBienvenida2027)||visibles.find(m=>SALUDOS_ANO_NUEVO_2027_IDS.has(m.id)&&m.mostrar_una_vez)
 const normales=visibles.filter(m=>!esSaludo2027(m))
 const saludoId=saludo?.id
 useEffect(()=>{
  const d=dialogo.current
  if(!d)return
  if(saludoId&&!pospuesto&&!d.open){try{d.showModal()}catch{d.setAttribute("open","")}}
  else if((!saludoId||pospuesto)&&d.open)d.close()
 },[saludoId,pospuesto])
 async function entendido(id:string){
  if(ocupado)return
  setOcupado(id);setError("");setErrorId(null)
  try{
   const r=await fetch("/api/avisos-credencial",{method:"POST",headers:{"Content-Type":"application/json","x-renacli-device-id":dispositivoId},body:JSON.stringify({accion:"leer_aviso",mensaje_id:id}),cache:"no-store"})
   const d=await r.json()
   if(!r.ok||!d.ok)throw Error()
   if(id===saludoId&&dialogo.current?.open)dialogo.current.close()
   setOcultos(v=>[...v,id])
  }catch{setErrorId(id);setError("No se pudo confirmar la lectura. Volvé a intentar.")}
  finally{setOcupado(null)}
 }
 return <>
 {saludo&&!pospuesto&&<dialog ref={dialogo} aria-labelledby="renacli-ano-nuevo-titulo" onCancel={e=>{e.preventDefault();if(!ocupado){dialogo.current?.close();setPospuesto(true)}}} style={{position:"fixed",inset:0,margin:"auto",width:"min(92vw,440px)",maxHeight:"88dvh",boxSizing:"border-box",padding:10,border:0,borderRadius:20,background:"white",color:"#172033",boxShadow:"0 25px 80px #0f172a80",overflow:"auto"}}>
  <header style={{padding:"8px 12px 14px",textAlign:"center"}}>
   <h2 id="renacli-ano-nuevo-titulo" style={{fontSize:"clamp(23px,6vw,30px)",lineHeight:1.15,color:"#092b52",margin:"0 0 6px",fontWeight:800}}>{saludo.titulo}</h2>
   <p style={{fontSize:15,lineHeight:1.35,color:"#38516b",margin:0,fontWeight:600}}>{esBienvenida2027(saludo)?"¡Un nuevo año, un nuevo camino profesional!":"Que el 2027 nos encuentre creciendo juntos."}</p>
  </header>
  <img src="/ano-nuevo-2027.webp" alt="2027: saludo de Año Nuevo a los profesionales de climatización y refrigeración" width={1050} height={700} style={{display:"block",width:"100%",height:"auto",maxHeight:"35dvh",objectFit:"contain",background:"#081c36",borderRadius:12}}/>
  <div style={{padding:"18px 14px 12px",textAlign:"center"}}>
   <p style={{fontSize:15,lineHeight:1.45,color:"#334155",whiteSpace:"pre-line",margin:"0 0 16px",overflowWrap:"anywhere"}}>{saludo.mensaje}</p>
   <button type="button" onClick={()=>entendido(saludo.id)} disabled={!!ocupado} style={{width:"100%",padding:"14px 12px",border:0,borderRadius:12,background:"#075fbc",color:"white",fontSize:18,fontWeight:800,cursor:ocupado?"wait":"pointer"}}>{ocupado===saludo.id?"Confirmando…":"¡Muchas gracias!"}</button>
   {errorId===saludo.id&&<><p role="alert" style={{color:"#991b1b",fontSize:13}}>{error}</p><button type="button" onClick={()=>{dialogo.current?.close();setPospuesto(true)}} style={{background:"none",border:0,textDecoration:"underline",color:"#475569",padding:10,cursor:"pointer"}}>Cerrar por ahora</button></>}
  </div>
 </dialog>}
 <style>{'dialog[aria-labelledby="renacli-ano-nuevo-titulo"]::backdrop{background:rgba(15,23,42,.65)}'}</style>
 {normales.length>0&&<section aria-label="Mensajes de RENACLI" style={{margin:"16px 0",textAlign:"left"}}><h2 style={{fontSize:17,color:"#173b65"}}>Mensajes de RENACLI</h2>{normales.map(m=><article key={m.id} style={{border:"1px solid #d4a017",background:"#fff8e1",color:"#513600",padding:14,borderRadius:10,marginBottom:8}}><strong>{m.titulo}</strong><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{m.mensaje}</p><small>{new Date(m.creado_en).toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})}</small>{m.mostrar_una_vez&&<div style={{marginTop:12}}><button type="button" onClick={()=>entendido(m.id)} disabled={!!ocupado} style={{width:"100%",border:0,borderRadius:8,padding:12,background:"#173b65",color:"white",fontWeight:700}}>{ocupado===m.id?"Confirmando…":"Entendido"}</button><p style={{fontSize:11,textAlign:"center",marginBottom:0}}>Al confirmar, este aviso no volverá a aparecer.</p></div>}</article>)}{error&&errorId!==saludoId&&<p role="alert" style={{color:"#991b1b",fontSize:12}}>{error}</p>}</section>}
 </>
}

function SimulacionAlta({tecnico,salir}:{tecnico:Tecnico;salir:()=>void}){
 const [fase,setFase]=useState<"inicio"|"vista"|"pago"|"vencido"|"acreditado">("inicio")
 const [fin,setFin]=useState(0)
 const [ahora,setAhora]=useState(Date.now())
 const [qr,setQr]=useState("")
 useEffect(()=>{const t=setInterval(()=>setAhora(Date.now()),1000);return()=>clearInterval(t)},[])
 useEffect(()=>{let vivo=true;QRCode.toDataURL("RENACLI: SIMULACION SIN VALIDEZ - NO ES UN QR OFICIAL",{width:300,margin:2}).then(x=>{if(vivo)setQr(x)}).catch(()=>{});return()=>{vivo=false}},[])
 useEffect(()=>{if(fase==="vista"&&fin&&ahora>=fin){setFase("pago");setFin(Date.now()+3*3600000)}},[fase,fin,ahora])
 const pago=()=>{setFase("pago");setFin(Date.now()+3*3600000)}
 const restante=Math.max(0,fin-ahora)
 const boton={width:"100%",marginTop:12,padding:14,border:0,borderRadius:9,background:"#173b65",color:"white",fontWeight:800,cursor:"pointer"} as const
 return <main style={{minHeight:"100dvh",background:"#fff7ed",padding:18,display:"grid",placeItems:"center",color:"#172033"}}><section style={{width:"100%",maxWidth:440,padding:22,background:"white",borderRadius:18,textAlign:"center",border:"3px solid #ea580c"}}>
 <div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro/></div>
 <p style={{background:"#ffedd5",padding:10,color:"#9a3412",fontWeight:800}}>MODO PRUEBA · NO GENERA DEUDA NI MODIFICA TU MATRÍCULA</p>
 <p style={{fontWeight:800}}>{tecnico.matricula}</p>
 {(fase==="inicio"||fase==="vista")&&<><h1 style={{color:"#92400e"}}>REGISTRO PROVISORIO</h1><p style={{color:"#991b1b",fontWeight:700}}>SIN VALIDEZ HASTA ACREDITAR EL PAGO (simulación)</p>{fase==="inicio"?<><p>Comprobá tus datos, fotografía y QR una única vez durante dos minutos.</p><button style={boton} disabled={!qr} onClick={()=>{setFin(Date.now()+120000);setFase("vista")}}>Ver mi credencial provisoria</button></>:<><p>Vista previa única · {Math.ceil(restante/1000)} segundos restantes</p>{tecnico.foto&&<img src={tecnico.foto} alt="Fotografía" style={{width:96,height:112,objectFit:"cover",borderRadius:10}}/>}<h2>{tecnico.nombre}</h2><p>{tecnico.especialidad||"Climatización y refrigeración"}</p>{qr&&<img src={qr} alt="QR ficticio sin validez" style={{width:155,height:155}}/>}<p>QR de simulación, no verificable como matrícula real.</p><button style={boton} onClick={pago}>Confirmo mis datos · Continuar al pago</button></>}</>}
 {(fase==="pago"||fase==="vencido")&&<><h1 style={{color:"#991b1b"}}>PENDIENTE DE PAGO</h1><p>Tu credencial y los certificados permanecerían bloqueados hasta la acreditación.</p>{fase==="pago"?<><p>Plazo máximo para abonar e informar el pago:</p><h2>{Math.floor(restante/3600000)} h {Math.floor(restante/60000)%60} min {Math.floor(restante/1000)%60} s</h2><p>Arancel habitual: <s>$70.000</s></p><h2 style={{color:"#166534"}}>$52.500</h2><p>Descuento del 25% · Ahorrás $17.500</p><button style={boton} onClick={()=>setFase("vencido")}>Simular vencimiento de 3 horas</button></>:<><h2 style={{color:"#92400e"}}>Plazo vencido · teléfono desvinculado</h2><p>Arancel completo</p><h2>$70.000</h2></>}<button style={boton} onClick={()=>setFase("acreditado")}>Simular pago acreditado</button><p>Los controles de pago son ficticios. No se emite ninguna orden ni comprobante.</p></>}
 {fase==="acreditado"&&<><h1 style={{color:"#166534"}}>PAGO ACREDITADO (SIMULACIÓN)</h1><p>La credencial quedaría habilitada y comenzaría su vigencia anual. Tu vigencia real no cambió.</p></>}
 <button style={{...boton,background:"#475569"}} onClick={salir}>Salir de la prueba · Volver a mi credencial</button></section></main>
}

type PruebaPago = {importe:number}

function SimulacionPagoExistente({tecnico,prueba,salir}:{tecnico:Tecnico;prueba:PruebaPago;salir:()=>void}){
 const [fase,setFase]=useState<"disponible"|"transferencia"|"informada"|"acreditada">("disponible")
 const [referencia,setReferencia]=useState("")
 const [confirmar,setConfirmar]=useState(false)
 const [error,setError]=useState("")
 const dinero=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(prueba.importe)
 const boton={width:"100%",marginTop:12,padding:14,border:0,borderRadius:9,background:"#173b65",color:"white",fontSize:16,fontWeight:800,cursor:"pointer"} as const
 const informar=(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault()
  if(!/^[A-Za-z0-9_-]{4,100}$/.test(referencia.trim())||!confirmar){
   setError("Ingresá una referencia de prueba válida (4 a 100 caracteres, sin espacios) y confirmá.")
   return
  }
  setError("");setFase("informada")
 }
 return <main style={{minHeight:"100dvh",background:"#fff7ed",padding:18,display:"grid",placeItems:"center",color:"#172033"}}><section style={{width:"100%",maxWidth:440,boxSizing:"border-box",padding:22,background:"white",borderRadius:18,textAlign:"center",border:"3px solid #ea580c"}}>
 <div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro/></div>
 <p style={{background:"#ffedd5",padding:12,color:"#9a3412",fontWeight:800}}>MODO PRUEBA · NO TRANSFIERAS DINERO</p>
 <p style={{fontSize:15,fontWeight:800}}>{tecnico.matricula} · {tecnico.nombre}</p>
 {fase==="disponible"&&<><h1 style={{fontSize:24}}>Pago de matrícula</h1><p>Renovación · importe vigente en Administración (solo simulación)</p><h2 style={{color:"#173b65"}}>{dinero}</h2><button style={boton} onClick={()=>setFase("transferencia")}>Abonar matrícula</button><p style={{fontSize:13,color:"#475569"}}>Tu matrícula real se encuentra sin deuda. Este ejercicio no crea una solicitud de cobro.</p></>}
 {fase==="transferencia"&&<><h1 style={{fontSize:22}}>Solicitud de transferencia directa</h1><p>Importe a transferir (simulado)</p><h2 style={{color:"#173b65"}}>{dinero}</h2><div style={{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:10,padding:14,textAlign:"left"}}><strong>Cuenta recaudadora · RENACLI</strong><p style={{marginBottom:4}}>Alias de ejemplo</p><strong>DEMO · NO TRANSFERIR</strong><p style={{fontSize:13,marginBottom:0}}>No hay una cuenta ni un alias bancario real en esta prueba.</p></div><form onSubmit={informar} style={{marginTop:20,textAlign:"left"}}><h2 style={{fontSize:19}}>¿Ya realizaste la transferencia?</h2><label style={{fontWeight:700}}>ID o referencia de la operación<input value={referencia} onChange={e=>setReferencia(e.target.value)} required maxLength={100} placeholder="Ej.: PRUEBA123" style={{width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #94a3b8",borderRadius:8,background:"#f1f5f9",marginTop:8,fontSize:16}}/></label><label style={{display:"flex",alignItems:"flex-start",gap:8,fontSize:14,marginTop:14}}><input type="checkbox" checked={confirmar} onChange={e=>setConfirmar(e.target.checked)} required/>Confirmo que estoy informando una transferencia ficticia.</label>{error&&<p role="alert" style={{color:"#991b1b"}}>{error}</p>}<button type="submit" style={{...boton,background:"#166534"}}>Informar transferencia realizada</button></form></>}
 {fase==="informada"&&<><h1 style={{fontSize:23,color:"#92400e"}}>Aviso de transferencia recibido</h1><p style={{fontWeight:700}}>Pendiente de verificación administrativa (simulación)</p><p>Referencia: {referencia.trim()}</p><p>El número informado no acredita el pago. Administración debe verificar el ingreso real antes de confirmar la matrícula.</p><button style={boton} onClick={()=>setFase("acreditada")}>Simular acreditación por Administración</button><p style={{fontSize:12,color:"#475569"}}>Este botón solo cambia la pantalla de prueba, no registra dinero ni aprueba tu matrícula.</p></>}
 {fase==="acreditada"&&<><h1 style={{fontSize:23,color:"#166534"}}>✓ Pago acreditado (simulación)</h1><p>En un caso real, después de verificar el ingreso, Administración emitiría el comprobante. Tu matrícula real no cambió.</p></>}
 <button type="button" style={{...boton,background:"#475569"}} onClick={salir}>Salir de la prueba · Volver a mi credencial</button></section></main>
}

type PruebaTransferenciaReal={id:string;importe:number;alias:string;titular:string;informada:boolean}
type MedioTransferencia="mp"|"otro"

function TransferenciaRealPrivada({tecnico,prueba,dispositivoId,salir,actualizar}:{tecnico:Tecnico;prueba:PruebaTransferenciaReal;dispositivoId:string;salir:()=>void;actualizar:()=>void}){
 const [medio,setMedio]=useState<MedioTransferencia|null>(null)
 const [paso,setPaso]=useState<"elegir"|"datos"|"informar">("elegir")
 const [referencia,setReferencia]=useState("")
 const [confirmar,setConfirmar]=useState(false)
 const [copiado,setCopiado]=useState("")
 const [error,setError]=useState("")
 const [enviando,setEnviando]=useState(false)
 const [informadaLocal,setInformadaLocal]=useState(false)
 const informada=prueba.informada||informadaLocal
 const monto=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(prueba.importe)
 const boton={display:"block",width:"100%",boxSizing:"border-box",padding:"15px 12px",marginTop:12,border:0,borderRadius:11,background:"#173b65",color:"white",fontSize:16,fontWeight:800,textAlign:"center",textDecoration:"none",cursor:"pointer"} as const
 const secundario={...boton,background:"#f1f5f9",color:"#173b65",border:"1px solid #cbd5e1"} as const
 const campo={width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #94a3b8",borderRadius:8,background:"#f1f5f9",fontSize:16,marginTop:6} as const
 async function copiar(valor:string,nombre:string){
  setCopiado("")
  if(!valor)return
  try{await navigator.clipboard.writeText(valor);setCopiado(nombre+" copiado");return}catch{}
  const auxiliar=document.createElement("textarea")
  auxiliar.value=valor;auxiliar.style.position="fixed";auxiliar.style.opacity="0";document.body.appendChild(auxiliar);auxiliar.select()
  try{setCopiado(document.execCommand("copy")?nombre+" copiado":"No pudimos copiar. Seleccioná el dato y copialo manualmente.")}catch{setCopiado("No pudimos copiar. Seleccioná el dato y copialo manualmente.")}finally{auxiliar.remove()}
 }
 function elegir(m:MedioTransferencia){setMedio(m);setPaso("datos");setError("");void copiar(prueba.alias,"Alias")}
 function abrirMP(){
  const web="https://www.mercadopago.com.ar/"
  // Intent de Android limitado al paquete oficial; si la app no admite la URL, abrir el sitio.
  if(/Android/i.test(navigator.userAgent)){
   window.location.assign("intent://www.mercadopago.com.ar/#Intent;scheme=https;package=com.mercadopago.wallet;S.browser_fallback_url="+encodeURIComponent(web)+";end")
  }else window.open(web,"_blank","noopener,noreferrer")
 }
 async function informar(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setError("")
  if(enviando)return
  if(!medio||!/^[A-Za-z0-9_-]{4,100}$/.test(referencia.trim())||!confirmar){setError("Elegí el origen, ingresá una referencia válida (sin espacios) y confirmá.");return}
  setEnviando(true)
  try{
   const r=await fetch("/api/avisos-credencial",{method:"POST",headers:{"Content-Type":"application/json","x-renacli-device-id":dispositivoId},body:JSON.stringify({accion:"informar_prueba_real",mensaje_id:prueba.id,referencia:referencia.trim(),medio,confirmar:true}),cache:"no-store"})
   const d=await r.json()
   if(!r.ok||!d.ok||d.informada!==true)throw Error(d.mensaje||"No se pudo registrar. Reintentá sin volver a transferir.")
   setInformadaLocal(true);actualizar()
  }catch(e){setError(e instanceof Error?e.message:"No se pudo registrar. Reintentá sin volver a transferir.")}
  finally{setEnviando(false)}
 }
 return <main style={{minHeight:"100dvh",padding:18,display:"grid",placeItems:"center",background:"#eef5fa",color:"#172033"}}><section style={{width:"100%",boxSizing:"border-box",maxWidth:440,padding:20,borderRadius:18,background:"white",boxShadow:"0 8px 30px #102d4522",textAlign:"center"}}>
 <div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro/></div>
 <p style={{padding:10,borderRadius:8,background:"#fff7ed",color:"#9a3412",fontWeight:800,fontSize:13}}>PRUEBA PRIVADA · TRANSFERENCIA REAL</p>
 <p style={{fontSize:14,fontWeight:700}}>{tecnico.matricula}</p>
 {informada?<><h1 style={{fontSize:24,color:"#166534"}}>Aviso recibido</h1><p style={{fontWeight:700,color:"#92400e"}}>Pendiente de verificar el ingreso real.</p><p>No vuelvas a transferir. El aviso de prueba quedó registrado por separado y no cambia el estado de tu matrícula.</p></>:<>
 <p style={{fontSize:14,marginBottom:4,color:"#475569"}}>Importe único de prueba</p><h1 style={{fontSize:36,color:"#173b65",margin:"4px 0 18px"}}>{monto}</h1>
 {paso==="elegir"&&<><h2 style={{fontSize:19}}>¿Desde dónde querés transferir?</h2><button style={{...boton,background:"#047cae"}} onClick={()=>elegir("mp")}>Transferir desde Mercado Pago</button><button style={{...boton,background:"#166534"}} onClick={()=>elegir("otro")}>Transferir desde otro banco o billetera</button><button style={secundario} onClick={()=>setPaso("informar")}>Ya realicé la transferencia</button><p style={{fontSize:13,color:"#64748b"}}>No es un cobro por link ni una renovación. Tu matrícula sigue vigente.</p></>}
 {paso==="datos"&&<><h2 style={{fontSize:19}}>{medio==="mp"?"Transferir desde Mercado Pago":"Transferir desde otro banco o billetera"}</h2><div style={{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:12,padding:14,textAlign:"left"}}><p style={{fontWeight:800,marginTop:0,color:"#173b65"}}>Cuenta recaudadora RENACLI</p><label style={{fontSize:13,fontWeight:700}}>Alias<input readOnly value={prueba.alias} onFocus={e=>e.target.select()} style={campo}/></label><button style={{...secundario,marginTop:8,padding:10}} onClick={()=>copiar(prueba.alias,"Alias")}>Copiar alias</button><p style={{fontSize:13,marginBottom:3}}>Titular bancario autorizado</p><strong style={{overflowWrap:"anywhere"}}>{prueba.titular}</strong><button style={{...secundario,padding:10}} onClick={()=>copiar(String(prueba.importe),"Importe")}>Copiar importe</button><p role="status" style={{fontSize:13,color:"#166534",marginBottom:0}}>{copiado}</p></div><p style={{fontSize:14,textAlign:"left"}}>Entrá a Transferir, pegá el alias, verificá el titular y cargá {monto}. Confirmá una sola vez.</p>
 {medio==="mp"?<><button style={{...boton,background:"#047cae"}} onClick={abrirMP}>Ir a Mercado Pago</button><p style={{fontSize:12,color:"#475569"}}>Si no se abre la aplicación, abrila manualmente desde tu teléfono. La transferencia se confirma allí, no en RENACLI.</p></>:<p style={{fontSize:13,color:"#475569"}}>Abrí tu banco o billetera desde el teléfono, elegí Transferir y pegá el alias copiado. Luego regresá acá.</p>}
 <button style={{...boton,background:"#166534"}} onClick={()=>setPaso("informar")}>Ya realicé la transferencia</button><button style={secundario} onClick={()=>setPaso("elegir")}>Cambiar origen</button></>}
 {paso==="informar"&&<form onSubmit={informar} style={{textAlign:"left"}}><h2 style={{fontSize:19}}>Informar transferencia</h2><label style={{fontSize:14,fontWeight:700}}>Origen de la transferencia<select required value={medio||""} onChange={e=>setMedio(e.target.value==="mp"?"mp":e.target.value==="otro"?"otro":null)} style={campo}><option value="">Elegí una opción</option><option value="mp">Mercado Pago</option><option value="otro">Otro banco o billetera</option></select></label><label style={{display:"block",marginTop:12,fontSize:14,fontWeight:700}}>ID o número de operación<input required value={referencia} maxLength={100} onChange={e=>setReferencia(e.target.value)} placeholder="Número del comprobante bancario" style={campo}/></label><label style={{display:"flex",alignItems:"flex-start",gap:8,marginTop:14,fontSize:14}}><input type="checkbox" required checked={confirmar} onChange={e=>setConfirmar(e.target.checked)}/>Confirmo que transferí {monto} a la cuenta indicada.</label>{error&&<p role="alert" style={{color:"#991b1b",fontSize:14}}>{error}</p>}<button type="submit" disabled={enviando} style={{...boton,background:"#166534",opacity:enviando ? 0.65 : 1}}>{enviando?"Registrando…":"Informar transferencia realizada"}</button><button type="button" style={secundario} onClick={()=>setPaso(medio?"datos":"elegir")}>Volver</button><p style={{fontSize:12,color:"#475569"}}>El número de operación no acredita el pago por sí solo.</p></form>}
 </>}
 <button type="button" onClick={salir} style={{...secundario,marginTop:20}}>Volver a mi credencial</button></section></main>
}

type Tecnico = {
  registroProvisorio?: boolean
  bloqueoEconomico?: boolean
  id: number
  matricula: string
  nombre: string
  foto: string | null
  estado: string
  especialidad: string | null
  categoriaTecnica: "base" | "inverter" | "superior"
  localidad: string | null
  provincia: string | null
  telefono: string | null
  fechaInscripcion?: string | null
  fechaEmision: string | null
  fechaVencimiento: string | null
  codigoVerificacion: string | null
  urlVerificacion: string | null
}

type Declaracion = {ok:boolean;requerida:boolean;aceptado:boolean;version:string;texto:string;fecha?:string|null}

type ResultadoLogin = {
  ok: boolean
  mensaje?: string
  sesion?: boolean
  tramiteCerrado?: boolean

  tecnico?: Tecnico
  declaracion?: Declaracion | null

  consentimiento?: {
    aceptado: boolean
    autoriza_publicacion: boolean
    requiereActualizacion?: boolean
    versionReglamentoActual?: string
    versionPrivacidadActual?: string
    versionReglamentoAceptada?: string | null
    versionPrivacidadAceptada?: string | null
  }
}

function LogoInstitucional({ fondoOscuro = false }: { fondoOscuro?: boolean }) {
  const [imagen, setImagen] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let activo = true
    const clave = "renacli-logo-guardado-v1"
    try {
      const anterior = window.localStorage.getItem(clave)
      if (anterior) setImagen(anterior)
    } catch {
      // El navegador puede impedir el almacenamiento.
    }

    async function actualizarLogo() {
      try {
        const respuesta = await fetch("/api/logo-renacli", { cache: "no-store" })
        if (!respuesta.ok) throw new Error("No se pudo consultar el logo")
        const blob = await respuesta.blob()
        const lector = new FileReader()
        lector.onload = () => {
          const nuevo = typeof lector.result === "string" ? lector.result : null
          if (!nuevo || !activo) return
          setImagen(nuevo)
          setError(false)
          try { window.localStorage.setItem(clave, nuevo) } catch { /* almacenamiento lleno */ }
        }
        lector.readAsDataURL(blob)
      } catch {
        if (activo && !imagen) setError(true)
      }
    }
    void actualizarLogo()
    return () => { activo = false }
  }, [])

  return imagen ? (
    <img
      src={imagen}
      alt="RENACLI — Registro Nacional de Climatización y Refrigeración"
      style={{ display: "block", width: "min(100%, 300px)", maxHeight: "116px", height: "auto", objectFit: "contain", margin: "0 auto", padding: fondoOscuro ? "5px" : "0" }}
    />
  ) : (
    <div style={{ fontWeight: 900, fontSize: "30px", color: fondoOscuro ? "#fff" : "#075985" }}>
      {error ? "RENACLI" : "❄ RENACLI"}
    </div>
  )
}

const textoReglamento = `
REGLAMENTO GENERAL RENACLI — Versión 1.1

1. OBJETO
RENACLI es un sistema privado de evaluación, acreditación,
registro y verificación de técnicos vinculados con la
climatización y la refrigeración.

La matrícula RENACLI no sustituye habilitaciones, licencias,
matrículas o registros exigidos por autoridades competentes
cuando correspondan.

2. REQUISITOS
Para incorporarse al registro, el postulante deberá cumplir
los requisitos establecidos por RENACLI, presentar la
documentación requerida y aprobar las instancias de
evaluación que correspondan.

3. EVALUACIÓN
La acreditación podrá comprender evaluación teórica,
práctica, documental o una combinación de ellas.

4. EMISIÓN DE MATRÍCULA
Una vez cumplidos los requisitos, RENACLI podrá asignar un
número de matrícula individual y verificable.

5. VIGENCIA
La matrícula tendrá la vigencia determinada por RENACLI y
deberá renovarse conforme las condiciones informadas.

6. OBLIGACIONES DEL MATRICULADO
El técnico deberá actuar de manera responsable, mantener sus
datos actualizados y respetar las buenas prácticas propias de
su actividad.

7. RECLAMOS
RENACLI podrá recibir reclamos relacionados con trabajos o
conductas de técnicos registrados.

La sola presentación de un reclamo no implica culpabilidad
ni suspensión automática.

8. DERECHO A DESCARGO
El matriculado tendrá derecho a conocer los hechos que se le
atribuyan y realizar su correspondiente descargo.

9. ADVERTENCIAS
RENACLI podrá emitir advertencias cuando corresponda,
teniendo en cuenta la naturaleza y gravedad de cada caso.

10. SUSPENSIÓN
La matrícula podrá ser suspendida cuando existan causas
debidamente evaluadas que justifiquen esa medida.

11. SUSPENSIÓN PREVENTIVA
Ante situaciones objetivamente graves relacionadas con
riesgo, fraude, suplantación de identidad o uso indebido de
la matrícula, podrá disponerse una suspensión preventiva
mientras se analiza el caso.

12. REHABILITACIÓN
Cuando desaparezcan las causas que originaron la suspensión,
RENACLI podrá rehabilitar la matrícula.

13. BAJA Y BAJA DEFINITIVA
Podrá disponerse la baja cuando corresponda conforme al
reglamento, respetando el procedimiento aplicable.

Cuando la baja responda a una medida disciplinaria, deberá
respetarse el análisis del caso y el derecho a descargo que
corresponda.

La matrícula RNC asignada será única para su titular mientras
mantenga la continuidad de su registro y cumpla las
condiciones de renovación establecidas por RENACLI.

La falta de renovación durante cinco (5) años consecutivos,
contados desde la fecha de vencimiento de la última vigencia,
podrá producir la baja definitiva por falta de renovación.

Hasta que se cumpla dicho plazo de cinco (5) años
consecutivos, el número RNC permanecerá reservado para su
titular y no podrá ser asignado a otra persona.

Producida la baja definitiva por falta de renovación y
cumplido el plazo indicado, RENACLI podrá liberar el número
RNC para una futura reasignación a otro técnico.

14. EFECTOS DE LA BAJA
Una matrícula dada de baja dejará de figurar como vigente y
no podrá presentarse como activa.

La credencial dejará de acreditar al titular como matriculado
RENACLI vigente mientras se mantenga la baja.

La baja común no libera el número RNC asignado. El número
permanecerá reservado mientras no se cumplan cinco (5) años
consecutivos sin renovación desde la fecha de vencimiento de
la última vigencia.

Cuando corresponda una baja definitiva por falta de
renovación y el número sea liberado, RENACLI podrá
reasignarlo a un nuevo titular. La reasignación no implica
continuidad, identidad ni relación entre el nuevo titular y
cualquier titular anterior de ese número.

RENACLI podrá conservar internamente el historial
administrativo y de asignaciones anteriores conforme a las
reglas legales aplicables sobre conservación y protección de
datos, a fin de mantener la trazabilidad de cada período de
asignación.

15. RENOVACIÓN
La renovación podrá requerir actualización de documentación,
datos, acreditaciones o cualquier requisito vigente.

16. PROTECCIÓN DE DATOS
RENACLI tratará los datos personales conforme su Política de
Privacidad y la normativa aplicable.

17. QR Y CONSULTA PÚBLICA
La credencial podrá incorporar mecanismos de verificación
digital, códigos QR y otros elementos destinados a
comprobar autenticidad y vigencia.

18. PROHIBICIÓN DE CESIÓN
La matrícula, credencial, clave y demás mecanismos de acceso
son personales e intransferibles.

19. USO DEL NOMBRE RENACLI
La inscripción no autoriza a presentar a RENACLI como
organismo estatal, autoridad pública ni entidad oficial del
Estado.

20. MODIFICACIONES
RENACLI podrá actualizar este reglamento. Cuando una nueva
versión requiera nueva aceptación, el técnico deberá
aceptarla antes de continuar utilizando la credencial.

FIN DEL REGLAMENTO GENERAL — VERSIÓN 1.1
`

const textoPrivacidad = `
POLÍTICA DE PRIVACIDAD RENACLI — Versión 1.0

1. RESPONSABLE Y ALCANCE
RENACLI administra información vinculada con técnicos
registrados dentro de su sistema privado de evaluación,
acreditación y verificación.

2. DATOS QUE PUEDEN RECOPILARSE
Podrán tratarse datos identificatorios, datos de contacto,
fotografía, información profesional, documentación,
matrícula, especialidad, localidad, provincia, fechas de
emisión y vencimiento y datos necesarios para la gestión del
registro.

3. FINALIDADES DEL TRATAMIENTO
Los datos podrán utilizarse para gestionar la matrícula,
identificar al técnico, verificar vigencia, administrar
renovaciones, mantener la credencial digital y cumplir las
funciones propias del sistema RENACLI.

4. INFORMACIÓN DE CONSULTA PÚBLICA
Cuando corresponda y exista autorización aplicable, la
consulta pública podrá mostrar determinados datos destinados
a verificar la identidad y estado de la matrícula.

RENACLI no deberá publicar información privada que no resulte
necesaria para esa finalidad.

5. CONSENTIMIENTO
Cuando el tratamiento o publicación requiera consentimiento,
el técnico deberá prestarlo de manera expresa.

El sistema podrá registrar la fecha y versión del documento
aceptado como constancia de dicha decisión.

6. CONSERVACIÓN Y SEGURIDAD
RENACLI adoptará medidas razonables destinadas a proteger la
información y evitar accesos no autorizados.

7. ACCESO, ACTUALIZACIÓN, RECTIFICACIÓN Y SUPRESIÓN
El titular podrá solicitar, según corresponda, acceso,
actualización, rectificación o supresión de sus datos de
acuerdo con la normativa aplicable y las obligaciones de
conservación existentes.

8. SERVICIOS TECNOLÓGICOS
Para prestar sus servicios RENACLI podrá utilizar
proveedores tecnológicos necesarios para almacenamiento,
alojamiento, funcionamiento de la aplicación y protección
de la información.

9. CAMBIOS EN ESTA POLÍTICA
La Política de Privacidad podrá actualizarse.

Cuando una nueva versión requiera una nueva aceptación, el
técnico deberá revisarla y aceptarla antes de continuar
utilizando la credencial.

10. CONTACTO
Las consultas relacionadas con privacidad podrán realizarse
por los medios de contacto publicados por RENACLI.

FIN DE LA POLÍTICA DE PRIVACIDAD — VERSIÓN 1.0
`

function formatearFecha(fecha: string | null) {
  if (!fecha) return "No informada"

  const partes = fecha.split("-")

  if (partes.length < 3) {
    return fecha
  }

  const anio = partes[0]
  const mes = partes[1]
  const dia = partes[2].substring(0, 2)

  return `${dia}/${mes}/${anio}`
}

function obtenerEstadoYVencimiento(
  estadoOriginal: string,
  fechaVencimiento: string | null,
  ahora: Date
) {
  const estadoNormalizado = estadoOriginal
    .trim()
    .toLowerCase()

  let estadoEfectivo = estadoOriginal
  let avisoVencimiento = ""

  if (!fechaVencimiento) {
    return {
      estadoEfectivo,
      avisoVencimiento,
    }
  }

  const partes = fechaVencimiento
    .substring(0, 10)
    .split("-")

  if (partes.length !== 3) {
    return {
      estadoEfectivo,
      avisoVencimiento,
    }
  }

  const anio = Number(partes[0])
  const mes = Number(partes[1])
  const dia = Number(partes[2])

  if (
    !Number.isFinite(anio) ||
    !Number.isFinite(mes) ||
    !Number.isFinite(dia)
  ) {
    return {
      estadoEfectivo,
      avisoVencimiento,
    }
  }

  const hoyUTC = Date.UTC(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate()
  )

  const vencimientoUTC = Date.UTC(
    anio,
    mes - 1,
    dia
  )

  const diasRestantes = Math.ceil(
    (vencimientoUTC - hoyUTC) /
      (1000 * 60 * 60 * 24)
  )

  if (
    estadoNormalizado === "vigente" &&
    diasRestantes < 0
  ) {
    estadoEfectivo = "Vencida"
  }

  if (estadoNormalizado === "vigente") {
    if (
      diasRestantes >= 2 &&
      diasRestantes <= 20
    ) {
      avisoVencimiento =
        `Atención: tu matrícula vence en ${diasRestantes} días.`
    } else if (diasRestantes === 1) {
      avisoVencimiento =
        "Atención: tu matrícula vence mañana."
    } else if (diasRestantes === 0) {
      avisoVencimiento =
        "Atención: tu matrícula vence hoy."
    }
  }

  return {
    estadoEfectivo,
    avisoVencimiento,
  }
}

function colorEstado(estado: string) {
  const valor = estado.toLowerCase()

  if (valor === "vigente") {
    return {
      fondo: "#dcfce7",
      texto: "#166534",
    }
  }

  if (
    valor === "suspendida" ||
    valor === "suspendido"
  ) {
    return {
      fondo: "#fef3c7",
      texto: "#92400e",
    }
  }

  return {
    fondo: "#fee2e2",
    texto: "#991b1b",
  }
}

function crearDispositivoId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID()
  }

  return (
    "rnc-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).substring(2) +
    "-" +
    Math.random().toString(36).substring(2)
  )
}

export default function HomePage() {
  const [matricula, setMatricula] = useState("")
  const [clave, setClave] = useState("")

  const [
    dispositivoId,
    setDispositivoId,
  ] = useState("")

  const [
    dispositivoListo,
    setDispositivoListo,
  ] = useState(false)

  const [aplicacionInstalada, setAplicacionInstalada] = useState(false)
  const [mostrarInicio, setMostrarInicio] = useState(true)
  useEffect(() => {
    const temporizador = setTimeout(() => setMostrarInicio(false), 2500)
    return () => clearTimeout(temporizador)
  }, [])

  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const [
    comprobandoSesion,
    setComprobandoSesion,
  ] = useState(true)

  const [mensaje, setMensaje] = useState("")
  const [tipoMensaje, setTipoMensaje] = useState<
    "ok" | "error" | ""
  >("")

  const [tramiteCerrado,setTramiteCerrado]=useState(false)
  const [tecnico, setTecnico] =
    useState<Tecnico | null>(null)
  const [pago,setPago]=useState<{id:number;pendiente:boolean;bloqueado:boolean;limite:string|null;provisorio?:boolean;vista_disponible?:boolean;vence_beneficio?:string|null;enlaces:{importe:number;enlace:string|null;transferenciaInformada:boolean;vence?:string|null;desvinculacionVence?:string|null;arancel?:number|null;descuento?:number;vencida?:boolean;enlaceComprobante?:string|null}[];mensajes:MensajePrivado[];pruebaPago:PruebaPago|null;pruebaReal:PruebaTransferenciaReal|null;consultado:number}|null>(null)
  const [simulacionAlta,setSimulacionAlta]=useState(false)
  const [simulacionPago,setSimulacionPago]=useState(false)
  const [transferenciaReal,setTransferenciaReal]=useState(false)
  const [vistaHasta,setVistaHasta]=useState<{id:number;fin:number}|null>(null)
  const [vistaOcupada,setVistaOcupada]=useState(false)
  const [vistaError,setVistaError]=useState("")
  async function abrirVistaProvisoria(){
   if(!tecnico||vistaOcupada||!tecnico.urlVerificacion)return
   setVistaOcupada(true);setVistaError("")
   try{
    const r=await fetch("/api/avisos-credencial",{method:"POST",headers:{"Content-Type":"application/json","x-renacli-device-id":dispositivoId},body:JSON.stringify({accion:"vista_provisoria"})})
    const d=await r.json()
    if(!r.ok||!d.ok){setReintentoPago(n=>n+1);throw Error(r.status===409?"La visualización única ya fue utilizada.":"No se pudo habilitar la visualización.")}
    setVistaHasta({id:tecnico.id,fin:Date.now()+120000})
    setPago(p=>p?{...p,vista_disponible:false}:p)
   }catch(e){setVistaError(e instanceof Error?e.message:"No se pudo abrir la vista previa.")}
   finally{setVistaOcupada(false)}
  }
  const [errorPago,setErrorPago]=useState(false)
  const [reintentoPago,setReintentoPago]=useState(0)
  useEffect(()=>{if(!tecnico?.id||!dispositivoId)return;let activo=true,ocupado=false;const id=tecnico.id;async function consultar(){if(!activo||ocupado)return;ocupado=true;try{const r=await fetch("/api/avisos-credencial",{cache:"no-store",headers:{"x-renacli-device-id":dispositivoId},signal:AbortSignal.timeout(12000)});const d=await r.json();if(r.ok&&d.ok&&d.tramiteCerrado===true){if(activo){setTecnico(null);setPago(null);setVistaHasta(null);setTramiteCerrado(true)}return}if(r.status===401){if(activo){setTecnico(null);setPago(null);setVistaHasta(null);setMensaje(d.pagoVencido?"Plazo de pago vencido. Tu teléfono fue desvinculado. Si ya abonaste, enviá el comprobante a RENACLI.":"La vinculación ya no está activa. Consultá con RENACLI.");setTipoMensaje("error")}return}if(!r.ok||!d.ok||typeof d.pago?.pendiente!=="boolean"||typeof d.pago?.bloqueado!=="boolean"||!Array.isArray(d.pendientes))throw Error();if(activo){if((tecnico?.bloqueoEconomico||tecnico?.registroProvisorio)&&d.pago.bloqueado===false){window.location.reload();return}setPago({id,...d.pago,enlaces:d.pendientes,mensajes:Array.isArray(d.mensajes)?d.mensajes:[],pruebaPago:typeof d.pruebaPago?.importe==="number"&&Number.isFinite(d.pruebaPago.importe)&&d.pruebaPago.importe>0?{importe:d.pruebaPago.importe}:null,pruebaReal:d.pruebaReal&&typeof d.pruebaReal.id==="string"&&d.pruebaReal.importe===1&&typeof d.pruebaReal.alias==="string"&&typeof d.pruebaReal.titular==="string"&&typeof d.pruebaReal.informada==="boolean"?d.pruebaReal:null,consultado:Date.now()});setErrorPago(false)}}catch{if(activo)setErrorPago(true)}finally{ocupado=false}}void consultar();const timer=window.setInterval(consultar,15000);window.addEventListener("focus",consultar);document.addEventListener("visibilitychange",consultar);return()=>{activo=false;clearInterval(timer);window.removeEventListener("focus",consultar);document.removeEventListener("visibilitychange",consultar)}},[tecnico?.id,tecnico?.bloqueoEconomico,tecnico?.registroProvisorio,dispositivoId,reintentoPago])
  const pagoActual=pago?.id===tecnico?.id?pago:null
  const pagoPendiente=pagoActual?.pendiente===true
  const pagoBloqueado=!!(pagoActual&&(pagoActual.bloqueado||(pagoActual.pendiente&&pagoActual.limite&&Date.now()>=Date.parse(pagoActual.limite))))

  const [
    requiereConsentimiento,
    setRequiereConsentimiento,
  ] = useState(false)

  const [
    actualizandoReglamento,
    setActualizandoReglamento,
  ] = useState(false)

  const [
    autorizaPublicacionActual,
    setAutorizaPublicacionActual,
  ] = useState(false)
  const [autorizaPublicacionInicial,setAutorizaPublicacionInicial]=useState(false)

  const [
    llegoFinalReglamento,
    setLlegoFinalReglamento,
  ] = useState(false)

  const [
    llegoFinalPrivacidad,
    setLlegoFinalPrivacidad,
  ] = useState(false)

  const [
    aceptaReglamento,
    setAceptaReglamento,
  ] = useState(false)

  const [
    aceptaPrivacidad,
    setAceptaPrivacidad,
  ] = useState(false)

  const [
    consentimientoGuardado,
    setConsentimientoGuardado,
  ] = useState(false)


  const [declaracion,setDeclaracion]=useState<{clave:string;datos:Declaracion}|null>(null)
  const [declaracionError,setDeclaracionError]=useState("")
  const [declaracionTildada,setDeclaracionTildada]=useState(false)
  const [declaracionGuardando,setDeclaracionGuardando]=useState(false)
  const [declaracionReintento,setDeclaracionReintento]=useState(0)
  const claveDeclaracion=tecnico&&dispositivoId?tecnico.id+":"+tecnico.matricula+":"+dispositivoId:""
  useEffect(()=>{
    if(!claveDeclaracion||!consentimientoGuardado||declaracion?.clave===claveDeclaracion)return
    let activo=true
    setDeclaracion(null);setDeclaracionError("");setDeclaracionTildada(false)
    fetch("/api/declaracion-documental",{cache:"no-store",signal:AbortSignal.timeout(12000),headers:{"x-renacli-device-id":dispositivoId}})
      .then(async r=>{const d=await r.json() as Declaracion;if(!r.ok||!d.ok)throw Error();if(activo)setDeclaracion({clave:claveDeclaracion,datos:d})})
      .catch(()=>{if(activo)setDeclaracionError("No pudimos consultar tu declaración. Verificá la conexión y reintentá.")})
    return ()=>{activo=false}
  },[claveDeclaracion,consentimientoGuardado,dispositivoId,declaracionReintento])
  async function confirmarDeclaracion(){
    if(!declaracionTildada||declaracion?.clave!==claveDeclaracion||declaracionGuardando)return
    setDeclaracionGuardando(true);setDeclaracionError("")
    try{
      const r=await fetch("/api/declaracion-documental",{method:"POST",headers:{"Content-Type":"application/json","x-renacli-device-id":dispositivoId},body:JSON.stringify({acepto:true,version:declaracion.datos.version,texto:declaracion.datos.texto})})
      const d=await r.json() as Declaracion
      if(!r.ok||!d.ok||!d.aceptado)throw Error()
      setDeclaracion({clave:claveDeclaracion,datos:d})
    }catch{setDeclaracionError("No se registró la aceptación. Volvé a intentar.")}
    finally{setDeclaracionGuardando(false)}
  }

  const [certificado,setCertificado]=useState("")
  const [certificadoAutorizadoEn,setCertificadoAutorizadoEn]=useState<string|null>(null)
  const [certificadoError,setCertificadoError]=useState("")
  const [certificadoBusy,setCertificadoBusy]=useState(false)
  useEffect(()=>{
    if(!tecnico||!dispositivoId||!consentimientoGuardado||!declaracion?.datos.aceptado)return
    let activo=true
    async function consultarCertificado(){
      try{
        const r=await fetch("/api/certificado-acreditacion",{cache:"no-store",headers:{"x-renacli-device-id":dispositivoId}})
        const d=await r.json()
        if(!r.ok||!d.ok)throw Error()
        if(activo){setCertificado(d.estado);setCertificadoAutorizadoEn(d.aprobado_en||null);setCertificadoError("")}
      }catch{if(activo){setCertificado("");setCertificadoAutorizadoEn(null);setCertificadoError("No se pudo consultar el certificado. Volvé a intentar.")}}
    }
    setCertificado("");setCertificadoAutorizadoEn(null);void consultarCertificado()
    const timer=window.setInterval(consultarCertificado,30000)
    window.addEventListener("focus",consultarCertificado)
    return()=>{activo=false;window.clearInterval(timer);window.removeEventListener("focus",consultarCertificado)}
  },[tecnico?.id,tecnico?.matricula,dispositivoId,consentimientoGuardado,declaracion?.datos.aceptado])
  async function gestionarCertificado(){
    if(certificadoBusy||!["sin_solicitud","aprobado","descargado"].includes(certificado))return
    if(!window.confirm(certificado==="aprobado"?"Esta autorización permite una sola descarga. Guardá el PDF en tu dispositivo. Para obtener otro certificado deberás solicitar una nueva autorización. ¿Continuar?":"Cada certificado autorizado podrá descargarse una sola vez. Para obtener otro, deberás presentar una nueva solicitud y esperar la aprobación de Administración. ¿Enviar solicitud?"))return
    setCertificadoBusy(true);setCertificadoError("")
    try{
      const descarga=certificado==="aprobado"
      const r=await fetch("/api/certificado-acreditacion"+(descarga?"?descargar=1":""),{method:descarga?"GET":"POST",cache:"no-store",headers:{"x-renacli-device-id":dispositivoId}})
      if(descarga&&r.ok&&r.headers.get("content-type")?.includes("application/pdf")){
        const blob=await r.blob()
        setCertificado("descargado")
        const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Certificado-RENACLI-"+tecnico?.matricula+".pdf";document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);return
      }
      const d=await r.json()
      if(d.estado==="descargado"){setCertificado("descargado");if(!r.ok)throw Error(d.mensaje||"La descarga ya fue utilizada.")}
      if(!r.ok||!d.ok)throw Error(d.mensaje||"No se pudo completar la operación.")
      setCertificado(d.estado);setCertificadoAutorizadoEn(d.aprobado_en||null)
    }catch(e){setCertificadoError(e instanceof Error?e.message:"No se pudo completar la operación.")}
    finally{setCertificadoBusy(false)}
  }

  const [qrImagen, setQrImagen] = useState("")

  const [qrValoracion, setQrValoracion] = useState("")
  const [venceValoracion, setVenceValoracion] = useState("")
  const [generandoValoracion, setGenerandoValoracion] = useState(false)
  const [mensajeValoracion, setMensajeValoracion] = useState("")
  const [pasoAvisoValoracion, setPasoAvisoValoracion] = useState<0 | 1 | 2>(0)
  const [instalacionNueva, setInstalacionNueva] = useState(false)
  const [pasoBienvenida, setPasoBienvenida] = useState<0 | 1 | 2 | 3>(0)

  const [estadoPdf, setEstadoPdf] = useState<
    "consultando" | "disponible" | "verificada" | "no_disponible"
  >("consultando")
  const [procesandoPdf, setProcesandoPdf] = useState(false)
  const [mensajePdf, setMensajePdf] = useState("")

  const [ahora, setAhora] = useState(
    new Date()
  )

  /*
   * Creamos una identificación única
   * para esta instalación/navegador.
   *
   * Se guarda localmente y no contiene
   * la matrícula ni la contraseña.
   */
  useEffect(() => {
    setAplicacionInstalada(abiertaComoAplicacion())
    try {
      const claveLocal =
        "renacli_dispositivo_id"

      const existente =
        localStorage.getItem(claveLocal)

      if (
        existente &&
        existente.trim().length >= 8
      ) {
        setDispositivoId(
          existente.trim()
        )

        setDispositivoListo(true)
        return
      }

      const nuevo =
        crearDispositivoId()

      setInstalacionNueva(true)

      localStorage.setItem(
        claveLocal,
        nuevo
      )
      if (localStorage.getItem(claveLocal) !== nuevo) {
        throw new Error("No se pudo conservar el identificador")
      }

      setDispositivoId(nuevo)
      setDispositivoListo(true)
    } catch (error) {
      console.error(
        "Error creando identificador del dispositivo:",
        error
      )

      // No vincular una credencial con un identificador temporal que se perdería.
      setDispositivoId("")
      setDispositivoListo(true)
      setComprobandoSesion(false)
      setTipoMensaje("error")
      setMensaje("No se pudo guardar la identificación de esta instalación. Abrí RENACLI desde su ícono y habilitá el almacenamiento del navegador.")
    }
  }, [])

  /*
   * Al abrir la aplicación comprobamos
   * si este dispositivo ya tiene sesión.
   */
  useEffect(() => {
    if (
      !dispositivoListo ||
      !dispositivoId
    ) {
      return
    }

    async function comprobarSesion() {
      try {
        const respuesta = await fetch(
          "/api/sesion",
          {
            method: "GET",
            cache: "no-store",

            headers: {
              "x-renacli-device-id":
                dispositivoId,
            },
          }
        )

        const resultado: ResultadoLogin =
          await respuesta.json()

        if(respuesta.ok&&resultado.ok&&resultado.tramiteCerrado===true){setTecnico(null);setPago(null);setTramiteCerrado(true);return}
        if(respuesta.ok&&resultado.sesion===false&&resultado.mensaje){setMensaje(resultado.mensaje);setTipoMensaje("error");return}

        if (
          respuesta.ok &&
          resultado.ok &&
          resultado.sesion === true &&
          resultado.tecnico &&
          resultado.consentimiento
        ) {
          if (resultado.declaracion?.ok === true) {
            setDeclaracion({clave:resultado.tecnico.id+":"+resultado.tecnico.matricula+":"+dispositivoId,datos:resultado.declaracion})
          }
          setTecnico(resultado.tecnico)

          setAutorizaPublicacionActual(
            resultado.consentimiento
              .autoriza_publicacion === true
          )

          if (
            resultado.consentimiento
              .aceptado === true
          ) {
            setConsentimientoGuardado(true)
          } else {
            setActualizandoReglamento(true)
            setRequiereConsentimiento(true)
          }
        }
      } catch (error) {
        console.error(
          "No se pudo comprobar la sesión:",
          error
        )
      } finally {
        setComprobandoSesion(false)
      }
    }

    comprobarSesion()
  }, [
    dispositivoListo,
    dispositivoId,
  ])

  useEffect(() => {
    const timer = setInterval(() => {
      setAhora(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!tecnico || !consentimientoGuardado) return

    if (instalacionNueva) return

    try {
      const avisoLeido = localStorage.getItem(
        "renacli_aviso_valoracion_v1"
      )

      if (avisoLeido !== "leido") {
        setPasoAvisoValoracion(1)
      }
    } catch {
      setPasoAvisoValoracion(1)
    }
  }, [tecnico?.id, consentimientoGuardado, instalacionNueva])

  useEffect(() => {
    if (
      !tecnico ||
      !consentimientoGuardado ||
      !instalacionNueva
    ) {
      return
    }

    try {
      const bienvenidaLeida = localStorage.getItem(
        "renacli_bienvenida_credencial_v1"
      )

      if (bienvenidaLeida !== "leida") {
        setPasoBienvenida(1)
      }
    } catch {
      setPasoBienvenida(1)
    }
  }, [tecnico?.id, consentimientoGuardado, instalacionNueva])

  function confirmarBienvenida() {
    try {
      localStorage.setItem(
        "renacli_bienvenida_credencial_v1",
        "leida"
      )
      localStorage.setItem(
        "renacli_aviso_valoracion_v1",
        "leido"
      )
    } catch {
      // La guía igualmente se cierra si el almacenamiento no está disponible.
    }

    setPasoBienvenida(0)
  }

  function confirmarAvisoValoracion() {
    try {
      localStorage.setItem(
        "renacli_aviso_valoracion_v1",
        "leido"
      )
    } catch {
      // El aviso igualmente se cierra si el almacenamiento no está disponible.
    }

    setPasoAvisoValoracion(0)
  }

  useEffect(() => {
    async function generarQr() {
      if (
        !tecnico?.urlVerificacion ||
        !consentimientoGuardado
      ) {
        setQrImagen("")
        return
      }

      try {
        const imagen =
          await QRCode.toDataURL(
            tecnico.urlVerificacion,
            {
              width: 420,
              margin: 1,
              errorCorrectionLevel: "M",
            }
          )

        setQrImagen(imagen)
      } catch (error) {
        console.error(
          "Error generando QR:",
          error
        )

        setQrImagen("")
      }
    }

    generarQr()
  }, [
    tecnico?.urlVerificacion,
    consentimientoGuardado,
  ])

  useEffect(() => {
    if (!tecnico || !consentimientoGuardado || !dispositivoId) return

    let activo = true
    let consultando = false

    async function consultarEstadoPdf() {
      if (consultando) return

      consultando = true

      try {
        const respuesta = await fetch("/api/credencial-pdf", {
          method: "GET",
          cache: "no-store",
          headers: {
            "x-renacli-device-id": dispositivoId,
          },
        })

        const datos = await respuesta.json()

        if (
          !activo ||
          !respuesta.ok ||
          !datos.ok
        ) {
          return
        }

        if(datos.estado==="disponible"||datos.estado==="verificada"||datos.estado==="no_disponible"){
          setEstadoPdf(datos.estado)
        }
      } catch (error) {
        console.error(
          "No se pudo consultar el estado del PDF:",
          error
        )
      } finally {
        consultando = false
      }
    }

    function consultarAlVolverALaApp() {
      if (
        document.visibilityState === "visible"
      ) {
        consultarEstadoPdf()
      }
    }

    consultarEstadoPdf()

    const intervalo = window.setInterval(()=>{if(document.visibilityState==="visible")void consultarEstadoPdf()},15000)

    window.addEventListener(
      "focus",
      consultarEstadoPdf
    )

    document.addEventListener(
      "visibilitychange",
      consultarAlVolverALaApp
    )

    return () => {
      activo = false

      if (intervalo !== null) {
        window.clearInterval(intervalo)
      }

      window.removeEventListener(
        "focus",
        consultarEstadoPdf
      )

      document.removeEventListener(
        "visibilitychange",
        consultarAlVolverALaApp
      )
    }
  }, [
    tecnico?.id,
    consentimientoGuardado,
    dispositivoId,
  ])

  async function solicitarPdf() {
    if (!dispositivoId) return

    setProcesandoPdf(true)
    setMensajePdf("")

    try {
      const respuesta = await fetch("/api/credencial-pdf", {
        method: "POST",
        headers: {
          "x-renacli-device-id": dispositivoId,
        },
      })

      const datos = await respuesta.json()
      if (!respuesta.ok || !datos.ok) {
        setMensajePdf(datos.mensaje || "No se pudo solicitar el PDF.")
        return
      }

      if(datos.estado==="disponible"){
        setEstadoPdf("disponible")
        setMensajePdf("Nuevo PDF disponible. Podés descargarlo sin aprobación administrativa.")
      }else{setMensajePdf("Actualizá el estado del documento.")}
    } catch {
      setMensajePdf("No se pudo conectar con RENACLI.")
    } finally {
      setProcesandoPdf(false)
    }
  }

  async function solicitarValoracion() {
    if (!dispositivoId) return
    setGenerandoValoracion(true)
    setMensajeValoracion("")

    try {
      const respuesta = await fetch("/api/valoraciones/solicitar", {
        method: "POST",
        headers: { "x-renacli-device-id": dispositivoId },
      })
      const datos = await respuesta.json()
      if (!respuesta.ok || !datos.ok) {
        setMensajeValoracion(datos.mensaje || "No se pudo generar el QR.")
        return
      }
      const imagen = await QRCode.toDataURL(datos.url, {
        width: 500,
        margin: 1,
        errorCorrectionLevel: "M",
      })
      setQrValoracion(imagen)
      setVenceValoracion(datos.venceEn)
    } catch {
      setMensajeValoracion("No se pudo conectar con RENACLI.")
    } finally {
      setGenerandoValoracion(false)
    }
  }

  async function descargarPdf() {
    if (!dispositivoId || !tecnico) return

    setProcesandoPdf(true)
    setMensajePdf("")

    try {
      const respuesta = await fetch("/api/credencial-pdf/descargar", {
        method: "GET",
        cache: "no-store",
        headers: {
          "x-renacli-device-id": dispositivoId,
        },
      })

      if (!respuesta.ok) {
        let texto = "No se pudo descargar el PDF."
        try {
          const datos = await respuesta.json()
          if (datos?.mensaje) texto = datos.mensaje
        } catch {}
        setMensajePdf(texto)
        return
      }

      const blob = await respuesta.blob()
      const url = URL.createObjectURL(blob)
      const codigoDocumento=respuesta.headers.get("x-renacli-document-code")||tecnico.matricula
      const nombre = `Credencial-RENACLI-${codigoDocumento}.pdf`

      const archivo = new File([blob], nombre, { type: "application/pdf" })
      const navegador = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean
      }

      if (navigator.share && (!navegador.canShare || navegador.canShare({ files: [archivo] }))) {
        try {
          await navigator.share({
            title: `Credencial RENACLI ${tecnico.matricula}`,
            files: [archivo],
          })
        } catch {
          const enlace = document.createElement("a")
          enlace.href = url
          enlace.download = nombre
          enlace.click()
        }
      } else {
        const enlace = document.createElement("a")
        enlace.href = url
        enlace.download = nombre
        enlace.click()
      }

      setTimeout(() => URL.revokeObjectURL(url), 2000)
      setEstadoPdf("disponible")
      setMensajePdf("Podés volver a descargar este mismo PDF hasta que una entidad registre su verificación.")
    } catch {
      setMensajePdf("No se pudo descargar el PDF.")
    } finally {
      setProcesandoPdf(false)
    }
  }

  function detectarFinal(
    event: UIEvent<HTMLDivElement>,
    tipo: "reglamento" | "privacidad"
  ) {
    const elemento = event.currentTarget

    const llego =
      elemento.scrollTop +
        elemento.clientHeight >=
      elemento.scrollHeight - 8

    if (!llego) return

    if (tipo === "reglamento") {
      setLlegoFinalReglamento(true)
    } else {
      setLlegoFinalPrivacidad(true)
    }
  }

  async function enviarFormulario(
    event: FormEvent
  ) {
    event.preventDefault()

    if (!dispositivoId) {
      setTipoMensaje("error")

      setMensaje(
        "No se pudo identificar este dispositivo."
      )

      return
    }

    setCargando(true)
    setMensaje("")
    setTipoMensaje("")

    try {
      const respuesta = await fetch(
        "/api/login",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            matricula,
            clave,
            dispositivoId,
            instalada: abiertaComoAplicacion(),
          }),
        }
      )

      const resultado: ResultadoLogin =
        await respuesta.json()

      if (
        !respuesta.ok ||
        !resultado.ok
      ) {
        setTipoMensaje("error")

        setMensaje(
          resultado.mensaje ??
            "No se pudo iniciar sesión."
        )

        return
      }

      if (!resultado.tecnico) {
        setTipoMensaje("error")

        setMensaje(
          "No se pudieron obtener los datos del técnico."
        )

        return
      }

      setTecnico(resultado.tecnico)

      if (
        resultado.consentimiento
          ?.aceptado !== true
      ) {
        setActualizandoReglamento(false)

        setAutorizaPublicacionActual(
          resultado.consentimiento
            ?.autoriza_publicacion === true
        )

        setRequiereConsentimiento(true)
        return
      }

      setConsentimientoGuardado(true)
    } catch {
      setTipoMensaje("error")

      setMensaje(
        "No se pudo conectar con RENACLI."
      )
    } finally {
      setCargando(false)
    }
  }

  async function aceptarYContinuar() {
    if (
      !tecnico ||
      !aceptaReglamento ||
      !aceptaPrivacidad
    ) {
      return
    }

    setGuardando(true)
    setMensaje("")
    setTipoMensaje("")

    try {
      const respuesta = await fetch(
        "/api/consentimiento",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            "x-renacli-device-id":
              dispositivoId,
          },

          body: JSON.stringify({
            matricula,
            clave,
            dispositivoId,

            aceptaReglamento: true,
            aceptaPrivacidad: true,

            autorizaPublicacion:
              actualizandoReglamento
                ? autorizaPublicacionActual
                : autorizaPublicacionInicial,
          }),
        }
      )

      const resultado =
        await respuesta.json()

      if (
        !respuesta.ok ||
        !resultado.ok
      ) {
        setMensaje(
          resultado.mensaje ??
            "No se pudo guardar la aceptación."
        )

        setTipoMensaje("error")
        return
      }

      setRequiereConsentimiento(false)
      setActualizandoReglamento(false)
      setConsentimientoGuardado(true)
      setClave("")
    } catch {
      setMensaje(
        "No se pudo guardar la aceptación."
      )

      setTipoMensaje("error")
    } finally {
      setGuardando(false)
    }
  }

  if (
    comprobandoSesion ||
    !dispositivoListo ||
    mostrarInicio
  ) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: "24px",
          background:
            "linear-gradient(180deg,#075985 0%,#0c4a6e 42%,#f4f7fb 42%)",
        }}
      >
        <section
          style={{
            width: "100%",
            maxWidth: "420px",
            background: "white",
            borderRadius: "22px",
            padding: "38px 28px",
            textAlign: "center",
            boxShadow:
              "0 20px 60px rgba(15,23,42,0.18)",
          }}
        >
          <div style={{ background: "#0b3553", borderRadius: "16px", padding: "22px 14px", marginBottom: "22px", boxShadow: "0 8px 22px rgba(7,43,70,0.16)" }}>
            <LogoInstitucional fondoOscuro />
          </div>

          <p
            style={{
              color: "#64748b",
            }}
          >
            Verificando credencial...
          </p>
        </section>
      </main>
    )
  }

  if(tramiteCerrado)return <main style={{minHeight:"100dvh",background:"#fff1f2",padding:20,display:"grid",placeItems:"center",color:"#172033"}}><section style={{width:"100%",maxWidth:440,background:"white",borderRadius:18,padding:24,textAlign:"center",boxShadow:"0 8px 30px #102d4522"}}><div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro/></div><h1 style={{fontSize:23,color:"#991b1b"}}>MATRÍCULA NO ASIGNADA</h1><p>Tu trámite de matriculación fue cerrado. El número reservado ha sido liberado y ya no está asignado a tu nombre.</p><p>Para matricularte nuevamente, iniciá un nuevo trámite con los requisitos y aranceles vigentes.</p><p>Si abonaste antes del cierre, contactá a Administración y presentá el comprobante. No vuelvas a pagar sin consultar.</p><a href="https://www.renacli.com.ar/" style={{display:"block",background:"#173b65",color:"white",padding:14,borderRadius:9,textDecoration:"none",fontWeight:800}}>Iniciar nuevo trámite</a><a href="https://www.renacli.com.ar/#contacto" style={{display:"block",marginTop:16,color:"#173b65"}}>Contactar a RENACLI</a><button type="button" onClick={()=>{setTramiteCerrado(false);setConsentimientoGuardado(false);setRequiereConsentimiento(false)}} style={{marginTop:16,border:0,background:"transparent",color:"#173b65",textDecoration:"underline"}}>Vincular una nueva credencial</button></section></main>

  const pruebaRealDisponible=tecnico?.id===3&&tecnico?.matricula==="RNC-447052"&&!!pagoActual?.pruebaReal&&!errorPago&&!pagoActual.pendiente&&!pagoActual.bloqueado&&Date.now()-pagoActual.consultado<=45000
  if(tecnico&&consentimientoGuardado&&pruebaRealDisponible&&transferenciaReal&&pagoActual?.pruebaReal)return <TransferenciaRealPrivada tecnico={tecnico} prueba={pagoActual.pruebaReal} dispositivoId={dispositivoId} salir={()=>setTransferenciaReal(false)} actualizar={()=>setReintentoPago(n=>n+1)}/>
  const pruebaPagoDisponible=tecnico?.matricula==="RNC-447052"&&!!pagoActual?.pruebaPago&&!errorPago&&!pagoActual.pendiente&&!pagoActual.bloqueado&&Date.now()-pagoActual.consultado<=45000
  if(tecnico&&consentimientoGuardado&&pruebaPagoDisponible&&simulacionPago&&pagoActual?.pruebaPago)return <SimulacionPagoExistente tecnico={tecnico} prueba={pagoActual.pruebaPago} salir={()=>setSimulacionPago(false)}/>
  const pruebaAltaDisponible=tecnico?.matricula==="RNC-447052"&&!!pagoActual&&!errorPago&&!pagoActual.pendiente&&!pagoActual.bloqueado&&Date.now()-pagoActual.consultado<=45000&&pagoActual.mensajes.some(m=>m.titulo==="PRUEBA INTERNA · SIMULAR ALTA")
  if(tecnico&&consentimientoGuardado&&pruebaAltaDisponible&&simulacionAlta)return <SimulacionAlta tecnico={tecnico} salir={()=>setSimulacionAlta(false)}/>
  const vistaAbierta=!!tecnico&&vistaHasta?.id===tecnico.id&&Date.now()<vistaHasta.fin
  const vistaDisponible=!!pagoActual?.provisorio&&pagoActual.vista_disponible===true&&!errorPago&&Date.now()-pagoActual.consultado<=45000
  if(tecnico&&consentimientoGuardado&&pagoActual?.provisorio&&(vistaDisponible||vistaAbierta)&&!errorPago){
   return <main style={{minHeight:"100dvh",background:"#fff7ed",padding:18,display:"grid",placeItems:"center",color:"#172033"}}><section style={{width:"100%",maxWidth:440,padding:22,background:"white",borderRadius:18,textAlign:"center",boxShadow:"0 8px 30px #102d4522"}}><div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro/></div><h1 style={{color:"#92400e",fontSize:23}}>REGISTRO PROVISORIO</h1><p style={{fontWeight:800}}>Matrícula reservada {tecnico.matricula}</p><p style={{color:"#991b1b",fontWeight:700}}>SIN VALIDEZ HASTA ACREDITAR EL PAGO</p>{vistaAbierta?<><p>Vista previa única · {Math.max(0,Math.ceil((vistaHasta!.fin-Date.now())/1000))} segundos restantes</p>{tecnico.foto&&<img src={tecnico.foto} alt="Fotografía del solicitante" style={{width:96,height:112,objectFit:"cover",borderRadius:10}}/>}<h2 style={{fontSize:20}}>{tecnico.nombre}</h2><p>{tecnico.especialidad||"Climatización y refrigeración"} · {tecnico.categoriaTecnica==="superior"?"Superior":tecnico.categoriaTecnica==="inverter"?"Inverter":"Base"}</p><p>{[tecnico.localidad,tecnico.provincia].filter(Boolean).join(", ")}</p>{qrImagen&&<img src={qrImagen} alt="QR de registro provisorio" style={{width:155,height:155,maxWidth:"100%"}}/>}{tecnico.urlVerificacion&&<a href={tecnico.urlVerificacion} target="_blank" rel="noopener noreferrer" style={{display:"block",color:"#173b65"}}>Verificar registro provisorio</a>}<button type="button" onClick={()=>{setVistaHasta(null);setReintentoPago(n=>n+1)}} style={{width:"100%",marginTop:16,padding:14,background:"#173b65",border:0,borderRadius:9,color:"white",fontWeight:800}}>Confirmo mis datos · Continuar al pago</button></>:<><p>Podés comprobar tus datos, tu fotografía y el QR una sola vez durante un máximo de dos minutos. Después la credencial permanecerá bloqueada hasta la acreditación.</p><button type="button" disabled={vistaOcupada||!tecnico.urlVerificacion||!qrImagen} onClick={abrirVistaProvisoria} style={{width:"100%",padding:14,background:"#173b65",border:0,borderRadius:9,color:"white",fontWeight:800}}>{vistaOcupada?"Abriendo…":"Ver mi credencial provisoria"}</button>{vistaError&&<p role="alert" style={{color:"#991b1b"}}>{vistaError}</p>}</>}{pagoActual.mensajes.length>0&&<MensajesPrivados mensajes={pagoActual.mensajes} dispositivoId={dispositivoId}/>}</section></main>
  }
  if(tecnico&&(!pagoActual||pagoBloqueado||errorPago||Date.now()-pagoActual.consultado>45000)&&!(vistaDisponible&&!consentimientoGuardado)){
    const bloqueada=pagoBloqueado
    return <main style={{minHeight:"100dvh",background:bloqueada?"#fff1f2":"#eef5fa",padding:20,display:"grid",placeItems:"center",color:"#172033"}}><section style={{width:"100%",maxWidth:440,background:"white",borderRadius:18,padding:24,textAlign:"center",boxShadow:"0 8px 30px #102d4522"}}><div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro/></div><h1 style={{fontSize:23,color:bloqueada?"#991b1b":"#173b65"}}>{bloqueada?"PENDIENTE DE PAGO":"Verificando acreditación del pago"}</h1><p style={{fontWeight:700}}>Matrícula {tecnico.matricula}</p>{pagoActual&&!errorPago&&<MensajesPrivados mensajes={pagoActual.mensajes} dispositivoId={dispositivoId}/>}<p role="status">{bloqueada?(pagoActual?.provisorio?"Tu número está reservado. La credencial y los certificados permanecerán bloqueados hasta la acreditación del pago.":"La credencial y los certificados están temporalmente inhabilitados. El acceso se recuperará automáticamente al acreditarse el pago."):errorPago?"No se pudo consultar el estado del pago. Conectate a Internet y reintentá.":"Comprobando el estado de tu matrícula…"}</p>{bloqueada&&pagoActual?.enlaces.map((x,i)=><div key={i} style={{margin:12}}>{x.transferenciaInformada?<p style={{fontWeight:800}}>Importe informado: {new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(x.importe)}</p>:x.vence&&Date.now()>=Date.parse(x.vence)?<div style={{background:"#fff7ed",padding:12,borderRadius:9}}><strong>Solicitud vencida</strong>{!!x.descuento&&x.arancel!=null&&<p>Beneficio finalizado. Arancel completo: <strong>{new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(x.arancel)}</strong></p>}<p>Solicitá una nueva orden a RENACLI. Si ya abonaste, informá tu transferencia; no vuelvas a pagar.</p>{x.enlaceComprobante&&<a href={x.enlaceComprobante} target="_blank" rel="noopener noreferrer">Informar transferencia anterior</a>}</div>:<>{x.importe>0&&<p style={{fontWeight:800}}>{new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(x.importe)}</p>}{x.vence&&(!!x.descuento||!!x.desvinculacionVence)&&<p style={{fontWeight:700,color:"#92400e"}}>{x.desvinculacionVence?"Plazo máximo para abonar: ":"Tiempo para conservar el beneficio: "} {Math.max(0,Math.floor((Date.parse(x.vence)-Date.now())/3600000))} h {Math.max(0,Math.floor((Date.parse(x.vence)-Date.now())/60000)%60)} min {Math.max(0,Math.floor((Date.parse(x.vence)-Date.now())/1000)%60)} s</p>}{x.desvinculacionVence&&<p style={{color:"#991b1b"}}>Si no abonás e informás el pago dentro de las 3 horas desde la generación de la solicitud, se desvinculará tu teléfono.</p>}</>}{x.transferenciaInformada?<p>Transferencia informada. No vuelvas a pagar; aguardá la verificación de Administración.</p>:x.enlace&&(!x.vence||Date.now()<Date.parse(x.vence))&&<a href={x.enlace} target="_blank" rel="noopener noreferrer" style={{display:"block",background:"#991b1b",color:"white",padding:12,borderRadius:9,textDecoration:"none",fontWeight:700}}>Abonar matrícula</a>}</div>)}{bloqueada&&<div role="status" style={{margin:"16px 0",padding:12,border:"1px solid #f59e0b",borderRadius:9,background:"#fff7ed"}}><strong>¿Ya abonaste?</strong><p>Enviá el comprobante de pago a RENACLI para verificar el ingreso y acreditar tu matrícula. No vuelvas a pagar si ya lo hiciste.</p><a href={"https://wa.me/5491165770839?text="+encodeURIComponent("Adjunto el comprobante de pago de mi matrícula RENACLI "+tecnico.matricula+". Solicito la acreditación.")} target="_blank" rel="noopener noreferrer" style={{display:"block",background:"#15803d",color:"white",padding:12,borderRadius:9,textDecoration:"none",fontWeight:700}}>Enviar comprobante por WhatsApp</a></div>}<button type="button" onClick={()=>setReintentoPago(n=>n+1)} style={{background:"#173b65",color:"white",padding:12,borderRadius:8,border:0,fontWeight:700}}>Actualizar estado</button><a href="https://www.renacli.com.ar/#contacto" style={{display:"block",marginTop:16,color:"#173b65"}}>Contactar a RENACLI</a></section></main>
  }
  if(consentimientoGuardado&&tecnico&&obtenerEstadoYVencimiento(tecnico.estado,tecnico.fechaVencimiento,ahora).estadoEfectivo.toLowerCase()==="vigente"&&(!declaracion||declaracion.clave!==claveDeclaracion)){
    return <main style={{minHeight:"100dvh",background:"#e9eff6",padding:20,display:"grid",placeItems:"center",color:"#172033"}}>
      <section style={{width:"100%",maxWidth:420,background:"white",borderRadius:20,padding:24,textAlign:"center",boxShadow:"0 8px 30px #102d4522"}}>
        <div style={{background:"#0b3553",borderRadius:12,padding:12}}><LogoInstitucional fondoOscuro /></div>
        <p role="status">{declaracionError||"Verificando credencial..."}</p>
        {declaracionError&&<button type="button" onClick={()=>setDeclaracionReintento(v=>v+1)} style={{padding:12,borderRadius:8,background:"#173b65",color:"white"}}>Reintentar</button>}
      </section>
    </main>
  }

  if(consentimientoGuardado&&tecnico&&obtenerEstadoYVencimiento(tecnico.estado,tecnico.fechaVencimiento,ahora).estadoEfectivo.toLowerCase()==="vigente"&&declaracion?.clave===claveDeclaracion&&declaracion.datos.requerida&&!declaracion.datos.aceptado){
    const d=declaracion?.clave===claveDeclaracion?declaracion.datos:null
    return <main style={{minHeight:"100dvh",background:"#e9eff6",padding:16,display:"grid",placeItems:"center",color:"#172033"}}>
      <section aria-labelledby="declaracion-titulo" style={{width:"100%",maxWidth:460,background:"#fff",borderRadius:18,overflow:"hidden",boxShadow:"0 8px 30px #102d4522"}}>
        <header style={{background:"#173b65",padding:22,color:"white",textAlign:"center"}}><LogoInstitucional fondoOscuro /></header>
        <div style={{padding:20}}>
          <h1 id="declaracion-titulo" style={{fontSize:22,marginTop:0,color:"#92400e"}}>Declaración de uso responsable</h1>
          <p style={{fontSize:14,fontWeight:700}}>Matrícula {tecnico.matricula}</p>
          {d?<><p style={{fontSize:15,lineHeight:1.6}}>{d.texto}</p><label style={{display:"flex",alignItems:"flex-start",gap:10,padding:12,background:"#fff7ed",border:"1px solid #fdba74",borderRadius:10,fontSize:14,fontWeight:700}}><input type="checkbox" checked={declaracionTildada} onChange={e=>setDeclaracionTildada(e.target.checked)} style={{width:21,height:21,flexShrink:0}}/>Declaro haber leído, comprendido y aceptado estas condiciones.</label>
          <button type="button" disabled={!declaracionTildada||declaracionGuardando} onClick={confirmarDeclaracion} style={{width:"100%",marginTop:14,padding:14,border:0,borderRadius:10,background:declaracionTildada?"#166534":"#64748b",color:"white",fontWeight:800}}>{declaracionGuardando?"Registrando…":"Aceptar y continuar"}</button><p style={{fontSize:12,color:"#475569"}}>Versión {d.version}. La aceptación se registra en RENACLI.</p></>:<p>Consultando declaración vigente…</p>}
          {declaracionError&&<p role="alert" style={{color:"#991b1b",fontSize:14}}>{declaracionError}</p>}
          {!d&&declaracionError&&<button type="button" onClick={()=>setDeclaracionReintento(v=>v+1)} style={{padding:12,borderRadius:8,background:"#173b65",color:"white"}}>Reintentar</button>}
          <a href="https://www.renacli.com.ar/#contacto" style={{display:"block",marginTop:12,fontSize:13,textAlign:"center",color:"#173b65"}}>Consultar a RENACLI</a>
        </div>
      </section>
    </main>
  }

  if (
    consentimientoGuardado &&
    tecnico
  ) {
    const {
      estadoEfectivo,
      avisoVencimiento,
    } = obtenerEstadoYVencimiento(
      tecnico.estado,
      tecnico.fechaVencimiento,
      ahora
    )

    const colores =
      colorEstado(estadoEfectivo)

    const categoria = tecnico.categoriaTecnica || "base"
    const disenos = [
      {nombre:"TÉCNICO ACREDITADO",linea:"Azul institucional",titulo:"Técnico acreditado",acento:"#93c5fd",fondo:"#0b2946",principal:"#17466b",detalle:"#f6f8fb"},
      {nombre:"TÉCNICO AVANZADO",linea:"Verde esmeralda",titulo:"Técnico avanzado",acento:"#86efac",fondo:"#14532d",principal:"#166534",detalle:"#f0fdf4"},
      {nombre:"TÉCNICO SUPERIOR",linea:"Dorado",titulo:"Técnico superior",acento:"#fcd34d",fondo:"#713f12",principal:"#a16207",detalle:"#fffbeb"},
      {nombre:"PROFESIONAL DISTINGUIDO",linea:"Bordó y cobre",titulo:"Profesional distinguido",acento:"#efc0a0",fondo:"#501b30",principal:"#862e4b",detalle:"#fff5f5"},
    ] as const
    const diseno=disenos[categoria === "superior" ? 2 : categoria === "inverter" ? 1 : 0]
    const categoriaNombre = diseno.nombre
    const categoriaDescripcion = categoria === "superior"
      ? "Incluye conocimientos en tecnología Inverter, equipos piso-techo, sistemas centrales y cámaras frigoríficas."
      : categoria === "inverter"
        ? "Técnico con conocimientos en tecnología Inverter."
        : "Acreditación técnica en climatización y refrigeración."
    const colorPrincipal = diseno.principal
    const colorCabecera = diseno.fondo
    const fondoPagina = `linear-gradient(180deg,${diseno.fondo} 0%,${diseno.principal} 34%,${diseno.detalle} 34%)`

    const ubicacion =
      [
        tecnico.localidad,
        tecnico.provincia,
      ]
        .filter(Boolean)
        .join(", ") ||
      "No informada"

    const fechaHora =
      ahora.toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })

    return (
      <main
        style={{
          minHeight: "100vh",
          padding: "18px",
          background: fondoPagina,
        }}
      >
        {estadoEfectivo.toLowerCase()==="vigente" && pasoAvisoValoracion===0 && pasoBienvenida===0 && !qrValoracion && <NovedadesPopup destino="credencial"/>}
        <section
          style={{
            width: "100%",
            maxWidth: "480px",
            margin: "0 auto",
            overflow: "hidden",
            background: "white",
            borderRadius: "24px",
            boxShadow:
              "0 20px 60px rgba(15,23,42,0.22)",
          }}
        >
          <header
            style={{
              textAlign: "center",
              background: colorCabecera,
              color: "white",
              borderBottom:`4px solid ${diseno.acento}`,padding:"22px 20px 24px",
            }}
          >
            <LogoInstitucional fondoOscuro />

            <div
              style={{
                marginTop: "14px",
                fontSize: "13px",
                fontWeight: "bold",
              }}
            >
              CREDENCIAL DIGITAL
            </div>

            <div
              style={{
                display: "inline-block",
                marginTop: "12px",
                padding: "6px 13px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: "900",
                letterSpacing: "1px",
                color:diseno.acento,border:`1px solid ${diseno.acento}80`,background:"rgba(255,255,255,0.08)",
              }}
            >
              {categoriaNombre}
            </div>
          </header>

          <div
            style={{
              padding: "24px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginBottom: "18px",
              }}
            >
              {tecnico.foto ? (
                <img
                  src={tecnico.foto}
                  alt={`Foto de ${tecnico.nombre}`}
                  style={{
                    width: "135px",
                    height: "165px",
                    objectFit: "cover",
                    borderRadius: "18px",
                    border:
                      "4px solid #e2e8f0",
                    boxShadow:
                      "0 8px 20px rgba(15,23,42,0.12)",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "135px",
                    height: "165px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent:
                      "center",
                    padding: "12px",
                    textAlign: "center",
                    color: "#64748b",
                    background: "#f8fafc",
                    border:
                      "2px dashed #cbd5e1",
                    borderRadius: "18px",
                  }}
                >
                  Foto no cargada
                </div>
              )}
            </div>

            <h2
              style={{
                margin: 0,
                textAlign: "center",
                fontSize: "24px",
                color: "#0f172a",
              }}
            >
              {tecnico.nombre}
            </h2>

            <div
              style={{
                marginTop: "10px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  color: "#64748b",
                  fontWeight: "bold",
                }}
              >
                MATRÍCULA
              </div>

              <div
                style={{
                  marginTop: "3px",
                  fontSize: "27px",
                  fontWeight: "900",
                  color: colorPrincipal,
                  letterSpacing: "1px",
                }}
              >
                {tecnico.matricula}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginTop: "12px",
              }}
            >
              <div
                style={{
                  padding: "8px 18px",
                  borderRadius: "999px",
                  fontWeight: "bold",
                  fontSize: "14px",
                  background: pagoPendiente?"#fff7ed":colores.fondo,
                  color: pagoPendiente?"#9a3412":colores.texto,
                }}
              >
                ●{" "}
                {pagoPendiente?"PENDIENTE DE PAGO":estadoEfectivo.toUpperCase()}
              </div>
            </div>

            {pagoActual&&<MensajesPrivados mensajes={pagoActual.mensajes} dispositivoId={dispositivoId}/>}
            {pruebaRealDisponible&&<button type="button" onClick={()=>setTransferenciaReal(true)} style={{width:"100%",padding:14,margin:"12px 0",borderRadius:9,border:"2px solid #047cae",background:"#eff6ff",color:"#173b65",fontWeight:800}}>{pagoActual?.pruebaReal?.informada?"Ver aviso de transferencia de prueba":"Probar transferencia real · $1"}</button>}
            {pruebaPagoDisponible&&!pruebaRealDisponible&&<button type="button" onClick={()=>setSimulacionPago(true)} style={{width:"100%",padding:14,margin:"12px 0",borderRadius:9,border:"2px solid #ea580c",background:"#fff7ed",color:"#9a3412",fontWeight:800}}>Probar pago desde la app</button>}
            {pruebaAltaDisponible&&<button type="button" onClick={()=>setSimulacionAlta(true)} style={{width:"100%",padding:14,margin:"12px 0",borderRadius:9,border:"2px solid #ea580c",background:"#fff7ed",color:"#9a3412",fontWeight:800}}>Iniciar prueba de matrícula provisoria</button>}
            {pagoPendiente&&<div role="status" style={{marginTop:14,padding:14,borderRadius:12,background:"#fff7ed",border:"2px solid #ea580c",color:"#9a3412",fontWeight:700}}>Descarga de certificados y credenciales PDF inhabilitada hasta la acreditación del pago. {pagoActual?.limite&&"Bloqueo de acceso: "+new Date(pagoActual.limite).toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})}</div>}
            <AvisosCredencial dispositivoId={dispositivoId} matriculadoId={tecnico.id} matricula={tecnico.matricula} consentimientoGuardado={consentimientoGuardado} reglamento={textoReglamento} privacidad={textoPrivacidad}>

            {avisoVencimiento ? (
              <div
                style={{
                  marginTop: "16px",
                  padding: "14px 16px",
                  borderRadius: "14px",
                  background: "#fff7ed",
                  border: "1px solid #fdba74",
                  color: "#9a3412",
                  textAlign: "center",
                  fontSize: "14px",
                  fontWeight: "bold",
                  lineHeight: 1.45,
                }}
              >
                ⚠ {avisoVencimiento}
              </div>
            ) : null}

            <div
              style={{
                marginTop: "18px",
                padding: "13px 15px",
                borderRadius: "14px",
                background: diseno.detalle,
                border: `1px solid ${diseno.acento}`,
                textAlign: "center",
              }}
            >
              <div style={{display:"flex",alignItems:"center",gap:12,textAlign:"left"}}><div aria-hidden="true" style={{width:46,height:46,flexShrink:0,borderRadius:13,display:"grid",placeItems:"center",background:diseno.fondo,color:diseno.acento,border:`1.5px solid ${diseno.acento}`,boxShadow:`0 3px 8px ${diseno.principal}24`}}><svg width="31" height="31" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 3 27 7v9c0 6-6 11-11 14C11 27 5 22 5 16V7z"/><path d="m11 16 3 3 7-8" strokeLinecap="round" strokeLinejoin="round"/></svg></div><div><div style={{fontSize:10,fontWeight:800,letterSpacing:1.6,color:colorPrincipal}}>CATEGORÍA PROFESIONAL</div><div style={{fontSize:17,fontWeight:900,color:colorPrincipal,marginTop:3}}>{diseno.titulo}</div></div></div>
              <div style={{ marginTop: "5px", fontSize: "12px", lineHeight: 1.45, color: "#475569",textAlign:"left" }}>
                {categoriaDescripcion}
              </div>
            </div>

            <div
              style={{
                marginTop: "22px",
                display: "grid",
                gridTemplateColumns:
                  "1fr 1fr",
                gap: "12px",
              }}
            >
              <Dato
                titulo="Especialidad"
                valor={
                  tecnico.especialidad ||
                  "No informada"
                }
              />

              <Dato
                titulo="Ubicación"
                valor={ubicacion}
              />

              <Dato
                titulo="Inscripto desde"
                valor={formatearFecha(
                  tecnico.fechaInscripcion ?? null
                )}
              />

              <Dato
                titulo="Vencimiento"
                valor={formatearFecha(
                  tecnico.fechaVencimiento
                )}
              />
            </div>

            <div
              style={{
                marginTop: "24px",
                padding: "18px",
                textAlign: "center",
                background: "#f8fafc",
                border:
                  "1px solid #e2e8f0",
                borderRadius: "18px",
              }}
            >
              {qrImagen ? (
                <img
                  src={qrImagen}
                  alt="Código QR de verificación"
                  style={{
                    width: "190px",
                    height: "190px",
                    display: "block",
                    margin: "0 auto",
                  }}
                />
              ) : (
                <div
                  style={{
                    height: "190px",
                    display: "flex",
                    justifyContent:
                      "center",
                    alignItems: "center",
                    color: "#64748b",
                  }}
                >
                  Generando QR...
                </div>
              )}

              <div
                style={{
                  marginTop: "8px",
                  fontSize: "12px",
                  color: "#475569",
                  fontWeight: "bold",
                }}
              >
                Escaneá para verificar esta
                matrícula
              </div>
            </div>

            <div
              style={{
                marginTop: "18px",
                padding: "14px",
                borderRadius: "14px",
                background: "#eff6ff",
                border:
                  "1px solid #bfdbfe",
              }}
            >
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: "bold",
                  color: "#475569",
                }}
              >
                FECHA Y HORA DE VISUALIZACIÓN
              </div>

              <div
                style={{
                  marginTop: "4px",
                  fontWeight: "bold",
                  color: "#0f172a",
                }}
              >
                {fechaHora}
              </div>

              {tecnico.codigoVerificacion ? (
                <>
                  <div
                    style={{
                      marginTop: "12px",
                      fontSize: "11px",
                      fontWeight: "bold",
                      color: "#475569",
                    }}
                  >
                    CÓDIGO DE VERIFICACIÓN
                  </div>

                  <div
                    style={{
                      marginTop: "4px",
                      fontSize: "11px",
                      fontWeight: "bold",
                      color: colorPrincipal,
                      wordBreak:
                        "break-all",
                    }}
                  >
                    {
                      tecnico.codigoVerificacion
                    }
                  </div>
                </>
              ) : null}
            </div>

            <div
              style={{
                marginTop: "18px",
                padding: "15px",
                borderRadius: "14px",
                border: "1px solid #dbe4ec",
                background: "#ffffff",
                textAlign: "center",
              }}
            >
              {estadoPdf === "verificada" ? (
                <>
                  <button
                    type="button"
                    onClick={solicitarPdf}
                    disabled={procesandoPdf||pagoPendiente}
                    style={{
                      border: `1px solid ${colorPrincipal}`,
                      background: "white",
                      color: colorPrincipal,
                      borderRadius: "10px",
                      padding: "9px 14px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      cursor: procesandoPdf ? "not-allowed" : "pointer",
                      opacity: procesandoPdf ? 0.6 : 1,
                    }}
                  >
                    {procesandoPdf ? "Generando..." : "Solicitar nuevo PDF"}
                  </button>
                  <div style={{ marginTop: "7px", fontSize: "11px", color: "#64748b" }}>
                    El PDF anterior ya fue verificado. Podés generar otro con un código independiente, sin aprobación administrativa.
                  </div>
                </>
               ) : estadoPdf === "consultando" ? (
                <div style={{fontSize:"12px",color:"#475569"}}>Consultando disponibilidad del PDF…</div>
              ) : estadoPdf === "no_disponible" ? (
                <div style={{fontSize:"12px",color:"#92400e"}}>Disponible cuando tu matrícula esté vigente y los términos aceptados.</div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={descargarPdf}
                    disabled={procesandoPdf||pagoPendiente}
                    style={{
                      border: 0,
                      background: colorPrincipal,
                      color: "white",
                      borderRadius: "10px",
                      padding: "10px 15px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      cursor: procesandoPdf ? "not-allowed" : "pointer",
                      opacity: procesandoPdf ? 0.6 : 1,
                    }}
                  >
                    {procesandoPdf ? "Preparando PDF..." : "Descargar / compartir PDF"}
                  </button>
                  <div style={{ marginTop: "7px", fontSize: "11px", color: "#64748b" }}>
                    Podés descargar el mismo PDF las veces que necesites. Cuando una entidad registre su verificación, se habilitará la opción de solicitar otro.
                  </div>
                </>
              )}

              {mensajePdf ? (
                <div style={{ marginTop: "9px", fontSize: "11px", color: "#475569" }}>
                  {mensajePdf}
                </div>
              ) : null}
            </div>

            <div
              style={{
                marginTop: "18px",
                padding: "12px",
                textAlign: "center",
                background: "#f1f5f9",
                borderRadius: "12px",
                color: "#475569",
                fontSize: "11px",
                lineHeight: 1.5,
              }}
            >
              RENACLI es un sistema privado de
              evaluación, acreditación y
              registro. Esta matrícula no
              sustituye habilitaciones,
              licencias o registros exigidos
              por autoridades competentes
              cuando correspondan.
            </div>

            <div style={{ marginTop: "20px", textAlign: "center" }}>
              <button
                type="button"
                onClick={solicitarValoracion}
                disabled={generandoValoracion}
                style={{
                  border: 0,
                  borderRadius: "10px",
                  background: "#15803d",
                  color: "white",
                  padding: "10px 18px",
                  fontSize: "13px",
                  fontWeight: "bold",
                  cursor: generandoValoracion ? "not-allowed" : "pointer",
                  opacity: generandoValoracion ? 0.65 : 1,
                }}
              >
                {generandoValoracion ? "Generando..." : "Solicitar valoración"}
              </button>
              <div style={{ marginTop: "7px", color: "#64748b", fontSize: "11px" }}>
                Generá un QR independiente para el trabajo realizado.
              </div>
              {estadoEfectivo.toLowerCase()==="vigente"&&<div style={{marginTop:16,padding:14,border:"1px solid #b4c6d4",borderRadius:12,background:"#f0f6fc",textAlign:"center"}}>
                <strong style={{display:"block",color:"#173b65",fontSize:15}}>Certificado de acreditación</strong>
                <p style={{fontSize:12,color:"#475569",lineHeight:1.5}}>Formato A4 vertical sin fotografía, con QR y código propio. Requiere autorización de RENACLI.</p>
                <p role="note" style={{fontSize:13,color:"#78350f",background:"#fffbeb",border:"1px solid #fcd34d",padding:12,borderRadius:9,lineHeight:1.5}}><strong>Importante: descarga única.</strong> Cada certificado autorizado podrá descargarse una sola vez. Guardá el PDF en tu dispositivo. Si necesitás otro certificado, deberás realizar una nueva solicitud y esperar la autorización de Administración.</p>
                <button type="button" onClick={gestionarCertificado} disabled={pagoPendiente||certificadoBusy||!["sin_solicitud","aprobado","descargado"].includes(certificado)} style={{border:0,borderRadius:10,background:certificado==="aprobado"?"#166534":certificado==="solicitado"?"#b45309":"#173b65",color:"white",padding:"12px 18px",fontSize:13,fontWeight:700,opacity:certificadoBusy ? 0.65 : 1}}>{pagoPendiente?"Pago pendiente · certificado bloqueado":certificadoBusy?"Procesando…":certificado==="aprobado"?"Descargar certificado autorizado":certificado==="solicitado"?"Solicitud pendiente de autorización":certificado==="rechazado"?"Solicitud rechazada":certificado==="no_disponible"?"Certificado no disponible":certificado==="sin_solicitud"?"Solicitar certificado":certificado==="descargado"?"Solicitar otro certificado":"Consultando autorización…"}</button>
                {certificado==="aprobado"&&certificadoAutorizadoEn&&<p role="status" style={{fontSize:12,color:"#166534",fontWeight:700}}>Autorizado por Administración el {new Date(certificadoAutorizadoEn).toLocaleDateString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})}.</p>}
                {certificado==="descargado"&&<p role="status" style={{fontSize:12,color:"#475569",fontWeight:700}}>La autorización anterior ya fue utilizada. Podés solicitar un nuevo certificado.</p>}
                {certificado==="solicitado"&&<p style={{fontSize:12,color:"#92400e"}}>El botón de descarga aparecerá cuando Administración autorice tu solicitud.</p>}
                {certificadoError&&<p role="alert" style={{color:"#991b1b",fontSize:12}}>{certificadoError}</p>}
              </div>}
              {mensajeValoracion ? (
                <div style={{ marginTop: "8px", color: "#b91c1c", fontSize: "12px", fontWeight: "bold" }}>
                  {mensajeValoracion}
                </div>
              ) : null}
            </div>
            </AvisosCredencial>
          </div>
        </section>

        {qrValoracion ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="QR para valorar el trabajo"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 50,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "18px",
              background: "rgba(15,23,42,0.78)",
            }}
          >
            <div style={{ width: "100%", maxWidth: "380px", borderRadius: "20px", background: "white", padding: "24px", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,.3)" }}>
              <h2 style={{ margin: 0, color: "#0f172a", fontSize: "21px" }}>Valorar este trabajo</h2>
              <p style={{ margin: "8px 0 16px", color: "#475569", fontSize: "13px", lineHeight: 1.45 }}>
                Mostrale este QR al cliente. No necesita instalar nada ni ingresar su correo.
              </p>
              <img src={qrValoracion} alt="QR para valorar el trabajo" style={{ width: "250px", height: "250px", maxWidth: "100%", display: "block", margin: "0 auto" }} />
              <p style={{ margin: "14px 0 0", color: "#166534", fontSize: "12px", fontWeight: "bold" }}>
                Válido por 24 horas · se usa una sola vez
              </p>
              {venceValoracion ? (
                <p style={{ margin: "5px 0 0", color: "#64748b", fontSize: "11px" }}>
                  Vence: {new Date(venceValoracion).toLocaleString("es-AR")}
                </p>
              ) : null}
              <button type="button" onClick={() => setQrValoracion("")} style={{ marginTop: "18px", border: "1px solid #cbd5e1", borderRadius: "9px", background: "white", color: "#334155", padding: "9px 18px", fontWeight: "bold", cursor: "pointer" }}>
                Cerrar
              </button>
            </div>
          </div>
        ) : null}

        {pasoBienvenida > 0 && !qrValoracion ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Guía de la credencial digital"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 70,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "18px",
              background: "rgba(15,23,42,0.78)",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "400px",
                borderRadius: "20px",
                background: "white",
                padding: "26px 24px",
                textAlign: "center",
                boxShadow: "0 20px 60px rgba(0,0,0,.3)",
              }}
            >
              <div
                style={{
                  color: "#075985",
                  fontSize: "11px",
                  fontWeight: "900",
                  letterSpacing: "0.08em",
                }}
              >
                GUÍA INICIAL · {pasoBienvenida} DE 3
              </div>

              {pasoBienvenida === 1 ? (
                <>
                  <div style={{ marginTop: "12px" }}><LogoInstitucional /></div>
                  <h2 style={{ margin: "8px 0 0", color: "#0f172a", fontSize: "23px" }}>
                    Tu credencial digital RENACLI
                  </h2>
                  <p style={{ margin: "12px 0 0", color: "#475569", fontSize: "14px", lineHeight: 1.55 }}>
                    Esta credencial identifica tu matrícula, categoría, estado y vigencia. El QR institucional permite que cualquier persona compruebe su autenticidad directamente en RENACLI.
                  </p>
                  <button type="button" onClick={() => setPasoBienvenida(2)} style={{ marginTop: "20px", width: "100%", border: 0, borderRadius: "10px", background: "#075985", color: "white", padding: "12px 18px", fontWeight: "bold", cursor: "pointer" }}>
                    Siguiente
                  </button>
                </>
              ) : pasoBienvenida === 2 ? (
                <>
                  <div style={{ marginTop: "12px", fontSize: "38px" }}>▤</div>
                  <h2 style={{ margin: "8px 0 0", color: "#0f172a", fontSize: "23px" }}>
                    PDF de la credencial
                  </h2>
                  <p style={{ margin: "12px 0 0", color: "#475569", fontSize: "14px", lineHeight: 1.55 }}>
                    Desde el botón <strong>“Solicitar credencial PDF”</strong> podés pedir una copia. RENACLI revisará la solicitud y, cuando quede habilitada, podrás descargarla o compartirla desde esta aplicación.
                  </p>
                  <button type="button" onClick={() => setPasoBienvenida(3)} style={{ marginTop: "20px", width: "100%", border: 0, borderRadius: "10px", background: "#075985", color: "white", padding: "12px 18px", fontWeight: "bold", cursor: "pointer" }}>
                    Siguiente
                  </button>
                </>
              ) : (
                <>
                  <div style={{ marginTop: "12px", fontSize: "38px", color: "#eab308" }}>★</div>
                  <h2 style={{ margin: "8px 0 0", color: "#0f172a", fontSize: "23px" }}>
                    Valoración de tu trabajo
                  </h2>
                  <p style={{ margin: "12px 0 0", color: "#475569", fontSize: "14px", lineHeight: 1.55 }}>
                    Al finalizar un trabajo, tocá el botón verde <strong>“Solicitar valoración”</strong> y mostrale el QR al cliente. Podrá calificarte sin instalar otra aplicación ni ingresar su correo. El QR dura 24 horas y acepta una sola valoración.
                  </p>
                  <button type="button" onClick={confirmarBienvenida} style={{ marginTop: "20px", width: "100%", border: 0, borderRadius: "10px", background: "#15803d", color: "white", padding: "12px 18px", fontWeight: "bold", cursor: "pointer" }}>
                    Entendido
                  </button>
                  <p style={{ margin: "9px 0 0", color: "#64748b", fontSize: "11px" }}>
                    Esta guía se muestra una sola vez en este teléfono.
                  </p>
                </>
              )}
            </div>
          </div>
        ) : null}

        {pasoAvisoValoracion > 0 && !qrValoracion && pasoBienvenida === 0 ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Actualización de la credencial"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 60,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "18px",
              background: "rgba(15,23,42,0.78)",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "390px",
                borderRadius: "20px",
                background: "white",
                padding: "26px 24px",
                textAlign: "center",
                boxShadow: "0 20px 60px rgba(0,0,0,.3)",
              }}
            >
              {pasoAvisoValoracion === 1 ? (
                <>
                  <div style={{ fontSize: "38px", lineHeight: 1 }}>★</div>
                  <div
                    style={{
                      marginTop: "12px",
                      color: "#15803d",
                      fontSize: "11px",
                      fontWeight: "900",
                      letterSpacing: "0.08em",
                    }}
                  >
                    ACTUALIZACIÓN DE LA CREDENCIAL
                  </div>
                  <h2
                    style={{
                      margin: "8px 0 0",
                      color: "#0f172a",
                      fontSize: "22px",
                    }}
                  >
                    ¡Enhorabuena! Incorporamos un botón para valorar tu trabajo
                  </h2>
                  <p
                    style={{
                      margin: "12px 0 0",
                      color: "#475569",
                      fontSize: "14px",
                      lineHeight: 1.55,
                    }}
                  >
                    Al final de tu credencial agregamos el botón verde
                    <strong> “Solicitar valoración”</strong>. Podés usarlo para que
                    un cliente valore un trabajo que realizaste.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPasoAvisoValoracion(2)}
                    style={{
                      marginTop: "20px",
                      width: "100%",
                      border: 0,
                      borderRadius: "10px",
                      background: "#15803d",
                      color: "white",
                      padding: "12px 18px",
                      fontWeight: "bold",
                      cursor: "pointer",
                    }}
                  >
                    Ver cómo funciona
                  </button>
                </>
              ) : (
                <>
                  <div style={{ fontSize: "36px", lineHeight: 1 }}>▣</div>
                  <h2
                    style={{
                      margin: "12px 0 0",
                      color: "#0f172a",
                      fontSize: "22px",
                    }}
                  >
                    ¿Cómo solicitar una valoración?
                  </h2>
                  <div
                    style={{
                      marginTop: "16px",
                      display: "grid",
                      gap: "10px",
                      textAlign: "left",
                    }}
                  >
                    {[
                      "Al terminar un trabajo, tocá “Solicitar valoración” al final de la credencial.",
                      "Mostrale al cliente el QR que aparece en pantalla.",
                      "El cliente lo escanea, elige las estrellas y envía su opinión sin correo ni instalación.",
                      "Cada QR dura 24 horas y admite una sola valoración.",
                    ].map((texto, indice) => (
                      <div
                        key={texto}
                        style={{
                          display: "flex",
                          gap: "10px",
                          alignItems: "flex-start",
                          color: "#475569",
                          fontSize: "13px",
                          lineHeight: 1.45,
                        }}
                      >
                        <span
                          style={{
                            minWidth: "24px",
                            height: "24px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: "999px",
                            background: "#dcfce7",
                            color: "#166534",
                            fontWeight: "900",
                          }}
                        >
                          {indice + 1}
                        </span>
                        <span>{texto}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={confirmarAvisoValoracion}
                    style={{
                      marginTop: "20px",
                      width: "100%",
                      border: 0,
                      borderRadius: "10px",
                      background: "#15803d",
                      color: "white",
                      padding: "12px 18px",
                      fontWeight: "bold",
                      cursor: "pointer",
                    }}
                  >
                    Entendido
                  </button>
                  <p
                    style={{
                      margin: "9px 0 0",
                      color: "#64748b",
                      fontSize: "11px",
                    }}
                  >
                    Este aviso no volverá a mostrarse en este teléfono.
                  </p>
                </>
              )}
            </div>
          </div>
        ) : null}
      </main>
    )
  }

  if (
    requiereConsentimiento &&
    tecnico
  ) {
    const puedeContinuar =
      aceptaReglamento &&
      aceptaPrivacidad

    return (
      <main
        style={{
          minHeight: "100vh",
          padding: "20px",
          background: "#f4f7fb",
        }}
      >
        <section
          style={{
            width: "100%",
            maxWidth: "680px",
            margin: "20px auto",
            background: "white",
            borderRadius: "22px",
            padding: "26px",
            boxShadow:
              "0 20px 60px rgba(15,23,42,0.12)",
          }}
        >
          <div
            style={{
              textAlign: "center",
              marginBottom: "20px",
            }}
          >
            <LogoInstitucional />

            <p
              style={{
                color: "#64748b",
              }}
            >
              {actualizandoReglamento
                ? "Actualización de Reglamento"
                : "Primer ingreso"}
            </p>
          </div>

          {actualizandoReglamento ? (
            <div
              style={{
                padding: "14px",
                background: "#fff7ed",
                border: "1px solid #fdba74",
                borderRadius: "12px",
                marginBottom: "18px",
                color: "#9a3412",
                fontSize: "14px",
                lineHeight: 1.55,
              }}
            >
              <strong>
                El Reglamento General RENACLI fue actualizado a la versión 1.1.
              </strong>

              <div
                style={{
                  marginTop: "6px",
                }}
              >
                Para continuar utilizando tu credencial digital,
                debés leer y aceptar la nueva versión. No es
                necesario volver a ingresar tu matrícula ni tu clave.
              </div>
            </div>
          ) : null}

          <div
            style={{
              padding: "14px",
              background: "#eff6ff",
              borderRadius: "12px",
              marginBottom: "24px",
            }}
          >
            <strong>
              {tecnico.nombre}
            </strong>

            <div>
              Matrícula:{" "}
              {tecnico.matricula}
            </div>
          </div>

          <AvisosCredencial dispositivoId={dispositivoId} matriculadoId={tecnico.id} matricula={tecnico.matricula} consentimientoGuardado={consentimientoGuardado} reglamento={textoReglamento} privacidad={textoPrivacidad}/>

          <h2>
            Reglamento General
          </h2>

          <p
            style={{
              fontSize: "13px",
              color: "#64748b",
            }}
          >
            Deslizá hasta el final para
            habilitar la aceptación.
          </p>

          <div
            onScroll={(event) =>
              detectarFinal(
                event,
                "reglamento"
              )
            }
            style={{
              height: "220px",
              overflowY: "auto",
              whiteSpace: "pre-line",
              padding: "16px",
              border:
                "1px solid #cbd5e1",
              borderRadius: "12px",
              background: "#f8fafc",
              lineHeight: 1.55,
              fontSize: "14px",
            }}
          >
            {textoReglamento}
          </div>

          <label
            style={{
              display: "flex",
              gap: "10px",
              alignItems: "center",
              marginTop: "12px",
              padding: "12px",
              borderRadius: "10px",
              background:
                llegoFinalReglamento
                  ? "#f0fdf4"
                  : "#f1f5f9",
              color:
                llegoFinalReglamento
                  ? "#166534"
                  : "#94a3b8",
              cursor:
                llegoFinalReglamento
                  ? "pointer"
                  : "not-allowed",
            }}
          >
            <input
              type="checkbox"
              disabled={
                !llegoFinalReglamento
              }
              checked={
                aceptaReglamento
              }
              onChange={(e) =>
                setAceptaReglamento(
                  e.target.checked
                )
              }
            />

            Acepto el Reglamento General
            RENACLI versión 1.1
          </label>

          <h2
            style={{
              marginTop: "30px",
            }}
          >
            Política de Privacidad
          </h2>

          <p
            style={{
              fontSize: "13px",
              color: "#64748b",
            }}
          >
            Deslizá hasta el final para
            habilitar la aceptación.
          </p>

          <div
            onScroll={(event) =>
              detectarFinal(
                event,
                "privacidad"
              )
            }
            style={{
              height: "220px",
              overflowY: "auto",
              whiteSpace: "pre-line",
              padding: "16px",
              border:
                "1px solid #cbd5e1",
              borderRadius: "12px",
              background: "#f8fafc",
              lineHeight: 1.55,
              fontSize: "14px",
            }}
          >
            {textoPrivacidad}
          </div>

          <label
            style={{
              display: "flex",
              gap: "10px",
              alignItems: "center",
              marginTop: "12px",
              padding: "12px",
              borderRadius: "10px",
              background:
                llegoFinalPrivacidad
                  ? "#f0fdf4"
                  : "#f1f5f9",
              color:
                llegoFinalPrivacidad
                  ? "#166534"
                  : "#94a3b8",
              cursor:
                llegoFinalPrivacidad
                  ? "pointer"
                  : "not-allowed",
            }}
          >
            <input
              type="checkbox"
              disabled={
                !llegoFinalPrivacidad
              }
              checked={
                aceptaPrivacidad
              }
              onChange={(e) =>
                setAceptaPrivacidad(
                  e.target.checked
                )
              }
            />

            Acepto la Política de
            Privacidad RENACLI versión 1.0
          </label>

          {puedeContinuar && (
            <div
              style={{
                marginTop: "24px",
              }}
            >
              <div
                style={{
                  padding: "14px",
                  marginBottom: "14px",
                  background: "#eff6ff",
                  borderRadius: "10px",
                  color: "#334155",
                  fontSize: "13px",
                  lineHeight: 1.55,
                }}
              >
                {actualizandoReglamento
                  ? "Al continuar, confirmás la aceptación del Reglamento General RENACLI versión 1.1 y de la Política de Privacidad versión 1.0. Se conservará tu elección anterior respecto de la autorización de publicación."
                  : "La publicación de datos es voluntaria e independiente de la aceptación del Reglamento y la Política de Privacidad."}
              </div>

              {!actualizandoReglamento&&<label style={{display:"flex",alignItems:"flex-start",gap:10,padding:12,marginBottom:14,borderRadius:10,background:"#f0f9ff",color:"#164e63",fontSize:14,lineHeight:1.5}}><input type="checkbox" checked={autorizaPublicacionInicial} onChange={e=>setAutorizaPublicacionInicial(e.target.checked)} style={{width:20,height:20,flexShrink:0}}/><span><strong>Autorizo la publicación de mis datos (opcional).</strong><br/>Podrán mostrarse nombre y apellido, fotografía, teléfono, localidad, provincia y especialidad en la verificación pública de mi matrícula. Puedo retirar la autorización desde la sección Privacidad, al final de mi credencial.</span></label>}
              <button
                type="button"
                onClick={
                  aceptarYContinuar
                }
                disabled={guardando}
                style={{
                  width: "100%",
                  padding: "15px",
                  border: 0,
                  borderRadius: "11px",
                  background: guardando
                    ? "#94a3b8"
                    : "#075985",
                  color: "white",
                  fontWeight: "bold",
                  fontSize: "16px",
                  cursor: guardando
                    ? "not-allowed"
                    : "pointer",
                }}
              >
                {guardando
                  ? "Guardando aceptación..."
                  : "ACEPTO Y CONTINUAR"}
              </button>
            </div>
          )}

          {mensaje && (
            <div
              style={{
                marginTop: "16px",
                padding: "12px",
                borderRadius: "10px",
                background: "#fee2e2",
                color: "#991b1b",
                textAlign: "center",
                fontWeight: "bold",
              }}
            >
              {mensaje}
            </div>
          )}
        </section>
      </main>
    )
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background:
          "linear-gradient(180deg,#075985 0%,#0c4a6e 42%,#f4f7fb 42%)",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "white",
          borderRadius: "22px",
          padding: "28px",
          boxShadow:
            "0 20px 60px rgba(15,23,42,0.18)",
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: "26px",
          }}
        >
          <LogoInstitucional />

          <p
            style={{
              color: "#64748b",
            }}
          >
            Credencial Digital del Técnico
            RENACLI
          </p>
        </div>

        {!aplicacionInstalada && (
          <div style={{marginBottom: 18, padding: 14, borderRadius: 10, background: "#e0f2fe", color: "#075985", fontSize: 14, lineHeight: 1.5}}>
            <strong>¿Primera vinculación?</strong> Instalá RENACLI y abrí la aplicación desde su ícono en la pantalla de inicio. No ingreses por WhatsApp ni desde el navegador antes de instalarla.
            <a href="/instalar" style={{display: "block", marginTop: 10, fontWeight: 700, color: "#075985"}}>Instalar aplicación</a>
          </div>
        )}
        <form
          onSubmit={
            enviarFormulario
          }
        >
          <label>
            <strong>
              Número de matrícula
            </strong>
          </label>

          <input
            value={matricula}
            onChange={(e) =>
              setMatricula(
                e.target.value.toUpperCase()
              )
            }
            placeholder="RNC-000000 o 000000"
            required
            style={{
              width: "100%",
              padding: "13px",
              margin: "7px 0 18px",
              border:
                "1px solid #cbd5e1",
              borderRadius: "10px",
            }}
          />

          <label>
            <strong>
              Clave de acceso
            </strong>
          </label>

          <input
            type="password"
            value={clave}
            onChange={(e) =>
              setClave(
                e.target.value
              )
            }
            required
            style={{
              width: "100%",
              padding: "13px",
              margin: "7px 0 20px",
              border:
                "1px solid #cbd5e1",
              borderRadius: "10px",
            }}
          />

          <button
            type="submit"
            disabled={
              cargando ||
              !dispositivoListo ||
              !dispositivoId
            }
            style={{
              width: "100%",
              padding: "13px",
              border: 0,
              borderRadius: "10px",
              background: "#075985",
              color: "white",
              fontWeight: "bold",
              cursor: cargando
                ? "not-allowed"
                : "pointer",
            }}
          >
            {cargando
              ? "Verificando..."
              : "Ingresar"}
          </button>
        </form>

        {mensaje && (
          <div
            style={{
              marginTop: "18px",
              padding: "12px",
              borderRadius: "10px",
              textAlign: "center",
              background:
                tipoMensaje === "ok"
                  ? "#dcfce7"
                  : "#fee2e2",
              color:
                tipoMensaje === "ok"
                  ? "#166534"
                  : "#991b1b",
            }}
          >
            {mensaje}
          </div>
        )}
      </section>
    </main>
  )
}

function Dato({
  titulo,
  valor,
}: {
  titulo: string
  valor: string
}) {
  return (
    <div
      style={{
        padding: "12px",
        borderRadius: "12px",
        background: "#f8fafc",
        border:
          "1px solid #e2e8f0",
      }}
    >
      <div
        style={{
          fontSize: "10px",
          color: "#64748b",
          fontWeight: "bold",
          textTransform: "uppercase",
        }}
      >
        {titulo}
      </div>

      <div
        style={{
          marginTop: "4px",
          color: "#0f172a",
          fontSize: "13px",
          fontWeight: "bold",
          wordBreak: "break-word",
        }}
      >
        {valor}
      </div>
    </div>
  )
}
