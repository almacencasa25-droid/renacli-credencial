import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@supabase/supabase-js"
import { createHmac, timingSafeEqual } from "node:crypto"

export const dynamic="force-dynamic"
export const runtime="nodejs"
const headers={"Cache-Control":"private, no-store"}
function json(data:unknown,status=200){return NextResponse.json(data,{status,headers})}
export async function GET(request:Request){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,secret=process.env.SUPABASE_SECRET_KEY
  if(!url||!secret)return json({ok:false},503)
  const device=(request.headers.get("x-renacli-device-id")||"").trim()
  const token=(await cookies()).get("renacli_credencial_session")?.value||""
  const [rawId,bound,signature,...rest]=token.split(".")
  const id=Number(rawId)
  if(rest.length||!Number.isSafeInteger(id)||id<=0||device.length<8||device!==bound||!signature)return json({ok:false},401)
  if(!/^[0-9a-f]{64}$/i.test(signature))return json({ok:false},401)
  const expected=createHmac("sha256",secret).update(id+":"+device).digest()
  if(!timingSafeEqual(Buffer.from(signature,"hex"),expected))return json({ok:false},401)
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:cred,error:ec}=await db.from("credenciales_app_tecnico").select("dispositivo_id,habilitada").eq("matriculado_id",id).maybeSingle()
  if(ec)return json({ok:false},503)
  if(!cred||cred.habilitada!==true||cred.dispositivo_id!==device){
   const {data:cerrado,error}=await db.from("matriculados").select("numero_matricula,estado,registro_cancelado_en").eq("id",id).maybeSingle()
   if(error)return json({ok:false},503)
   if(cerrado?.registro_cancelado_en&&!cerrado.numero_matricula&&cerrado.estado==="baja_definitiva")return json({ok:true,tramiteCerrado:true})
    if(cred?.habilitada===false&&cred.dispositivo_id===null&&cerrado?.numero_matricula){const {data:impago,error:ei}=await db.from("renacli_ordenes_pago").select("id").eq("matriculado_id",id).eq("matricula_snapshot",cerrado.numero_matricula).not("desvinculado_impago_en","is",null).limit(1);if(ei)return json({ok:false},503);if(impago?.length)return json({ok:false,pagoVencido:true},401)}
   return json({ok:false},401)
  }
  const {data:m,error:em}=await db.from("matriculados").select("numero_matricula,fecha_vencimiento,acepta_reglamento,acepta_privacidad,autoriza_publicacion,fecha_aceptacion_terminos,version_reglamento,version_privacidad,created_at,fecha_emision,registro_confirmado_en,registro_provisorio,registro_cancelado_en,estado").eq("id",id).maybeSingle()
  if(em||!m)return json({ok:false},503)
  const pago=await db.rpc("renacli_estado_pago_acceso",{p_id:id});if(pago.error||typeof pago.data?.pendiente!=="boolean")return json({ok:false},503)
  const aceptado=m.acepta_reglamento===true&&m.acepta_privacidad===true&&!!m.fecha_aceptacion_terminos&&m.version_reglamento==="1.1"&&m.version_privacidad==="1.0"
  let pendientes:{importe:number;enlace:string|null;transferenciaInformada:boolean;avisoId:string|null;vence:string|null;desvinculacionVence:string|null;arancel:number|null;descuento:number;vencida:boolean;enlaceComprobante:string|null}[]=[]
  if(m.fecha_vencimiento&&m.numero_matricula){
   const {data,error}=await db.from("renacli_ordenes_pago").select("id,importe,enlace,canal_pago,transferencia_aviso_en,transferencia_token,solicitud_vence_en,desvinculacion_vence_en,arancel_snapshot,descuento_snapshot").eq("matriculado_id",id).eq("matricula_snapshot",m.numero_matricula).eq("vencimiento_snapshot",m.fecha_vencimiento).eq("estado","pendiente").eq("tipo","regularizacion")
   if(error)return json({ok:false},503)
   pendientes=(data||[]).map(o=>{
    let enlace:string|null=null
    try{const u=new URL(o.enlace||"");if(u.protocol==="https:"&&["www.mercadopago.com.ar","www.mercadopago.com"].includes(u.hostname)&&!u.username&&!u.password)enlace=u.href}catch{}
    const transferenciaInformada=o.canal_pago==="transferencia"&&!!o.transferencia_aviso_en
    if(o.canal_pago==="transferencia"){
      enlace=!transferenciaInformada&&typeof o.transferencia_token==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.transferencia_token)?"https://www.renacli.com.ar/pagar-transferencia/"+o.transferencia_token:null
    }
    const vencida=!!o.solicitud_vence_en&&Date.parse(o.solicitud_vence_en)<=Date.now()
    const enlaceComprobante=o.canal_pago==="transferencia"?enlace:null
    return {importe:Number(o.importe),enlace:vencida?null:enlace,vence:o.solicitud_vence_en||null,desvinculacionVence:o.desvinculacion_vence_en||null,arancel:o.arancel_snapshot==null?null:Number(o.arancel_snapshot),descuento:Number(o.descuento_snapshot||0),vencida,enlaceComprobante,transferenciaInformada,avisoId:transferenciaInformada?String(o.id)+":"+String(o.transferencia_aviso_en):null}
   })
  }
  // Private notices are resolved only from the authenticated device identity.
  const ahora=new Date().toISOString()
  const [individuales,generales]=await Promise.all([
   db.from("renacli_mensajes_privados").select("id,titulo,mensaje,creado_en,mostrar_una_vez").eq("alcance","individual").eq("matriculado_id",id).eq("matricula",m.numero_matricula).eq("activo",true).or("vence_en.is.null,vence_en.gt."+ahora).order("creado_en",{ascending:false}).limit(20),
   db.from("renacli_mensajes_privados").select("id,titulo,mensaje,creado_en,mostrar_una_vez").eq("alcance","todos").eq("activo",true).or("vence_en.is.null,vence_en.gt."+ahora).order("creado_en",{ascending:false}).limit(20)
  ])
  // Las altas de principios de enero reciben la bienvenida individual, no dos saludos de Año Nuevo.
  const inicioAlta2027=Date.parse("2027-01-01T03:00:00Z"), finAlta2027=Date.parse("2027-01-16T03:00:00Z")
  const fechaAlta=Date.parse(m.registro_confirmado_en||m.created_at||"")
  const altaNueva2027=m.estado==="vigente"&&!m.registro_cancelado_en&&fechaAlta>=inicioAlta2027&&fechaAlta<finAlta2027&&
    (!!m.registro_confirmado_en||m.registro_provisorio===true||(!!m.fecha_emision&&m.fecha_emision>="2027-01-01"&&m.fecha_emision<"2027-01-16"))
  const generalesVisibles=(generales.data||[]).filter(aviso=>!altaNueva2027||aviso.id!=="682489e0-582d-4c17-bb52-08eb5b17ee88")
  const disponibles=individuales.error||generales.error?[]:[...(individuales.data||[]),...generalesVisibles].sort((a,b)=>b.creado_en.localeCompare(a.creado_en))
  const unicos=disponibles.filter(m=>m.mostrar_una_vez).map(m=>m.id)
  let mensajes=disponibles
  if(unicos.length){
   const {data:leidos,error}=await db.from("renacli_mensajes_leidos").select("mensaje_id").eq("matriculado_id",id).in("mensaje_id",unicos)
   // Si falla la consulta, no repetir avisos de una sola lectura ni bloquear el acceso.
   const vistos=new Set((leidos||[]).map(m=>m.mensaje_id))
   mensajes=disponibles.filter(m=>!m.mostrar_una_vez||(!error&&!vistos.has(m.id)))
  }
  // Test privado, sin órdenes de cobro ni acceso a datos bancarios.
  let pruebaPago:{importe:number}|null=null
  if(id===3&&m.numero_matricula==="RNC-447052"&&m.estado==="vigente"&&!pago.data.pendiente&&!pago.data.bloqueado&&individuales.data?.some(aviso=>aviso.titulo==="PRUEBA INTERNA · SIMULAR PAGO EXISTENTE")){
   const tarifa=await db.from("renacli_valores_vigentes").select("importe").eq("codigo","renovacion").maybeSingle()
   const importe=Number(tarifa.data?.importe)
   if(!tarifa.error&&Number.isFinite(importe)&&importe>0)pruebaPago={importe}
  }
  return json({ok:true,pago:pago.data,pendientes:pago.data.pendiente?pendientes:[],aceptado,autorizaPublicacion:m.autoriza_publicacion===true,mensajes,pruebaPago})
 }catch{return json({ok:false},503)}
}

