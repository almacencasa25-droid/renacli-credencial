import type { Metadata } from "next"
import { cookies } from "next/headers"
import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import IconoPiloto from "./piloto"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export const metadata: Metadata = {
 title: "RENACLI · Ícono piloto",
 applicationName: "RENACLI piloto",
 manifest: "/icono-piloto/manifest.webmanifest",
 icons: {
  icon: [{url:"/icono-piloto-v2-192.png",sizes:"192x192",type:"image/png"},{url:"/icono-piloto-v2-512.png",sizes:"512x512",type:"image/png"}],
  apple: [{url:"/icono-piloto-v2-192.png",sizes:"192x192",type:"image/png"}]
 },
 robots: {index:false,follow:false},
 appleWebApp: {capable:true,title:"RENACLI piloto"},
}

async function autorizarPiloto(){
 try {
  const secret=process.env.SUPABASE_SECRET_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL
  if(!secret||!url)return null
  const token=(await cookies()).get("renacli_credencial_session")?.value||""
  const [id,device,firma,...rest]=token.split(".")
  if(rest.length||id!=="3"||!device||device.length<8||!firma||!/^[0-9a-f]{64}$/i.test(firma))return null
  const esperada=createHmac("sha256",secret).update("3:"+device).digest()
  if(!timingSafeEqual(Buffer.from(firma,"hex"),esperada))return null
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  const [m,c]=await Promise.all([
   db.from("matriculados").select("numero_matricula,estado").eq("id",3).maybeSingle(),
   db.from("credenciales_app_tecnico").select("dispositivo_id,habilitada").eq("matriculado_id",3).maybeSingle()
  ])
  if(m.error||c.error||m.data?.numero_matricula!=="RNC-447052"||m.data.estado!=="vigente"||c.data?.habilitada!==true||c.data.dispositivo_id!==device)return null
  return createHash("sha256").update(device).digest("hex")
 }catch{return null}
}

export default async function Page({searchParams}:{searchParams:Promise<{abrir?:string}>}){
 const hash=await autorizarPiloto()
 if(!hash)return <main style={{minHeight:"100dvh",display:"grid",placeItems:"center",background:"#eef5fa",padding:20}}><section style={{maxWidth:420,padding:24,borderRadius:16,background:"white",textAlign:"center",color:"#173b65"}}><h1 style={{fontSize:22}}>Vista privada del nuevo ícono</h1><p>Esta vista está habilitada únicamente para el dispositivo de la matrícula autorizado.</p><p>Volvé a tu credencial digital desde el mismo navegador. No desvincules ni reinstales la aplicación habitual.</p><a href="/" style={{color:"#075985",fontWeight:700}}>Volver a RENACLI</a></section></main>
 const {abrir}=await searchParams
 return <IconoPiloto hashDispositivo={hash} abrirCredencial={abrir==="1"}/>
}
