import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@supabase/supabase-js"
import { createHmac, timingSafeEqual } from "crypto"

function crearFirma(
  matriculadoId: number,
  dispositivoId: string,
  secreto: string,
) {
  return createHmac("sha256", secreto)
    .update(`${matriculadoId}:${dispositivoId}`)
    .digest("hex")
}

function compararFirmas(a: string, b: string) {
  try {
    const uno = Buffer.from(a, "hex")
    const dos = Buffer.from(b, "hex")
    return uno.length === dos.length && timingSafeEqual(uno, dos)
  } catch {
    return false
  }
}

async function autenticar(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!url || !secret) return null

  const dispositivoId = String(
    request.headers.get("x-renacli-device-id") ?? "",
  ).trim()
  if (dispositivoId.length < 8) return null

  const cookieStore = await cookies()
  const token = cookieStore.get("renacli_credencial_session")?.value
  if (!token) return null

  const partes = token.split(".")
  if (partes.length !== 3) return null

  const matriculadoId = Number(partes[0])
  if (!Number.isInteger(matriculadoId) || matriculadoId <= 0) return null
  if (partes[1] !== dispositivoId) return null

  const firma = crearFirma(matriculadoId, dispositivoId, secret)
  if (!compararFirmas(partes[2], firma)) return null

  const supabase = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const {data:cred,error}=await supabase.from("credenciales_app_tecnico").select("habilitada,dispositivo_id").eq("matriculado_id",matriculadoId).maybeSingle()
  if(error||cred?.habilitada!==true||cred.dispositivo_id!==dispositivoId)return null
  return { matriculadoId, supabase }
}

export const dynamic="force-dynamic"
export const runtime="nodejs"
const tabla="renacli_certificados_acreditacion"
const json=(d:unknown,status=200)=>NextResponse.json(d,{status,headers:{"Cache-Control":"private, no-store"}})
async function gestionar(req:Request,solicitar:boolean){
 try{
 const s=await autenticar(req)
 if(!s)return json({ok:false,mensaje:"Sesión no autorizada."},401)
 const db=s.supabase
 const pago=await db.rpc("renacli_estado_pago_acceso",{p_id:s.matriculadoId});if(pago.error||typeof pago.data?.pendiente!=="boolean")return json({ok:false,mensaje:"No se pudo verificar el pago."},503);if(pago.data.pendiente)return solicitar||new URL(req.url).searchParams.get("descargar")==="1"?json({ok:false,mensaje:"Pago pendiente de acreditación. Certificado no disponible."},403):json({ok:true,estado:"no_disponible",mensaje:"Pago pendiente de acreditación."});
 const habilitacion=await db.rpc("renacli_documentos_habilitados",{p_id:s.matriculadoId})
 if(habilitacion.error||typeof habilitacion.data!=="boolean")return json({ok:false,mensaje:"No se pudo verificar la asignación."},503)
 if(!habilitacion.data)return solicitar||new URL(req.url).searchParams.get("descargar")==="1"?json({ok:false,mensaje:"Documentación inhabilitada hasta la asignación definitiva."},403):json({ok:true,estado:"no_disponible",mensaje:"Matrícula no asignada definitivamente."})
 const {data:m,error:em}=await db.from("matriculados").select("numero_matricula,apellido_nombre,estado,fecha_emision,fecha_ultima_acreditacion,fecha_vencimiento,categoria_tecnica,especialidad,acepta_reglamento,acepta_privacidad,version_reglamento,version_privacidad").eq("id",s.matriculadoId).maybeSingle()
 const hoy=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
 if(em||!m)return json({ok:false,mensaje:"No se pudo consultar la matrícula."},503)
 const emision=m.fecha_ultima_acreditacion||m.fecha_emision
 if(m.estado!=="vigente"||!emision||!m.fecha_vencimiento||m.fecha_vencimiento<hoy||!m.acepta_reglamento||!m.acepta_privacidad||m.version_reglamento!=="1.1"||m.version_privacidad!=="1.0")return json({ok:true,estado:"no_disponible"})
 const {data:aceptacion,error:ea}=await db.from("renacli_aceptaciones_documentales").select("aceptado_en").eq("matriculado_id",s.matriculadoId).eq("numero_matricula",m.numero_matricula).eq("version","2026-12-05.1").maybeSingle()
 if(ea)return json({ok:false,mensaje:"No se pudo comprobar la declaración."},503)
 if(!aceptacion)return json({ok:true,estado:"no_disponible"})
 const datos={matriculado_id:s.matriculadoId,numero_matricula:m.numero_matricula,fecha_emision:emision,fecha_vencimiento:m.fecha_vencimiento,categoria_tecnica:m.categoria_tecnica||"base"}
 if(solicitar){
 const {data:idSolicitud,error}=await db.rpc("renacli_solicitar_certificado_una_entrega",{p_id:s.matriculadoId})
 if(error)return json({ok:false,mensaje:"No se pudo registrar la solicitud."},503)
 if(!idSolicitud)return json({ok:false,mensaje:"La matrícula no está habilitada para solicitar el certificado."},403)
 }
 const {data:c,error}=await db.from(tabla).select("id,estado,codigo_documento,solicitado_en,aprobado_en,descargado_en").match(datos).order("solicitado_en",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle()
 if(error)return json({ok:false,mensaje:"No se pudo consultar la solicitud."},503)
 const autorizado=c?.estado==="aprobado"&&!!c.aprobado_en&&/^RPDF-[A-F0-9]{16}$/.test(c.codigo_documento||"")
 if(new URL(req.url).searchParams.get("descargar")==="1"){
 if(solicitar||!autorizado||!c)return json({ok:false,mensaje:"Certificado pendiente de autorización."},403)
 if(c.descargado_en)return json({ok:false,estado:"descargado",mensaje:"Este certificado ya fue descargado. Solicitá otro para obtener una nueva autorización."},409)
 const secret=process.env.SUPABASE_SECRET_KEY!
 const ts=String(Date.now()),id=String(c.id),matriculado=String(s.matriculadoId)
 const firma=createHmac("sha256",secret).update("renacli:certificado-descarga:v1:"+id+":"+matriculado+":"+ts).digest("hex")
 const r=await fetch("https://www.renacli.com.ar/api/certificados/descarga-actual",{method:"POST",headers:{"x-renacli-certificado":id,"x-renacli-matriculado":matriculado,"x-renacli-ts":ts,"x-renacli-firma":firma},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(25000)})
 if(r.status===409)return json({ok:false,estado:"descargado",mensaje:"La autorización ya fue utilizada o dejó de estar disponible. Consultá el estado y solicitá otro certificado."},409)
 if(!r.ok||!r.headers.get("content-type")?.includes("application/pdf"))return json({ok:false,mensaje:"No se pudo preparar el certificado actualizado. Reintentá."},r.status===403?403:503)
 const pdf=Buffer.from(await r.arrayBuffer())
 if(pdf.subarray(0,5).toString()!=="%PDF-")return json({ok:false,mensaje:"Archivo no disponible."},503)
 return new NextResponse(pdf,{headers:{"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="Certificado-RENACLI-'+c.codigo_documento+'.pdf"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}})
 }
 return json({ok:true,estado:c?.descargado_en?"descargado":c?.estado==="aprobado"&&!autorizado?"no_disponible":c?.estado||"sin_solicitud",codigo:autorizado?c?.codigo_documento:null,aprobado_en:autorizado?c?.aprobado_en:null})
 }catch{return json({ok:false,mensaje:"No se pudo completar la operación."},503)}
}
export async function GET(r:Request){return gestionar(r,false)}
export async function POST(r:Request){return gestionar(r,true)}
