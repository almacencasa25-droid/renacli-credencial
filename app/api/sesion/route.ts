import { version, texto } from "../../declaracion-documental"
import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@supabase/supabase-js"
import {
  createHmac,
  timingSafeEqual,
} from "crypto"

const VERSION_REGLAMENTO_ACTUAL = "1.1"
const VERSION_PRIVACIDAD_ACTUAL = "1.0"

function crearFirmaAntigua(
  matriculadoId: number,
  secreto: string
) {
  return createHmac("sha256", secreto)
    .update(String(matriculadoId))
    .digest("hex")
}

function crearFirmaNueva(
  matriculadoId: number,
  dispositivoId: string,
  secreto: string
) {
  return createHmac("sha256", secreto)
    .update(
      `${matriculadoId}:${dispositivoId}`
    )
    .digest("hex")
}

function compararFirmas(
  firmaRecibida: string,
  firmaCorrecta: string
) {
  try {
    const recibida = Buffer.from(
      firmaRecibida,
      "hex"
    )

    const correcta = Buffer.from(
      firmaCorrecta,
      "hex"
    )

    if (
      recibida.length !==
      correcta.length
    ) {
      return false
    }

    return timingSafeEqual(
      recibida,
      correcta
    )
  } catch {
    return false
  }
}

function eliminarSesion(
  mensaje?: string
) {
  const respuesta =
    NextResponse.json({
      ok: true,
      sesion: false,
      mensaje,
    })

  respuesta.cookies.set(
    "renacli_credencial_session",
    "",
    {
      httpOnly: true,

      secure:
        process.env.NODE_ENV ===
        "production",

      sameSite: "strict",

      path: "/",

      maxAge: 0,
    }
  )

  return respuesta
}

