import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createHmac, timingSafeEqual } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import type { MetadataRoute } from "next"

export const dynamic="force-dynamic"
export const runtime="nodejs"

const iconosHabituales: NonNullable<MetadataRoute.Manifest["icons"]>=[
 {src:"/api/icono",sizes:"192x192",type:"image/png"},
 {src:"/api/icono",sizes:"512x512",type:"image/png"}
]
const iconosActualizados: NonNullable<MetadataRoute.Manifest["icons"]>=[
 {src:"/icono-renacli-nuevo-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
 {src:"/icono-renacli-nuevo-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
 {src:"/icono-renacli-nuevo-maskable.png",sizes:"512x512",type:"image/png",purpose:"maskable"}
]

// El manifiesto conserva la identidad y URL de instalación existentes.
// Solo una sesión firmada del titular y su dispositivo aún vinculado
// pueden recibir los iconos nuevos; ante cualquier error se usa el original.
async function iconoActualizadoAutorizado():Promise<boolean>{
 try{
  const secret=process.env.SUPABASE_SECRET_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL
  if(!secret||!url)return false
  const token=(await cookies()).get("renacli_credencial_session")?.value||""
  const [id,device,firma,...rest]=token.split(".")
  if(rest.length||id!=="3"||!device||device.length<8||!firma||!/^[0-9a-f]{64}$/i.test(firma))return false
  const esperada=createHmac("sha256",secret).update("3:"+device).digest()
  if(!timingSafeEqual(Buffer.from(firma,"hex"),esperada))return false
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  const [m,c]=await Promise.all([
   db.from("matriculados").select("numero_matricula,estado").eq("id",3).maybeSingle(),
   db.from("credenciales_app_tecnico").select("dispositivo_id,habilitada").eq("matriculado_id",3).maybeSingle()
  ])
  return !m.error&&!c.error&&m.data?.numero_matricula==="RNC-447052"&&m.data.estado==="vigente"&&c.data?.habilitada===true&&c.data.dispositivo_id===device
 }catch{return false}
}

export async function GET(){
 const actualizado=await iconoActualizadoAutorizado()
 if(actualizado)console.info("[RENACLI] Manifiesto de icono actualizado autorizado")
 const manifest:MetadataRoute.Manifest={
  name:"RENACLI Credencial Digital",
  short_name:"RENACLI",
  description:"Credencial Digital RENACLI para técnicos matriculados.",
  start_url:"/",
  display:"standalone",
  background_color:"#eef5fa",
  theme_color:"#0d4f7c",
  orientation:"portrait",
  icons:actualizado?iconosActualizados:iconosHabituales
 }
 return NextResponse.json(manifest,{headers:{
  "Content-Type":"application/manifest+json; charset=utf-8",
  "Cache-Control":"private, no-store, max-age=0",
  "CDN-Cache-Control":"no-store",
  "Vercel-CDN-Cache-Control":"no-store",
  "Vary":"Cookie",
  "X-Content-Type-Options":"nosniff"
 }})
}
