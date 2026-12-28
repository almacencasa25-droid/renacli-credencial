"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"

const DURACION = 10 * 60 * 1000
const CLAVE = "renacli-demo-credencial-v1-fin"
const CONTACTO = "https://www.renacli.com.ar/#contacto"
const WHATSAPP = "https://wa.me/5491165770839?text=" + encodeURIComponent("Hola, probé la demo de la Credencial Digital RENACLI. Quisiera información para obtener mi matrícula.")
const FOTO_VIRTUAL = "https://test.renacli.com.ar/masculino.webp"
const NOMBRE_VIRTUAL = "Martín Vega"
const MATRICULA_VIRTUAL = "RNC-TEST-0001"
type Seccion = "pdf" | "valoracion" | "certificado"

function leerFin(): number | null {
  const raw = localStorage.getItem(CLAVE)
  if (raw === null) return null
  const fin = Number(raw)
  return Number.isSafeInteger(fin) && fin > 0 && fin <= Date.now() + DURACION ? fin : 0
}


function Logo() {
  const [error, setError] = useState(false)
  return error
    ? <strong className="demo-marca">RENACLI</strong>
    : <img className="demo-logo" src="/api/logo-renacli" alt="RENACLI" onError={() => setError(true)} />
}

function Dato({titulo, valor}: {titulo:string; valor:string}) {
  return <div className="demo-dato"><small>{titulo}</small><strong>{valor}</strong></div>
}

