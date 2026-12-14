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

    return (
      uno.length === dos.length &&
      timingSafeEqual(uno, dos)
    )
  } catch {
    return false
  }
}

async function autenticar(request: Request) {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL

  const secret =
    process.env.SUPABASE_SECRET_KEY

  if (!url || !secret) {
    return null
  }

  const dispositivoId = String(
    request.headers.get(
      "x-renacli-device-id",
    ) ?? "",
  ).trim()

  if (dispositivoId.length < 8) {
    return null
  }

  const cookieStore =
    await cookies()

  const token =
    cookieStore.get(
      "renacli_credencial_session",
    )?.value

  if (!token) {
    return null
  }

  const partes = token.split(".")

  if (partes.length !== 3) {
    return null
  }

  const matriculadoId =
    Number(partes[0])

  if (
    !Number.isInteger(matriculadoId) ||
    matriculadoId <= 0
  ) {
    return null
  }

  if (
    partes[1] !== dispositivoId
  ) {
    return null
  }

  const firma =
    crearFirma(
      matriculadoId,
      dispositivoId,
      secret,
    )

  if (
    !compararFirmas(
      partes[2],
      firma,
    )
  ) {
    return null
  }

  const supabase =
    createClient(
      url,
      secret,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    )

  const {data:cred,error}=await supabase.from("credenciales_app_tecnico").select("habilitada,dispositivo_id").eq("matriculado_id",matriculadoId).maybeSingle()
  if(error||cred?.habilitada!==true||cred.dispositivo_id!==dispositivoId)return null
  return {
    matriculadoId,
    supabase,
  }
}

export const dynamic="force-dynamic"
export const runtime="nodejs"
export async function GET(request:Request){
 const sesion=await autenticar(request)
 if(!sesion)return NextResponse.json({ok:false,mensaje:"Sesión no autorizada."},{status:401})
 try{
 const pago=await sesion.supabase.rpc("renacli_estado_pago_acceso",{p_id:sesion.matriculadoId});if(pago.error||typeof pago.data?.pendiente!=="boolean")return NextResponse.json({ok:false,mensaje:"No se pudo verificar el pago."},{status:503});if(pago.data.pendiente)return NextResponse.json({ok:false,mensaje:"Pago pendiente de acreditación. Documento no disponible."},{status:403});
 const habilitacion=await sesion.supabase.rpc("renacli_documentos_habilitados",{p_id:sesion.matriculadoId})
 if(habilitacion.error||typeof habilitacion.data!=="boolean")return NextResponse.json({ok:false,mensaje:"No se pudo verificar la asignación."},{status:503})
 if(!habilitacion.data)return NextResponse.json({ok:false,mensaje:"Documentación inhabilitada hasta la asignación definitiva."},{status:403})
 const secret=process.env.SUPABASE_SECRET_KEY!
 const time=String(Date.now())
 const signature=createHmac("sha256",secret).update("renacli-pdf-auto:"+sesion.matriculadoId+":"+time+":").digest("hex")
 const r=await fetch("https://www.renacli.com.ar/api/carnet-pdf/"+sesion.matriculadoId+"?auto=1",{headers:{"x-renacli-pdf-time":time,"x-renacli-pdf-signature":signature},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(25000)})
 if(!r.ok){let mensaje="No se pudo preparar el PDF.";try{const d=await r.json();mensaje=d.error||mensaje}catch{}return NextResponse.json({ok:false,mensaje},{status:r.status})}
 const codigo=r.headers.get("x-renacli-document-code")||""
 if(!/^RPDF-[A-F0-9]{16}$/.test(codigo)||!r.headers.get("content-type")?.includes("application/pdf"))return NextResponse.json({ok:false,mensaje:"Respuesta de documento no válida."},{status:503})
 return new NextResponse(Buffer.from(await r.arrayBuffer()),{headers:{"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="Credencial-RENACLI-'+codigo+'.pdf"',"Cache-Control":"private, no-store","X-RENACLI-Document-Code":codigo}})
 }catch{return NextResponse.json({ok:false,mensaje:"No se pudo recuperar el documento. Intentá nuevamente."},{status:503})}
}