export async function GET(
  request: Request
) {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL

    const supabaseSecret =
      process.env.SUPABASE_SECRET_KEY

    if (
      !supabaseUrl ||
      !supabaseSecret
    ) {
      return NextResponse.json(
        {
          ok: false,
          sesion: false,
          mensaje:
            "La aplicación no está configurada correctamente.",
        },
        { status: 500 }
      )
    }

    /*
     * El identificador lo envía la app
     * desde el navegador actual.
     */
    const dispositivoId =
      String(
        request.headers.get(
          "x-renacli-device-id"
        ) ?? ""
      ).trim()

    if (
      !dispositivoId ||
      dispositivoId.length < 8
    ) {
      return eliminarSesion(
        "No se pudo identificar este dispositivo."
      )
    }

    const cookieStore =
      await cookies()

    const token =
      cookieStore.get(
        "renacli_credencial_session"
      )?.value

    if (!token) {
      return NextResponse.json({
        ok: true,
        sesion: false,
      })
    }

    const partes =
      token.split(".")

    /*
     * Admitimos temporalmente dos
     * formatos:
     *
     * ANTIGUO:
     * id.firma
     *
     * NUEVO:
     * id.dispositivo.firma
     *
     * Así podemos migrar la sesión
     * que ya estaba abierta.
     */
    if (
      partes.length !== 2 &&
      partes.length !== 3
    ) {
      return eliminarSesion()
    }

    const matriculadoId =
      Number(partes[0])

    if (
      !Number.isInteger(
        matriculadoId
      ) ||
      matriculadoId <= 0
    ) {
      return eliminarSesion()
    }

    let necesitaMigracion =
      false

    /*
     * SESIÓN ANTIGUA
     */
    if (partes.length === 2) {
      const firmaRecibida =
        partes[1]

      const firmaCorrecta =
        crearFirmaAntigua(
          matriculadoId,
          supabaseSecret
        )

      if (
        !compararFirmas(
          firmaRecibida,
          firmaCorrecta
        )
      ) {
        return eliminarSesion()
      }

      necesitaMigracion = true
    }

    /*
     * SESIÓN NUEVA
     */
    if (partes.length === 3) {
      const dispositivoGuardado =
        partes[1]

      const firmaRecibida =
        partes[2]

      /*
       * La sesión pertenece a otro
       * dispositivo.
       */
      if (
        dispositivoGuardado !==
        dispositivoId
      ) {
        return eliminarSesion(
          "Esta sesión no pertenece a este dispositivo."
        )
      }

      const firmaCorrecta =
        crearFirmaNueva(
          matriculadoId,
          dispositivoGuardado,
          supabaseSecret
        )

      if (
        !compararFirmas(
          firmaRecibida,
          firmaCorrecta
        )
      ) {
        return eliminarSesion()
      }
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseSecret,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    )

    // Una sesión revocada solo puede consultar un aviso genérico de cierre.
    if(partes.length===3){
      const {data:m,error:em}=await supabase.from("matriculados").select("numero_matricula,estado,registro_cancelado_en").eq("id",matriculadoId).maybeSingle()
      if(em)return NextResponse.json({ok:false,sesion:false},{status:503})
      if(m?.registro_cancelado_en&&!m.numero_matricula&&m.estado==="baja_definitiva")return NextResponse.json({ok:true,sesion:false,tramiteCerrado:true},{headers:{"Cache-Control":"private, no-store"}})
      const {data:cred,error:ec}=await supabase.from("credenciales_app_tecnico").select("habilitada,dispositivo_id").eq("matriculado_id",matriculadoId).maybeSingle()
      if(ec)return NextResponse.json({ok:false,sesion:false},{status:503})
      // No revincular automáticamente un dispositivo cuya vinculación fue revocada.
      if(cred?.habilitada!==true||cred.dispositivo_id!==dispositivoId){
        if(cred?.habilitada===false&&cred.dispositivo_id===null&&m?.numero_matricula){
          const {data:impago,error:ei}=await supabase.from("renacli_ordenes_pago").select("id").eq("matriculado_id",matriculadoId).eq("matricula_snapshot",m.numero_matricula).not("desvinculado_impago_en","is",null).limit(1)
          if(ei)return NextResponse.json({ok:false,sesion:false},{status:503})
          if(impago?.length)return eliminarSesion("Plazo de pago vencido. Tu teléfono fue desvinculado. Si ya abonaste, enviá el comprobante a RENACLI.")
        }
        return eliminarSesion("Ingresá nuevamente con tu clave de vinculación.")
       }
    }

    /*
     * Comprobamos siempre contra
     * Supabase que este sea el
     * teléfono vinculado.
     *
     * Si todavía no hay ninguno,
     * este queda vinculado.
     */
    const {
      data: dispositivoPermitido,
      error: errorDispositivo,
    } = await supabase.rpc(
      "vincular_dispositivo_app_tecnico",
      {
        p_matriculado_id:
          matriculadoId,

        p_dispositivo_id:
          dispositivoId,
      }
    )

    if (errorDispositivo) {
      console.error(
        "Error verificando dispositivo de sesión:",
        errorDispositivo
      )

      return NextResponse.json(
        { ok: false, mensaje: "No se pudo verificar el dispositivo. Volvé a intentar." },
        { status: 503, headers: { "Cache-Control": "private, no-store" } }
      )
    }

    if (
      dispositivoPermitido !== true
    ) {
      return eliminarSesion(
        "Esta credencial está vinculada a otro dispositivo."
      )
    }

    const {
      data: matriculado,
      error: errorMatriculado,
    } = await supabase
      .from("matriculados")
      .select(`
        id,
        numero_matricula,
        apellido_nombre,
        localidad,
        provincia,
        especialidad,
        categoria_tecnica,
        telefono,
        foto_url,
        fecha_emision,
        fecha_ultima_acreditacion,
        fecha_vencimiento,
        estado,
        acepta_reglamento,
        acepta_privacidad,
        autoriza_publicacion,
        fecha_aceptacion_terminos,
        version_reglamento,
        version_privacidad
      `)
      .eq(
        "id",
        matriculadoId
      )
      .single()

    if (
      errorMatriculado ||
      !matriculado
    ) {
      console.error(
        "Error leyendo sesión del técnico:",
        errorMatriculado
      )

      return NextResponse.json(
        { ok: false, mensaje: "No se pudo comprobar la credencial. Volvé a intentar." },
        { status: 503, headers: { "Cache-Control": "private, no-store" } }
      )
    }

    const pagoAcceso=await supabase.rpc("renacli_estado_pago_acceso",{p_id:matriculadoId})
    if(pagoAcceso.error||typeof pagoAcceso.data?.bloqueado!=="boolean")return NextResponse.json({ok:false,mensaje:"No se pudo verificar el estado del pago. Volvé a intentar."},{status:503,headers:{"Cache-Control":"private, no-store"}})
    const registroProvisorio=pagoAcceso.data.provisorio===true
    const bloqueoEconomico=pagoAcceso.data.bloqueado===true&&pagoAcceso.data.vista_disponible!==true
    const {
      data: codigoData,
      error: errorCodigo,
    } = await supabase.rpc(
      "obtener_codigo_qr_actual",
      {
        p_matriculado_id:
          matriculado.id,
      }
    )

    if (errorCodigo) {
      console.error(
        "Error obteniendo QR:",
        errorCodigo
      )
    }

    const codigoVerificacion =
      !bloqueoEconomico && Array.isArray(codigoData) &&
      codigoData.length > 0
        ? codigoData[0]
            .codigo_verificacion
        : null

    const urlVerificacion =
      codigoVerificacion
        ? `https://www.renacli.com.ar/verificar/${codigoVerificacion}`
        : null

    /*
     * El bucket de fotos es privado.
     * Generamos una URL firmada temporal para mostrar la foto.
     */
    let fotoFirmada: string | null = null

    if (!bloqueoEconomico && matriculado.foto_url) {
      const marcador = "/storage/v1/object/public/fotos-matriculados/"
      const posicion = matriculado.foto_url.indexOf(marcador)

      const rutaFoto =
        posicion >= 0
          ? matriculado.foto_url.slice(posicion + marcador.length).replace(/^\/+/, "")
          : matriculado.foto_url.replace(/^\/+/, "")

      if (rutaFoto) {
        const { data: fotoFirmadaData, error: errorFotoFirmada } =
          await supabase.storage
            .from("fotos-matriculados")
            .createSignedUrl(rutaFoto, 60 * 60)

        if (errorFotoFirmada) {
          console.error("Error generando URL firmada de la foto:", errorFotoFirmada)
        } else {
          fotoFirmada = fotoFirmadaData?.signedUrl || null
        }
      }
    }

    const consentimientoAceptado =
      matriculado.acepta_reglamento ===
        true &&
      matriculado.acepta_privacidad ===
        true &&
      Boolean(
        matriculado
          .fecha_aceptacion_terminos
      ) &&
      matriculado.version_reglamento ===
        VERSION_REGLAMENTO_ACTUAL &&
      matriculado.version_privacidad ===
        VERSION_PRIVACIDAD_ACTUAL

    const hoy = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
    const requerida = matriculado.estado === "vigente" && !!matriculado.fecha_vencimiento && matriculado.fecha_vencimiento >= hoy
    let declaracion = null
    if (requerida) {
      const {data,error} = await supabase.from("renacli_aceptaciones_documentales").select("aceptado_en").eq("matriculado_id",matriculado.id).eq("numero_matricula",matriculado.numero_matricula).eq("version",version).maybeSingle()
      if (!error) declaracion = {ok:true,requerida:true,aceptado:!!data,version,texto,fecha:data?.aceptado_en||null}
      else console.error("Error consultando declaración en sesión:",error)
    } else {
      declaracion = {ok:true,requerida:false,aceptado:false,version,texto,fecha:null}
    }

    const respuesta =
      NextResponse.json({
        ok: true,
        sesion: true,
        declaracion,

        tecnico: {
          bloqueoEconomico,
          registroProvisorio,
          id:
            matriculado.id,

          matricula:
            matriculado
              .numero_matricula,

          nombre:
            matriculado
              .apellido_nombre,

          foto:
            fotoFirmada,

          estado:
            matriculado.estado ||
            "vigente",

          especialidad:
            matriculado.especialidad,

          categoriaTecnica:
            matriculado.categoria_tecnica || "base",

          localidad:
            matriculado.localidad,

          provincia:
            matriculado.provincia,

          telefono:
            matriculado.telefono,

          fechaInscripcion: registroProvisorio?null:matriculado.fecha_emision,

          fechaEmision: registroProvisorio?null:(matriculado.fecha_ultima_acreditacion || matriculado.fecha_emision),

          fechaVencimiento:
            registroProvisorio?null:matriculado.fecha_vencimiento,

          codigoVerificacion,

          urlVerificacion,
        },

        consentimiento: {
          aceptado:
            consentimientoAceptado,

          requiereActualizacion:
            !consentimientoAceptado,

          versionReglamentoActual:
            VERSION_REGLAMENTO_ACTUAL,

          versionPrivacidadActual:
            VERSION_PRIVACIDAD_ACTUAL,

          versionReglamentoAceptada:
            matriculado.version_reglamento,

          versionPrivacidadAceptada:
            matriculado.version_privacidad,

          autoriza_publicacion:
            matriculado
              .autoriza_publicacion ===
            true,
        },
      })

    /*
     * Si veníamos de la sesión antigua,
     * la reemplazamos automáticamente
     * por una sesión vinculada al
     * dispositivo actual.
     */
    if (necesitaMigracion) {
      const firmaNueva =
        crearFirmaNueva(
          matriculadoId,
          dispositivoId,
          supabaseSecret
        )

      const tokenNuevo =
        `${matriculadoId}.${dispositivoId}.${firmaNueva}`

      respuesta.cookies.set(
        "renacli_credencial_session",
        tokenNuevo,
        {
          httpOnly: true,

          secure:
            process.env.NODE_ENV ===
            "production",

          sameSite: "strict",

          path: "/",

          maxAge:
            60 * 60 * 24 * 365,
        }
      )
    }

    respuesta.headers.set("Cache-Control", "private, no-store")
    return respuesta
  } catch (error) {
    console.error(
      "Error comprobando sesión:",
      error
    )

    return NextResponse.json(
      {
        ok: false,
        sesion: false,
        mensaje:
          "No se pudo comprobar la sesión.",
      },
      { status: 500 }
    )
  }
}
