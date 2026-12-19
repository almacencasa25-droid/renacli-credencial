import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { createHmac } from "crypto"

const VERSION_REGLAMENTO_ACTUAL = "1.1"
const VERSION_PRIVACIDAD_ACTUAL = "1.0"

function crearFirma(
  matriculadoId: number,
  dispositivoId: string,
  secreto: string
) {
  return createHmac("sha256", secreto)
    .update(`${matriculadoId}:${dispositivoId}`)
    .digest("hex")
}

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const matricula = String(
      body.matricula ?? ""
    ).trim()

    const clave = String(
      body.clave ?? ""
    ).trim()

    const dispositivoId = String(
      body.dispositivoId ?? ""
    ).trim()

    if (!matricula || !clave) {
      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "Ingresá matrícula y clave.",
        },
        { status: 400 }
      )
    }

    if (
      !dispositivoId ||
      dispositivoId.length < 8
    ) {
      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "No se pudo identificar este dispositivo.",
        },
        { status: 400 }
      )
    }

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL

    const supabaseSecret =
      process.env.SUPABASE_SECRET_KEY

    if (!supabaseUrl || !supabaseSecret) {
      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "La aplicación no está configurada correctamente.",
        },
        { status: 500 }
      )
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

    /*
     * Primero verificamos matrícula y clave.
     */
    const {
      data,
      error,
    } = await supabase.rpc(
      "verificar_acceso_app_tecnico",
      {
        p_numero_matricula: matricula,
        p_clave: clave,
      }
    )

    if (error) {
      console.error(
        "Error verificando acceso:",
        error
      )

      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "No se pudo verificar el acceso.",
        },
        { status: 500 }
      )
    }

    const resultado =
      Array.isArray(data) &&
      data.length > 0
        ? data[0]
        : null

    if (
      !resultado ||
      resultado.acceso_valido !== true
    ) {
      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "Matrícula o clave incorrecta.",
        },
        { status: 401 }
      )
    }

    const matriculadoId =
      Number(resultado.matriculado_id)

    if (
      !Number.isInteger(matriculadoId) ||
      matriculadoId <= 0
    ) {
      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "No se pudo identificar al técnico.",
        },
        { status: 500 }
      )
    }

    /*
     * Ahora comprobamos el teléfono.
     *
     * Primer ingreso:
     * se vincula este dispositivo.
     *
     * Mismo teléfono:
     * permite continuar.
     *
     * Otro teléfono:
     * devuelve false.
     */
    let dispositivoPermitido = false
    if (body.instalada === true) {
      // Solo el inicio desde la aplicación permite crear una vinculación.
      const { data, error } = await supabase.rpc(
        "vincular_dispositivo_app_tecnico",
        {
          p_matriculado_id: matriculadoId,
          p_dispositivo_id: dispositivoId,
        }
      )
      if (error) {
        console.error("Error vinculando dispositivo:", error)
        return NextResponse.json({ ok: false, mensaje: "No se pudo verificar el dispositivo." }, { status: 500 })
      }
      dispositivoPermitido = data === true
    } else {
      // Compatibilidad: un navegador previamente vinculado puede continuar,
      // pero jamás recibe una vinculación nueva ni sustituye la existente.
      const { data: credencial, error } = await supabase
        .from("credenciales_app_tecnico")
        .select("habilitada,dispositivo_id")
        .eq("matriculado_id", matriculadoId)
        .maybeSingle()
      if (error || !credencial) {
        console.error("Error verificando vinculación:", error)
        return NextResponse.json({ ok: false, mensaje: "No se pudo verificar el dispositivo." }, { status: 500 })
      }
      if (credencial.habilitada !== true) {
        return NextResponse.json({ ok: false, mensaje: "Acceso a la aplicación deshabilitado." }, { status: 403 })
      }
      if (!credencial.dispositivo_id) {
        return NextResponse.json({
          ok: false,
          codigo: "INSTALACION_REQUERIDA",
          mensaje: "Para vincular tu credencial por primera vez, instalá RENACLI y abrí la aplicación desde su ícono. Este navegador no quedará vinculado.",
        }, { status: 403, headers: { "Cache-Control": "private, no-store" } })
      }
      if (credencial.dispositivo_id === dispositivoId) {
        const ahora = new Date().toISOString()
        // El filtro evita recrear una vinculación si se revoca durante el ingreso.
        const { data: actualizada, error: errorAcceso } = await supabase
          .from("credenciales_app_tecnico")
          .update({ ultimo_acceso: ahora, updated_at: ahora })
          .eq("matriculado_id", matriculadoId)
          .eq("dispositivo_id", dispositivoId)
          .eq("habilitada", true)
          .select("id")
          .maybeSingle()
        if (errorAcceso) {
          console.error("Error registrando acceso:", errorAcceso)
          return NextResponse.json({ ok: false, mensaje: "No se pudo verificar el dispositivo." }, { status: 500 })
        }
        dispositivoPermitido = !!actualizada
      }
    }

    if (dispositivoPermitido !== true) {
      return NextResponse.json(
        {
          ok: false,
          codigo:
            "DISPOSITIVO_NO_AUTORIZADO",
          mensaje:
            "Esta credencial ya se encuentra vinculada a otro dispositivo. Para utilizarla en un nuevo teléfono deberá solicitar la desvinculación a RENACLI.",
        },
        { status: 403 }
      )
    }

    /*
     * Consultamos los datos de la credencial.
     */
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
        "Error leyendo datos del técnico:",
        errorMatriculado
      )

      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "No se pudo consultar el estado del técnico.",
        },
        { status: 500 }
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
     * Generamos una URL firmada temporal
     * para el primer ingreso de la app.
     */
    let fotoFirmada: string | null = null

    if (!bloqueoEconomico && matriculado.foto_url) {
      const marcador =
        "/storage/v1/object/public/fotos-matriculados/"

      const posicion =
        matriculado.foto_url.indexOf(marcador)

      const rutaFoto =
        posicion >= 0
          ? matriculado.foto_url
              .slice(
                posicion + marcador.length
              )
              .replace(/^\/+/, "")
          : matriculado.foto_url
              .replace(/^\/+/, "")

      if (rutaFoto) {
        const {
          data: fotoFirmadaData,
          error: errorFotoFirmada,
        } = await supabase.storage
          .from("fotos-matriculados")
          .createSignedUrl(
            rutaFoto,
            60 * 60
          )

        if (errorFotoFirmada) {
          console.error(
            "Error generando URL firmada de la foto:",
            errorFotoFirmada
          )
        } else {
          fotoFirmada =
            fotoFirmadaData?.signedUrl ||
            null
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

    /*
     * Creamos una sesión firmada
     * vinculada también a este dispositivo.
     *
     * La contraseña NO se guarda.
     */
    const firma = crearFirma(
      matriculado.id,
      dispositivoId,
      supabaseSecret
    )

    const token =
      `${matriculado.id}.${dispositivoId}.${firma}`

    const respuesta =
      NextResponse.json({
        ok: true,

        tecnico: {
          bloqueoEconomico,
          registroProvisorio,
          id: matriculado.id,

          matricula:
            matriculado.numero_matricula,

          nombre:
            matriculado.apellido_nombre,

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

    respuesta.cookies.set(
      "renacli_credencial_session",
      token,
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

    return respuesta
  } catch (error) {
    console.error(
      "Error inesperado en login:",
      error
    )

    return NextResponse.json(
      {
        ok: false,
        mensaje:
          "Ocurrió un error al iniciar sesión.",
      },
      { status: 500 }
    )
  }
}
