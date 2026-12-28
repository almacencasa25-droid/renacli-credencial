"use client"

import {useEffect,useState,useRef} from "react"
import type {ReactNode} from "react"
type Datos={ok:boolean;pendientes:{importe:number;enlace:string|null;transferenciaInformada?:boolean;avisoId?:string|null}[];aceptado:boolean;autorizaPublicacion:boolean}
type Props={dispositivoId:string;matriculadoId:number;matricula:string;consentimientoGuardado:boolean;reglamento:string;privacidad:string;children?:ReactNode}
const aviso={marginTop:14,padding:14,borderRadius:12,lineHeight:1.5,fontSize:14} as const
const boton={display:"inline-block",padding:"10px 14px",borderRadius:9,border:0,background:"#075985",color:"white",fontWeight:700,textDecoration:"none",cursor:"pointer"} as const
const dinero=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"})
const MES=30*24*60*60*1000
export default function AvisosCredencial({dispositivoId,matriculadoId,matricula,consentimientoGuardado,reglamento,privacidad,children}:Props){
 const [datos,setDatos]=useState<Datos|null>(null)
 const [fallo,setFallo]=useState(false)
 const [recordatorio,setRecordatorio]=useState(false)
 const [recordarComprobante,setRecordarComprobante]=useState(false)
 const [confirmarPublicacion,setConfirmarPublicacion]=useState(false)
 const [guardandoPublicacion,setGuardandoPublicacion]=useState(false)
 const [mensajePublicacion,setMensajePublicacion]=useState("")
 const guardandoRef=useRef(false)
 const revisionPublicacion=useRef(0)
 const enlaceComprobante="https://wa.me/5491165770839?text="+encodeURIComponent("Adjunto el comprobante de pago de mi matrícula RENACLI "+matricula+". Solicito la acreditación.")
 const clave="renacli-recordatorio-terminos-v1.1-1.0-"+matriculadoId+"-"+matricula
 useEffect(()=>{
  if(!dispositivoId)return
  let activo=true,consultando=false
  async function consultar(){
   if(!activo||consultando||guardandoRef.current||document.visibilityState!=="visible")return
   consultando=true
   const revision=revisionPublicacion.current
   try{
    const r=await fetch("/api/avisos-credencial",{cache:"no-store",headers:{"x-renacli-device-id":dispositivoId}})
    if(!activo)return
    if(r.status===401){setDatos(null);setFallo(true);return}
    if(!r.ok)throw Error("Consulta no disponible")
    const d=await r.json() as Datos
    if(!d.ok||!Array.isArray(d.pendientes))throw Error("Respuesta no válida")
    if(activo&&revision===revisionPublicacion.current){setDatos(d);setFallo(false)}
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
 useEffect(()=>{setConfirmarPublicacion(false)},[datos?.autorizaPublicacion,matriculadoId])
 async function guardarPublicacion(){
  if(!datos||datos.aceptado!==true||!confirmarPublicacion||guardandoRef.current||fallo)return
  const autoriza=!datos.autorizaPublicacion
  guardandoRef.current=true;revisionPublicacion.current++;setGuardandoPublicacion(true);setMensajePublicacion("")
  try{
   const r=await fetch("/api/avisos-credencial",{method:"POST",headers:{"Content-Type":"application/json","x-renacli-device-id":dispositivoId},body:JSON.stringify({accion:"publicacion",autoriza,confirmar:true})})
   const d=await r.json()
   if(!r.ok||!d.ok||d.autorizaPublicacion!==autoriza)throw Error(d.mensaje||"No se pudo guardar tu decisión. Volvé a intentar.")
   setDatos(anterior=>anterior?{...anterior,autorizaPublicacion:autoriza}:anterior)
   setConfirmarPublicacion(false);setMensajePublicacion(autoriza?"Autorización registrada correctamente.":"Autorización retirada correctamente.")
  }catch(e){setMensajePublicacion(e instanceof Error?e.message:"No se pudo guardar tu decisión.")}
  finally{guardandoRef.current=false;setGuardandoPublicacion(false)}
 }
 const panelPublicacion=<div style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af"}}>
 <strong>{faltaPublicacion?"Autorización de publicación pendiente":"Autorización de publicación vigente"}</strong>
 <p>{faltaPublicacion?"Podés decidir si querés que tus datos se muestren en la consulta pública de RENACLI.":"Podés retirar tu autorización en cualquier momento."}</p>
 <p>Si autorizás, se podrán mostrar tu nombre y apellido, fotografía, teléfono, localidad, provincia y especialidad junto con los datos de tu matrícula. No se publican el DNI, el domicilio exacto ni el correo electrónico mediante esta autorización.</p>
 <p>La publicación es voluntaria. Esta elección no modifica tu matrícula ni la aceptación del Reglamento General y la Política de Privacidad.</p>
 <label style={{display:"flex",alignItems:"flex-start",gap:10,padding:12,background:"white",borderRadius:9,fontWeight:700}}><input type="checkbox" checked={confirmarPublicacion} onChange={e=>setConfirmarPublicacion(e.target.checked)} disabled={guardandoPublicacion||fallo} style={{width:20,height:20,flexShrink:0}}/>{faltaPublicacion?"Leí la información y autorizo expresamente la publicación de mis datos en la consulta pública de RENACLI.":"Confirmo que deseo retirar mi autorización de publicación."}</label>
 <button type="button" disabled={!confirmarPublicacion||guardandoPublicacion||fallo} onClick={guardarPublicacion} style={{...boton,marginTop:10,width:"100%",background:!confirmarPublicacion||guardandoPublicacion||fallo?"#64748b":"#075985",cursor:!confirmarPublicacion||guardandoPublicacion||fallo?"not-allowed":"pointer"}}>{guardandoPublicacion?"Guardando...":faltaPublicacion?"ACEPTO Y AUTORIZO":"RETIRAR AUTORIZACIÓN"}</button>
 {mensajePublicacion&&<p role="status" style={{fontWeight:700}}>{mensajePublicacion}</p>}
 </div>
 return <>
 <div aria-label="Avisos de RENACLI">
 {porAbonar.length>0&&<div role="status" style={{...aviso,background:"#fff7ed",border:"2px solid #ea580c",color:"#9a3412",textAlign:"center"}}>
 <strong style={{display:"block",fontSize:16}}>⚠ MATRÍCULA PENDIENTE DE PAGO</strong>
 <p>Recordá regularizar el pago de tu matrícula RENACLI. No se pueden descargar documentos hasta acreditar el pago. Consultá la fecha límite indicada en tu solicitud de pago. Para una nueva alta provisoria, el plazo máximo es de 3 horas; sin registro de pago, el teléfono será desvinculado.</p>
 {porAbonar.map((p,i)=><div key={i} style={{marginTop:10}}>{Number.isFinite(p.importe)&&p.importe>0&&<strong style={{display:"block",fontSize:19,marginBottom:8}}>{dinero.format(p.importe)}</strong>}{p.enlace&&!fallo&&<a href={p.enlace} target="_blank" rel="noopener noreferrer" onClick={()=>setRecordarComprobante(true)} style={{...boton,background:"#c2410c"}}>Abonar matrícula</a>}</div>)}
 {recordarComprobante&&<div role="alert" style={{...aviso,background:"white",border:"1px solid #ea580c"}}><strong>Importante: después de abonar</strong><p>Recordá compartir el comprobante de pago con RENACLI para que la acreditación sea efectiva, una vez verificado el ingreso.</p></div>}
 <a href={enlaceComprobante} target="_blank" rel="noopener noreferrer" style={{...boton,background:"#15803d",marginTop:10}}>Enviar comprobante por WhatsApp</a>
 <p style={{fontSize:12,marginBottom:0}}>Si ya abonaste, enviá tu comprobante a RENACLI por WhatsApp para que Administración pueda verificar y acreditar el pago. No vuelvas a pagar.</p>
 </div>}
 {informadas.length>0&&<div role="status" style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af",textAlign:"center"}}><strong>Transferencia informada</strong><p>Gracias. Administración está verificando tu pago. La descarga de documentos permanece deshabilitada hasta la acreditación. El aviso se registró para su verificación. No vuelvas a pagar. Si todavía no enviaste el comprobante, compartilo por WhatsApp.</p><a href={enlaceComprobante} target="_blank" rel="noopener noreferrer" style={{...boton,background:"#15803d"}}>Enviar comprobante por WhatsApp</a></div>}
 {fallo&&<p role="status" style={{...aviso,background:"#f1f5f9",color:"#475569"}}>No se pudo actualizar el estado del pago. Volvé a conectarte para verificarlo.</p>}
 {faltaAceptacion?<div style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af"}}>
 <strong>Importante: términos y condiciones</strong>
 <p>Para utilizar la credencial debés leer y aceptar el Reglamento General y la Política de Privacidad vigentes. Mientras no los aceptes, no podrás completar la activación ni acceder normalmente a la credencial. La verificación pública de tus datos depende de la autorización correspondiente.</p>
 </div>:null}
 {!faltaAceptacion&&datos?.aceptado===true&&faltaPublicacion&&panelPublicacion}
 {!faltaAceptacion&&!faltaPublicacion&&recordatorio&&datos?.aceptado===true&&<div style={{...aviso,background:"#eff6ff",border:"1px solid #93c5fd",color:"#1e40af"}}>
 <strong>Recordatorio de términos y condiciones</strong><p>Recordá mantener tus datos actualizados y respetar el reglamento y las buenas prácticas. Si RENACLI actualiza los términos, deberás aceptar la versión vigente para continuar usando la credencial. La publicación de datos requiere la autorización correspondiente.</p>
 <details><summary style={{cursor:"pointer",fontWeight:700}}>Consultar Reglamento y Política de Privacidad</summary><div style={{whiteSpace:"pre-wrap",maxHeight:240,overflowY:"auto",background:"white",padding:10,marginTop:8}}>{reglamento}{"\n\n"}{privacidad}</div></details>
 <button type="button" onClick={recordarDespues} style={{...boton,marginTop:10}}>Entendido</button>
 </div>}
 </div>
 {children}
 {!faltaAceptacion&&datos?.aceptado===true&&datos.autorizaPublicacion===true&&<details style={{marginTop:18,color:"#64748b",fontSize:12,textAlign:"left"}}>
 <summary style={{cursor:"pointer",fontWeight:600}}>Privacidad</summary>
 {panelPublicacion}
 </details>}
 </>
}
