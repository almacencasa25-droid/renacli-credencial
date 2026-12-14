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
async function consultar(sesion:NonNullable<Awaited<ReturnType<typeof autenticar>>>){
 const pago=await sesion.supabase.rpc("renacli_estado_pago_acceso",{p_id:sesion.matriculadoId});if(pago.error||typeof pago.data?.pendiente!=="boolean")return {ok:false,estado:"error",mensaje:"No se pudo verificar el pago."};if(pago.data.pendiente)return {ok:true,estado:"no_disponible",mensaje:"Pago pendiente de acreditación."};
 const habilitacion=await sesion.supabase.rpc("renacli_documentos_habilitados",{p_id:sesion.matriculadoId})
 if(habilitacion.error||typeof habilitacion.data!=="boolean")return {ok:false,estado:"error",mensaje:"No se pudo verificar la asignación."}
 if(!habilitacion.data)return {ok:true,estado:"no_disponible",mensaje:"Documentación inhabilitada hasta la asignación definitiva."}
 const {data:m,error:e}=await sesion.supabase.from("matriculados").select("estado,fecha_vencimiento,acepta_reglamento,acepta_privacidad,fecha_aceptacion_terminos,version_reglamento,version_privacidad").eq("id",sesion.matriculadoId).maybeSingle()
 const hoy=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
 if(e||!m)return {ok:false,estado:"error",mensaje:"No se pudo consultar la matrícula."}
 if(m.estado!=="vigente"||!m.fecha_vencimiento||m.fecha_vencimiento<hoy||!m.acepta_reglamento||!m.acepta_privacidad||!m.fecha_aceptacion_terminos||m.version_reglamento!=="1.1"||m.version_privacidad!=="1.0")return {ok:true,estado:"no_disponible",mensaje:"Disponible con matrícula vigente y términos aceptados."}
 const {data,error}=await sesion.supabase.rpc("renacli_pdf_disponibilidad",{p_id:sesion.matriculadoId})
 if(error)return {ok:false,estado:"error",mensaje:"No se pudo consultar el documento."}
 const actual=data?.[0]
 return {ok:true,estado:actual?.verificado?"verificada":"disponible",codigo_documento:actual?.codigo||null}
}
export async function GET(request:Request){
 const sesion=await autenticar(request)
 if(!sesion)return NextResponse.json({ok:false,mensaje:"Sesión no autorizada."},{status:401})
 const estado=await consultar(sesion)
 return NextResponse.json(estado,{status:estado.ok?200:503,headers:{"Cache-Control":"private, no-store"}})
}
export async function POST(request:Request){
 const sesion=await autenticar(request)
 if(!sesion)return NextResponse.json({ok:false,mensaje:"Sesión no autorizada."},{status:401})
 const estado=await consultar(sesion)
 if(!estado.ok||estado.estado==="no_disponible")return NextResponse.json(estado,{status:409})
 if(estado.estado==="disponible")return NextResponse.json(estado)
 const anterior=estado.codigo_documento
 if(!anterior||!/^RPDF-[A-F0-9]{16}$/.test(anterior))return NextResponse.json({ok:false,mensaje:"Código inválido."},{status:409})
 try{
 const secret=process.env.SUPABASE_SECRET_KEY!
 const time=String(Date.now())
 const signature=createHmac("sha256",secret).update("renacli-pdf-auto:"+sesion.matriculadoId+":"+time+":"+anterior).digest("hex")
 const r=await fetch("https://www.renacli.com.ar/api/carnet-pdf/"+sesion.matriculadoId+"?auto=1&anterior="+encodeURIComponent(anterior),{headers:{"x-renacli-pdf-time":time,"x-renacli-pdf-signature":signature},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(25000)})
 if(!r.ok)return NextResponse.json({ok:false,mensaje:"No se pudo emitir el nuevo PDF. Actualizá e intentá nuevamente."},{status:503})
 await r.arrayBuffer()
 return NextResponse.json({ok:true,estado:"disponible",codigo_documento:r.headers.get("x-renacli-document-code")})
 }catch{return NextResponse.json({ok:false,mensaje:"No se pudo generar el documento. Volvé a intentar."},{status:503})}
}
