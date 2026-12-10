"use client"

import {useEffect,useState} from "react"
type Datos={ok:boolean;pendientes:{importe:number;enlace:string|null;transferenciaInformada?:boolean;avisoId?:string|null}[];aceptado:boolean;autorizaPublicacion:boolean}
type Props={dispositivoId:string;matriculadoId:number;matricula:string;consentimientoGuardado:boolean;reglamento:string;privacidad:string}
const aviso={marginTop:14,padding:14,borderRadius:12,lineHeight:1.5,fontSize:14} as const
const boton={display:"inline-block",padding:"10px 14px",borderRadius:9,border:0,background:"#075985",color:"white",fontWeight:700,textDecoration:"none",cursor:"pointer"} as const
const dinero=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"})
const MES=30*24*60*60*1000
export default function AvisosCredencial({dispositivoId,matriculadoId,matricula,consentimientoGuardado,reglamento,privacidad}:Props){
 const [datos,setDatos]=useState<Datos|null>(null)
 const [fallo,setFallo]=useState(false)
 const [recordatorio,setRecordatorio]=useState(false)
 const [recordarComprobante,setRecordarComprobante]=useState(false)
 const enlaceComprobante="https://wa.me/5491165770839?text="+encodeURIComponent("Adjunto el comprobante de pago de mi matrícula RENACLI "+matricula+". Solicito la acreditación.")
 const clave="renacli-recordatorio-terminos-v1.1-1.0-"+matriculadoId+"-"+matricula
 useEffect(()=>{
  if(!dispositivoId)return
  let activo=true,consultando=false
  async function consultar(){
   if(!activo||consultando||document.visibilityState!=="visible")return
   consultando=true
   try{
    const r=await fetch("/api/avisos-credencial",{cache:"no-store",headers:{"x-renacli-device-id":dispositivoId}})
    if(!activo)return
    if(r.status===401){setDatos(null);setFallo(true);return}
    if(!r.ok)throw Error("Consulta no disponible")
    const d=await r.json() as Datos
    if(!d.ok||!Array.isArray(d.pendientes))throw Error("Respuesta no válida")
    if(activo){setDatos(d);setFallo(false)}
   }catch{if(activo)setFallo(true)}
   finally{consultando=false}
  }
  function revisarFecha(){
   try{const ultima=Number(localStorage.getItem(clave)||0);setRecordatorio(!ultima||Date.now()-ultima>=MES)}
   catch{setRecordatorio(true)}
  }
  function volver(){revisarFecha();void consultar()}
  setDatos(null);setFallo(false);volver()
  const timer=window.setInterval(volver,60000)
  document.addEventListener("visibilitychange",volver)
  window.addEventListener("focus",volver)
  return ()=>{activo=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",volver);window.removeEventListener("focus",volver)}
 },[dispositivoId,clave,consentimientoGuardado])
 function recordarDespues(){
  try{localStorage.setItem(clave,String(Date.now()))}catch{}
  setRecordatorio(false)
 }
 const pendientes=datos?.pendientes||[]
 const informadas=pendientes.filter(p=>p.transferenciaInformada===true)
 const porAbonar=pendientes.filter(p=>p.transferenciaInformada!==true)
 const faltaAceptacion=!consentimientoGuardado||datos?.aceptado===false
 const faltaPublicacion=datos?.autorizaPublicacion===false
 return <div aria-label="Avisos de RENACLI">
 {porAbonar.length>0&&<div role="status" style={{...aviso,background:"#fff7ed",border:"2px solid #ea580c",color:"#9a3412",textAlign:"center"}}>
 <strong style={{display:"block",fontSize:16}}>⚠ MATRÍCULA PENDIENTE DE PAGO</strong>
 <p>Recordá regularizar el pago de tu matrícula RENACLI. No se pueden descargar documentos hasta acreditar el pago. La credencial se bloqueará al cumplirse 24 horas desde la generación de la solicitud de pago.</p>
 {porAbonar.map((p,i)=><div key={i} style={{marginTop:10}}>{Number.isFinite(p.importe)&&p.importe>0&&<strong style={{display:"block",fontSize:19,marginBottom:8}}>{dinero.format(p.importe)}</strong>}{p.enlace&&!fallo&&<a href={p.enlace} target="_blank" rel="noopener noreferrer" onClick={()=>setRecordarComprobante(true)} style={{...boton,background:"#c2410c"}}>Abonar matrícula</a>}</div>)}
 {recordarComprobante&&<div role="alert" style={{...aviso,background:"white",border:"1px solid #ea580c"}}><strong>Importante: después de abonar</strong><p>Recordá compartir el comprobante de pago con RENACLI para que la acreditación sea efectiva, una vez verificado el ingreso.</p></div>}
 <a href={enlaceComprobante} target="_blank" rel="noopener noreferrer" style={{...boton,background:"#15803d",marginTop:10}}>Enviar comprobante por WhatsApp</a>
 <p style={{fontSize:12,marginBottom:0}}>Si ya abonaste, enviá tu comprobante a RENACLI por WhatsApp para que Administración pueda verificar y acreditar el pago. No vuelvas a pagar.</p>
 </div>}
 {informadas.length>0&&<div role="status" style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af",textAlign:"center"}}><strong>Transferencia informada</strong><p>Gracias. Administración está verificando tu pago. La descarga de documentos permanece deshabilitada y el plazo de bloqueo continúa hasta la acreditación. No vuelvas a pagar. Si todavía no enviaste el comprobante, compartilo por WhatsApp.</p><a href={enlaceComprobante} target="_blank" rel="noopener noreferrer" style={{...boton,background:"#15803d"}}>Enviar comprobante por WhatsApp</a></div>}
 {fallo&&<p role="status" style={{...aviso,background:"#f1f5f9",color:"#475569"}}>No se pudo actualizar el estado del pago. Volvé a conectarte para verificarlo.</p>}
 {faltaAceptacion?<div style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af"}}>
 <strong>Importante: términos y condiciones</strong>
 <p>Para utilizar la credencial debés leer y aceptar el Reglamento General y la Política de Privacidad vigentes. Mientras no los aceptes, no podrás completar la activación ni acceder normalmente a la credencial. La verificación pública de tus datos depende de la autorización correspondiente.</p>
 </div>:faltaPublicacion?<div style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af"}}>
 <strong>Autorización de publicación pendiente</strong><p>Sin tu autorización no se podrán mostrar los datos personales que requieran consentimiento en la consulta pública de tu matrícula. Si deseás modificar tu elección, comunicate con RENACLI.</p><a href="https://www.renacli.com.ar/#contacto" style={boton}>Contactar a RENACLI</a>
 </div>:recordatorio&&datos?.aceptado===true&&<div style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af"}}>
 <strong>Recordatorio de términos y condiciones</strong><p>Recordá mantener tus datos actualizados y respetar el reglamento y las buenas prácticas. Si RENACLI actualiza los términos, deberás aceptar la versión vigente para continuar usando la credencial. La publicación de datos requiere la autorización correspondiente.</p>
 <details><summary style={{cursor:"pointer",fontWeight:700}}>Consultar Reglamento y Política de Privacidad</summary><div style={{whiteSpace:"pre-wrap",maxHeight:240,overflowY:"auto",background:"white",padding:10,marginTop:8}}>{reglamento}{"\n\n"}{privacidad}</div></details>
 <button type="button" onClick={recordarDespues} style={{...boton,marginTop:10}}>Entendido</button>
 </div>}
 </div>
}
