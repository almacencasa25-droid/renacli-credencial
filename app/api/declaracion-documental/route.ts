import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@supabase/supabase-js"
import { createHmac, timingSafeEqual } from "node:crypto"

export const dynamic="force-dynamic"
export const runtime="nodejs"
const version="2026-12-05.1"
const texto="Declaro que no modificaré ni adulteraré credenciales o documentos emitidos por RENACLI, ni crearé o difundiré certificados no autorizados utilizando su nombre, logotipo o identificación institucional. No alteraré fechas, categorías, estados ni códigos de verificación, ni cederé mi matrícula a terceros. Los documentos auténticos podrán difundirse cuando esté autorizado. Los incumplimientos graves podrán dar lugar a suspensión preventiva inmediata ante indicios fundados, revisión del caso con derecho a descargo, baja definitiva si se comprueba el incumplimiento y acciones legales que correspondan. RENACLI conservará mi matrícula, versión, texto y fecha y hora de aceptación para acreditar mi declaración, sin publicación de estos datos."
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}})
async function gestionar(request:Request,aceptar:boolean){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,secret=process.env.SUPABASE_SECRET_KEY
  if(!url||!secret)return json({ok:false},503)
  const device=(request.headers.get("x-renacli-device-id")||"").trim()
  const token=(await cookies()).get("renacli_credencial_session")?.value||""
  const [rawId,bound,signature,...rest]=token.split(".")
  const id=Number(rawId)
  if(rest.length||!Number.isSafeInteger(id)||id<=0||device.length<8||device!==bound||!signature||!/^[0-9a-f]{64}$/i.test(signature))return json({ok:false},401)
  const expected=createHmac("sha256",secret).update(id+":"+device).digest()
  if(!timingSafeEqual(Buffer.from(signature,"hex"),expected))return json({ok:false},401)
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:cred,error:ec}=await db.from("credenciales_app_tecnico").select("dispositivo_id,habilitada").eq("matriculado_id",id).maybeSingle()
  if(ec)return json({ok:false},503)
  if(!cred||cred.habilitada!==true||cred.dispositivo_id!==device)return json({ok:false},401)
  const {data:m,error:em}=await db.from("matriculados").select("numero_matricula,estado,fecha_vencimiento").eq("id",id).maybeSingle()
  if(em||!m)return json({ok:false},503)
  const hoy=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
  if(m.estado!=="vigente"||!m.fecha_vencimiento||m.fecha_vencimiento<hoy)return json({ok:true,requerida:false,aceptado:false,version,texto})
  const tabla=db.from("renacli_aceptaciones_documentales")
  if(aceptar){
   const body=await request.json()
   if(body.acepto!==true||body.version!==version||body.texto!==texto)return json({ok:false},400)
   const {error}=await tabla.upsert({matriculado_id:id,numero_matricula:m.numero_matricula,version,texto},{onConflict:"matriculado_id,numero_matricula,version",ignoreDuplicates:true})
   if(error)return json({ok:false},503)
  }
  const {data,error}=await db.from("renacli_aceptaciones_documentales").select("aceptado_en").eq("matriculado_id",id).eq("numero_matricula",m.numero_matricula).eq("version",version).maybeSingle()
  if(error)return json({ok:false},503)
  return json({ok:true,requerida:true,aceptado:!!data,version,texto,fecha:data?.aceptado_en||null})
 }catch{return json({ok:false},503)}
}
export async function GET(r:Request){return gestionar(r,false)}
export async function POST(r:Request){return gestionar(r,true)}