export default function DemoCredencial() {
  const [fin, setFin] = useState<number | null | undefined>(undefined)
  const [ahora, setAhora] = useState(0)
  const [error, setError] = useState(false)
  const [qr, setQr] = useState("")
  const [seccion, setSeccion] = useState<Seccion | null>(null)
  const [fotoError, setFotoError] = useState(false)
  const [qrValoracion, setQrValoracion] = useState("")
  const [certificadoSolicitado, setCertificadoSolicitado] = useState(false)

  useEffect(() => {
    function sincronizar() {
      setAhora(Date.now())
      try { setFin(leerFin()); setError(false) } catch { setError(true) }
    }
    sincronizar()
    const intervalo = window.setInterval(sincronizar, 500)
    window.addEventListener("storage", sincronizar)
    window.addEventListener("focus", sincronizar)
    document.addEventListener("visibilitychange", sincronizar)
    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener("storage", sincronizar)
      window.removeEventListener("focus", sincronizar)
      document.removeEventListener("visibilitychange", sincronizar)
    }
  }, [])

  const activo = !error && typeof fin === "number" && fin > ahora
  useEffect(() => {
    if (!activo) return
    let vivo = true
    QRCode.toDataURL("RENACLI - DEMOSTRACION SIN VALIDEZ. No corresponde a una matricula real.", {width: 250, margin: 2})
      .then(imagen => { if (vivo) setQr(imagen) })
      .catch(() => {})
    QRCode.toDataURL("RENACLI - QR DE VALORACION DE DEMOSTRACION SIN VALIDEZ.", {width: 250, margin: 2})
      .then(imagen => { if (vivo) setQrValoracion(imagen) })
      .catch(() => {})
    return () => { vivo = false }
  }, [activo])

  function comenzar() {
    try {
      const existente = leerFin()
      if (existente !== null) {
        setFin(existente)
      } else {
        const nuevo = Date.now() + DURACION
        localStorage.setItem(CLAVE, String(nuevo))
        setFin(leerFin())
      }
      setAhora(Date.now())
      setError(false)
    } catch { setError(true) }
  }

  const segundos = activo && typeof fin === "number" ? Math.ceil((fin - ahora) / 1000) : 0
  const minutos = String(Math.floor(segundos / 60)).padStart(2, "0")
  const resto = String(segundos % 60).padStart(2, "0")
  const vencida = typeof fin === "number" && !activo && !error
  const abrir = (id: Seccion) => {
    if (typeof fin !== "number" || Date.now() >= fin || error) return
    setSeccion(id)
  }

  useEffect(() => {
    if (!seccion) return
    function cerrar(e: KeyboardEvent) { if (e.key === "Escape") setSeccion(null) }
    window.addEventListener("keydown", cerrar)
    return () => window.removeEventListener("keydown", cerrar)
  }, [seccion])

  return <main className="renacli-demo">
    <style>{`
      .renacli-demo{min-height:100dvh;padding:14px 12px 32px;background:linear-gradient(180deg,#0b2946 0,#17466b 285px,#edf3f8 285px);color:#142b40}
      .demo-shell{width:min(100%,480px);margin:auto;border-radius:22px;overflow:clip;background:white;box-shadow:0 18px 45px #0b29462e}
      .demo-head{text-align:center;padding:22px 20px;background:#0b2946;color:white;border-bottom:4px solid #93c5fd}
      .demo-logo{display:block;width:min(100%,270px);max-height:96px;object-fit:contain;margin:0 auto;filter:drop-shadow(0 0 1px #ffffff90)}
      .demo-marca{display:block;font-size:30px;letter-spacing:2px}
      .demo-head h1{font-size:17px;letter-spacing:1px;margin:14px 0 6px}
      .demo-head p{font-size:12px;color:#bfdbfe;margin:0}
      .demo-alert{padding:10px 12px;background:#ffedd5;color:#9a3412;font-weight:800;font-size:12px;text-align:center;letter-spacing:.45px;border-bottom:1px solid #fdba74}
      .demo-timer{position:sticky;top:0;z-index:4;background:#fff;padding:10px 20px 9px;box-shadow:0 3px 10px #0b29461c;border-bottom:1px solid #e2e8f0}
      .demo-time-row{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#475569;font-size:12px;font-weight:700}
      .demo-time-row strong{font-size:24px;font-variant-numeric:tabular-nums;color:#075985;line-height:1}
      .demo-progress{height:6px;background:#e2e8f0;border-radius:99px;margin-top:8px;overflow:hidden}
      .demo-progress b{display:block;height:100%;background:#15803d}
      .demo-body{padding:22px}
      .demo-intro{text-align:center;padding:32px 24px}
      .demo-intro h2{font-size:25px;margin:16px 0 10px}
      .demo-intro p{line-height:1.55;color:#475569}
      .demo-clock{display:grid;place-items:center;background:#e0f2fe;border:2px solid #bae6fd;width:86px;height:86px;border-radius:50%;margin:0 auto;color:#075985;font-size:34px;font-weight:900}
      .demo-button,.demo-link{display:block;width:100%;padding:14px 12px;text-align:center;border:0;border-radius:10px;background:#075985;color:white;font-weight:800;cursor:pointer;text-decoration:none;font-size:15px;line-height:1.3}
      .demo-button:hover,.demo-link:hover{filter:brightness(.94)}
      .demo-button:focus-visible,.demo-link:focus-visible,.demo-option:focus-visible{outline:3px solid #fb923c;outline-offset:2px}
      .demo-green{background:#15803d}
      .demo-outlined{background:white;color:#17466b;border:1px solid #b5cbe0}
      .demo-intro .demo-button,.demo-intro .demo-link{margin-top:14px}
      .demo-avatar{display:grid;place-items:center;width:135px;height:165px;background:#edf3f8;border:4px solid #e2e8f0;border-radius:18px;margin:0 auto 18px;overflow:hidden;box-shadow:0 8px 20px #0f172a1f}
      .demo-avatar img{width:100%;height:100%;object-fit:cover;display:block}
      .demo-avatar span{color:#64748b;font-size:12px;font-weight:700;align-self:end;padding:8px}
      .demo-person{width:76px;height:84px;display:flex;flex-direction:column;align-items:center;justify-content:end;gap:5px}
      .demo-person i:first-child{width:40px;height:40px;border-radius:50%;background:#94a3b8}
      .demo-person i:last-child{width:74px;height:40px;border-radius:40px 40px 6px 6px;background:#94a3b8}
      .demo-identity{text-align:center}
      .demo-identity h2{font-size:24px;margin:0}
      .demo-identity small{display:block;font-weight:700;color:#64748b;font-size:11px;margin:12px 0 4px}
      .demo-number{font-weight:900;font-size:26px;color:#17466b;letter-spacing:1px}
      .demo-status{display:inline-block;margin-top:10px;border-radius:100px;padding:7px 13px;background:#ffedd5;color:#9a3412;font-size:12px;font-weight:800}
      .demo-category{background:#f3f7fb;border:1px solid #93c5fd;padding:14px;border-radius:12px;margin:20px 0 14px}
      .demo-category small,.demo-dato small{display:block;color:#64748b;font-size:10px;font-weight:800;text-transform:uppercase;margin-bottom:5px}
      .demo-category strong{display:block;color:#17466b;font-size:17px}
      .demo-category p{font-size:13px;line-height:1.4;margin:7px 0 0;color:#475569}
      .demo-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .demo-dato{background:#f8fafc;border:1px solid #e2e8f0;border-radius:11px;padding:11px;min-width:0;overflow-wrap:anywhere}
      .demo-dato strong{font-size:13px}
      .demo-qr{text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:15px;padding:15px;margin-top:18px}
      .demo-qr img{display:block;width:160px;height:160px;margin:0 auto 9px}
      .demo-qr strong{font-size:12px;color:#9a3412}
      .demo-qr p,.demo-note{font-size:12px;color:#64748b;line-height:1.5;margin:7px 0 0}

      .demo-real-card{margin-top:18px;padding:15px;border:1px solid #dbe4ec;border-radius:14px;text-align:center}
      .demo-real-card p,.demo-action-note{font-size:11px;color:#64748b;line-height:1.5;margin:7px 0 0}
      .demo-real-button{border:0;border-radius:10px;background:#17466b;color:white;font-size:12px;font-weight:bold;padding:10px 15px;cursor:pointer;line-height:1.5}
      .demo-real-button:hover{filter:brightness(.94)}
      .demo-real-button:focus-visible{outline:3px solid #fb923c;outline-offset:2px}
      .demo-real-button:disabled{cursor:default;opacity:.85}
      .demo-rating{margin-top:20px;text-align:center}
      .demo-rating .demo-real-button{background:#15803d;padding:10px 18px;font-size:13px}
      .demo-cert{margin-top:16px;padding:14px;border:1px solid #b4c6d4;border-radius:12px;background:#f0f6fc;text-align:center}
      .demo-cert>strong{display:block;color:#173b65;font-size:15px}
      .demo-cert>p{color:#475569;font-size:12px;line-height:1.5}
      .demo-cert .demo-real-button{padding:12px 18px;background:#173b65;font-size:13px}
      .demo-cert .demo-real-button:disabled{background:#b45309}
      .demo-cert .demo-warning{font-size:13px;color:#78350f;background:#fffbeb;border:1px solid #fcd34d;padding:12px;border-radius:9px;line-height:1.5}
      .demo-disclaimer{margin-top:18px;padding:12px;text-align:center;background:#f1f5f9;border-radius:12px;color:#475569;font-size:11px;line-height:1.5}
      .demo-timestamp{margin-top:18px;padding:14px;border-radius:14px;background:#eff6ff;border:1px solid #bfdbfe}
      .demo-timestamp small{display:block;font-size:11px;font-weight:bold;color:#475569}
      .demo-timestamp strong{display:block;margin-top:4px;color:#0f172a;font-size:14px}
      .demo-dialog-overlay{position:fixed;inset:0;z-index:10;padding:16px;background:#0f172abf;display:grid;place-items:center}
      .demo-dialog{width:min(100%,380px);max-height:90dvh;overflow:auto;background:white;border-radius:20px;padding:20px;text-align:center;box-shadow:0 20px 60px #0005}
      .demo-dialog h2{font-size:21px;margin:0;color:#0f172a}
      .demo-dialog p{margin:10px 0;font-size:13px;line-height:1.5;color:#475569}
      .demo-dialog img{max-width:100%;object-fit:contain}
      .demo-dialog .demo-qr-img{width:190px;height:190px}
      .demo-pdf-sample{background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin:12px 0}
      .demo-pdf-sample .demo-pdf-photo{width:85px;height:110px;object-fit:cover;border-radius:9px;display:block;margin:10px auto}
      .demo-dialog .demo-alert{border:1px solid #fdba74;border-radius:7px}
      .demo-dialog .demo-outlined{width:auto;display:inline-block;margin-top:12px;padding:9px 18px;font-size:13px}
      .demo-foot{text-align:center;margin-top:21px;padding-top:15px;border-top:1px solid #e2e8f0}
      .demo-foot a{color:#075985;font-weight:800;font-size:13px;text-decoration:underline}
      @media(max-width:350px){.demo-body{padding:15px}.demo-intro{padding:24px 16px}.demo-number{font-size:23px}}
    `}</style>
    <section className="demo-shell">
      <header className="demo-head"><Logo/><h1>CREDENCIAL DIGITAL RENACLI</h1><p>Registro Nacional de Climatización y Refrigeración</p></header>
      <div className="demo-alert">DEMOSTRACIÓN · SIN VALIDEZ OFICIAL</div>
      {error ? <div className="demo-intro"><h2>No se pudo iniciar la demo</h2><p>Habilitá el almacenamiento del navegador y volvé a abrir el enlace. Es necesario para guardar el tiempo de uso.</p><a className="demo-link" href={CONTACTO}>Contactar a RENACLI</a></div>
      : fin === undefined ? <div className="demo-intro"><p role="status">Preparando demostración…</p></div>
      : vencida ? <div className="demo-intro">
        <div className="demo-clock" aria-hidden="true">✓</div>
        <h2>Tu demo ha finalizado</h2>
        <p>Pasaron los 10 minutos de demostración. Gracias por conocer la Credencial Digital RENACLI.</p>
        <p>Obtené información para acceder a tu propia matrícula y sus beneficios.</p>
        <a className="demo-link demo-green" href={WHATSAPP}>Consultar por WhatsApp</a>
        <a className="demo-link demo-outlined" href={CONTACTO}>Iniciar mi trámite</a>
      </div>
      : !activo ? <div className="demo-intro">
        <div className="demo-clock" aria-hidden="true">10'</div>
        <h2>Probá la credencial digital</h2>
        <p>Conocé cómo se visualiza una matrícula RENACLI y explorá sus funciones durante 10 minutos, sin instalar nada ni ingresar datos personales.</p>
        <p className="demo-note">El tiempo empieza al tocar el botón y continúa aunque cierres o actualices la página.</p>
        <button type="button" className="demo-button" onClick={comenzar}>Iniciar demo de 10 minutos</button>
      </div>
      : <>
        <div className="demo-timer">
          <div className="demo-time-row"><span>DEMO · TIEMPO RESTANTE</span><strong style={{color:segundos <= 60 ? "#b91c1c" : undefined}} aria-label={minutos + " minutos y " + resto + " segundos"}>{minutos}:{resto}</strong></div>
          <div className="demo-progress" aria-hidden="true"><b style={{width: (segundos / 600 * 100) + "%", background: segundos <= 60 ? "#dc2626" : undefined}}/></div>
        </div>
        <div className="demo-body">
          <div className="demo-identity">
            <div className="demo-avatar">{fotoError ? <><div className="demo-person" aria-hidden="true"><i/><i/></div><span>FOTO DE MUESTRA</span></> : <img src={FOTO_VIRTUAL} alt={"Foto del técnico virtual " + NOMBRE_VIRTUAL} onError={() => setFotoError(true)} />}</div>
            <h2>{NOMBRE_VIRTUAL}</h2>
            <p style={{margin:"5px 0",color:"#9a3412",fontSize:12,fontWeight:700}}>Técnico virtual · Datos ficticios</p>
            <small>MATRÍCULA DE EJEMPLO</small>
            <div className="demo-number">{MATRICULA_VIRTUAL}</div>
            <span className="demo-status">● VIGENTE (SIMULADO)</span>
          </div>
          <div className="demo-category"><small>CATEGORÍA PROFESIONAL</small><strong>Técnico acreditado</strong><p>Acreditación técnica en climatización y refrigeración.</p></div>
          <div className="demo-grid">
            <Dato titulo="Especialidad" valor="Climatización y refrigeración"/>
            <Dato titulo="Ubicación" valor="Villa Demostración, Buenos Aires"/>
            <Dato titulo="Inscripción" valor="Ejemplo"/>
            <Dato titulo="Vencimiento" valor="Ejemplo"/>
          </div>
          <div className="demo-qr">{qr ? <img src={qr} alt="QR de ejemplo: demostración sin validez"/> : <p>Preparando QR de ejemplo…</p>}<strong>QR DE DEMOSTRACIÓN · NO VERIFICA UNA MATRÍCULA</strong><p>En la credencial real, un QR permite consultar el estado del técnico registrado.</p></div>
          <div className="demo-timestamp"><small>FECHA Y HORA DE VISUALIZACIÓN</small><strong>{new Date(ahora).toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"})}</strong></div>
          <div className="demo-real-card">
            <button type="button" className="demo-real-button" onClick={() => abrir("pdf")}>Descargar / compartir PDF</button>
            <p>Podés descargar el mismo PDF las veces que necesites. Cuando se registra su verificación, se habilita la opción de solicitar otro.</p>
          </div>
          <div className="demo-disclaimer">RENACLI es un sistema privado de evaluación, acreditación y registro. Esta demostración no constituye una matrícula ni sustituye habilitaciones, licencias o registros exigidos por autoridades competentes.</div>
          <div className="demo-rating">
            <button type="button" className="demo-real-button" onClick={() => abrir("valoracion")}>Solicitar valoración</button>
            <p className="demo-action-note">Generá un QR independiente para el trabajo realizado.</p>
          </div>
          <div className="demo-cert">
            <strong>Certificado de acreditación</strong>
            <p>Formato A4 vertical sin fotografía, con QR y código propio. Requiere autorización de RENACLI.</p>
            <p className="demo-warning"><strong>Importante: descarga única.</strong> Cada certificado autorizado podrá descargarse una sola vez. Si necesitás otro, deberás realizar una nueva solicitud.</p>
            <button type="button" className="demo-real-button" disabled={certificadoSolicitado} onClick={() => {if (typeof fin === "number" && Date.now() < fin) {setCertificadoSolicitado(true);abrir("certificado")}}}>{certificadoSolicitado ? "Solicitud pendiente de autorización" : "Solicitar certificado"}</button>
            {certificadoSolicitado && <p role="status">Solicitud simulada. No se envió ningún trámite a Administración.</p>}
          </div>
          {seccion && <div className="demo-dialog-overlay" onClick={() => setSeccion(null)}>
            <div className="demo-dialog" role="dialog" aria-modal="true" aria-label={seccion === "pdf" ? "Vista previa de credencial PDF" : seccion === "valoracion" ? "QR para valorar el trabajo" : "Solicitud de certificado"} onClick={e => e.stopPropagation()}>
              {seccion === "pdf" && <>
                <h2>Credencial PDF</h2><p>Vista previa de la credencial de ejemplo.</p>
                <div className="demo-pdf-sample"><div className="demo-alert">DEMO · SIN VALIDEZ OFICIAL</div>
                  {!fotoError && <img className="demo-pdf-photo" src={FOTO_VIRTUAL} alt={"Foto del técnico virtual " + NOMBRE_VIRTUAL}/>}
                  <strong>{NOMBRE_VIRTUAL}</strong><div className="demo-number" style={{fontSize:20}}>{MATRICULA_VIRTUAL}</div>
                  <p>Climatización y refrigeración</p>{qr && <img className="demo-qr-img" src={qr} alt="QR ficticio de demostración"/>}
                </div><p>La descarga y el uso compartido oficiales están disponibles únicamente para matrículas reales. Esta vista no genera un documento válido.</p>
              </>}
              {seccion === "valoracion" && <>
                <h2>Valorar este trabajo</h2>
                <p>Mostrale este QR al cliente. En la aplicación real, podrá valorar el trabajo sin instalar nada.</p>
                {qrValoracion ? <img className="demo-qr-img" src={qrValoracion} alt="QR simulado para valorar un trabajo"/> : <p>Preparando QR de ejemplo…</p>}
                <div className="demo-alert">QR DE DEMOSTRACIÓN · SIN VALIDEZ</div>
                <p>En la credencial real, la solicitud de valoración es válida durante 24 horas y se usa una sola vez.</p>
              </>}
              {seccion === "certificado" && <>
                <h2>Solicitud de certificado</h2><p><strong>Solicitud pendiente de autorización</strong></p><div className="demo-alert">SIMULACIÓN COMPLETADA</div><p>No se envió una solicitud real. La descarga oficial se habilita cuando Administración autoriza el certificado.</p>
              </>}
              <button className="demo-link demo-outlined" type="button" onClick={() => setSeccion(null)}>Cerrar</button>
            </div>
          </div>}
          <footer className="demo-foot"><p className="demo-note">Datos ficticios. Esta demostración no constituye una matrícula, acreditación ni habilitación.</p><p><a href={CONTACTO}>Quiero obtener mi matrícula RENACLI</a></p></footer>
        </div>
      </>}
    </section>
  </main>
}
