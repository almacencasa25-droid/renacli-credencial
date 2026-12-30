"use client"
import {useEffect,useState} from "react"
import HomePage from "../page"

interface InstallEvent extends Event {
 prompt(): Promise<void>
 userChoice: Promise<{outcome:"accepted"|"dismissed"}>
}

const boton={display:"block",boxSizing:"border-box",width:"100%",padding:"13px 14px",border:0,borderRadius:10,fontSize:15,fontWeight:800,textAlign:"center",background:"#0a4475",color:"white",textDecoration:"none",cursor:"pointer"} as const

export default function IconoPiloto({hashDispositivo,abrirCredencial}:{hashDispositivo:string;abrirCredencial:boolean}){
 const [valido,setValido]=useState<boolean|null>(null)
 const [evento,setEvento]=useState<InstallEvent|null>(null)
 const [mensaje,setMensaje]=useState("")
 useEffect(()=>{
  let activo=true
  async function revisar(){
   try{
    const id=localStorage.getItem("renacli_dispositivo_id")||""
    if(!id){if(activo)setValido(false);return}
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(id)))).map(x=>x.toString(16).padStart(2,"0")).join("")
    if(activo)setValido(hash===hashDispositivo)
   }catch{if(activo)setValido(false)}
  }
  const recibir=(e:Event)=>{e.preventDefault();setEvento(e as InstallEvent)}
  const instalada=()=>{setEvento(null);setMensaje("Acceso piloto instalado. Buscá RENACLI piloto en tu pantalla de inicio.")}
  window.addEventListener("beforeinstallprompt",recibir)
  window.addEventListener("appinstalled",instalada)
  void revisar()
  return ()=>{activo=false;window.removeEventListener("beforeinstallprompt",recibir);window.removeEventListener("appinstalled",instalada)}
 },[hashDispositivo])
 async function instalar(){
  if(!evento||valido!==true)return
  try{await evento.prompt();const r=await evento.userChoice;setEvento(null);if(r.outcome==="accepted")setMensaje("Instalación aceptada. Verificá el acceso RENACLI piloto en la pantalla de inicio.")}catch{setMensaje("No se pudo abrir la instalación. Probá desde el menú de Chrome.")}
 }
 if(abrirCredencial&&valido===true)return <HomePage/>
 if(valido===null)return <main style={{padding:24,textAlign:"center",color:"#173b65"}}>Verificando tu dispositivo…</main>
 return <main style={{minHeight:"100dvh",padding:"24px 16px",background:"linear-gradient(#edf5fc,#f7fafc)",color:"#173b65"}}><section style={{maxWidth:440,margin:"0 auto",padding:20,borderRadius:20,background:"white",boxShadow:"0 10px 32px #173b6520",textAlign:"center"}}>
  <h1 style={{fontSize:23,margin:"0 0 6px"}}>Nuevo ícono de la credencial</h1><p style={{fontSize:14,margin:"0 0 18px",color:"#475569"}}>RNC-447052 · Vista privada</p>
  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:16,alignItems:"start"}}>
   <div style={{padding:10,border:"1px solid #dbe7f0",borderRadius:14}}><img src="/api/icono" alt="Ícono actual" width={104} height={104} style={{display:"block",maxWidth:"100%",height:"auto",margin:"auto",borderRadius:"23%"}}/><p style={{fontSize:13,fontWeight:700,margin:"10px 0 0"}}>Actual</p></div>
   <div style={{padding:10,border:"2px solid #5daee0",background:"#eff7ff",borderRadius:14}}><img src="/icono-piloto-v2-maskable.png" alt="Nuevo ícono RENACLI con copo de nieve y detalle turquesa" width={104} height={104} style={{display:"block",maxWidth:"100%",height:"auto",margin:"auto",borderRadius:"23%"}}/><p style={{fontSize:13,fontWeight:800,margin:"10px 0 0"}}>Propuesta</p></div>
  </div>
  <p style={{fontSize:14,lineHeight:1.45,color:"#475569"}}>La propuesta recupera el primer diseño: copo de nieve blanco, detalle turquesa y fondo azul institucional. El teléfono define el redondeo final del ícono.</p>
  {valido?<><p style={{fontSize:14,color:"#475569",lineHeight:1.4}}>Podés instalar un acceso independiente llamado <strong>RENACLI piloto</strong>. Tu ícono y vinculación actuales se conservan.</p>{evento?<button onClick={instalar} type="button" style={boton}>Instalar acceso piloto</button>:<div style={{padding:12,borderRadius:10,background:"#eef7ff",fontSize:14,lineHeight:1.5,textAlign:"left"}}><strong>Para probarlo en tu pantalla de inicio:</strong> abrí esta misma página en Chrome, en el mismo perfil de tu credencial. En el menú de tres puntos, elegí Instalar aplicación o Agregar a pantalla principal si aparece. Si Chrome no lo ofrece, podés seguir viendo la propuesta sin modificar tu app habitual.</div>}</>:<p role="status" style={{padding:12,background:"#fff7ed",borderRadius:9,color:"#92400e",fontSize:14}}>El navegador no coincide con tu dispositivo vinculado. Abrí la vista desde el teléfono de tu credencial habitual. No hace falta ingresar otra clave.</p>}
  {mensaje&&<p role="status" style={{color:"#166534",fontSize:14}}>{mensaje}</p>}
  <a href="/" style={{display:"block",marginTop:18,fontWeight:700,color:"#075985"}}>Volver a mi credencial habitual</a>
 </section></main>
}