export async function POST(request:Request){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,secret=process.env.SUPABASE_SECRET_KEY
  if(!url||!secret)return json({ok:false},503)
  const origin=request.headers.get("origin")
  if(origin!==new URL(request.url).origin&&origin!=="https://credencial.renacli.com.ar"&&origin!=="https://renacli-credencial.vercel.app")return json({ok:false},403)
  const device=(request.headers.get("x-renacli-device-id")||"").trim()
  const token=(await cookies()).get("renacli_credencial_session")?.value||""
  const [rawId,bound,signature,...rest]=token.split(".")
  const id=Number(rawId)
  if(rest.length||!Number.isSafeInteger(id)||id<=0||device.length<8||device!==bound||!signature||!/^[0-9a-f]{64}$/i.test(signature))return json({ok:false},401)
  const expected=createHmac("sha256",secret).update(id+":"+device).digest()
  if(!timingSafeEqual(Buffer.from(signature,"hex"),expected))return json({ok:false},401)
  const b=await request.json()
  if(!b||!["vista_provisoria","leer_aviso","publicacion"].includes(b.accion))return json({ok:false},400)
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  if(b.accion==="publicacion"){
   if(process.env.VERCEL_ENV==="preview")return json({ok:false,mensaje:"Los cambios no están disponibles en vista previa."},403)
   if(typeof b.autoriza!=="boolean"||b.confirmar!==true)return json({ok:false,mensaje:"Confirmá expresamente tu decisión."},400)
   const {data,error}=await db.rpc("renacli_cambiar_publicacion",{p_id:id,p_device:device,p_autoriza:b.autoriza})
   if(error){console.error("Error registrando la autorización de publicación",error.code);return json({ok:false,mensaje:"No se pudo registrar tu decisión. Volvé a intentar."},503)}
   if(data!=="ok")return json({ok:false,mensaje:data==="terminos"?"Primero aceptá los términos vigentes.":"La sesión no es válida. Ingresá nuevamente."},403)
   return json({ok:true,autorizaPublicacion:b.autoriza})
  }
  if(b.accion==="leer_aviso"){
   if(typeof b.mensaje_id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.mensaje_id))return json({ok:false},400)
   const [cred,mat,aviso]=await Promise.all([
    db.from("credenciales_app_tecnico").select("habilitada,dispositivo_id").eq("matriculado_id",id).maybeSingle(),
    db.from("matriculados").select("numero_matricula").eq("id",id).maybeSingle(),
    db.from("renacli_mensajes_privados").select("alcance,matriculado_id,matricula").eq("id",b.mensaje_id).eq("mostrar_una_vez",true).eq("activo",true).or("vence_en.is.null,vence_en.gt."+new Date().toISOString()).maybeSingle()
   ])
   if(cred.error||mat.error||aviso.error)return json({ok:false},503)
   if(!cred.data?.habilitada||cred.data.dispositivo_id!==device||!mat.data||!aviso.data)return json({ok:false},403)
   if(aviso.data.alcance!=="todos"&&(aviso.data.alcance!=="individual"||aviso.data.matriculado_id!==id||aviso.data.matricula!==mat.data.numero_matricula))return json({ok:false},403)
   const {error}=await db.from("renacli_mensajes_leidos").upsert({mensaje_id:b.mensaje_id,matriculado_id:id},{onConflict:"mensaje_id,matriculado_id",ignoreDuplicates:true})
   return json({ok:!error},error?503:200)
  }
  const {data,error}=await db.rpc("renacli_consumir_vista_provisoria",{p_id:id,p_device:device})
  if(error)return json({ok:false},503)
  return json({ok:data===true},data===true?200:409)
 }catch{return json({ok:false},503)}
}
