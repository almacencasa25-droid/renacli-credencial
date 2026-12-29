import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Demostración desactivada | RENACLI",
  robots: { index: false, follow: false },
}

export default function DemoDesactivada() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 20, background: "#eef5fa", color: "#172033" }}>
      <section style={{ width: "100%", maxWidth: 440, padding: 28, borderRadius: 20, background: "white", textAlign: "center", boxShadow: "0 8px 30px #102d4522" }}>
        <h1 style={{ color: "#173b65", fontSize: 24, margin: "0 0 12px" }}>RENACLI</h1>
        <h2 style={{ fontSize: 19, margin: "0 0 14px" }}>Demostración desactivada</h2>
        <p style={{ lineHeight: 1.5 }}>Este acceso de demostración ya no está disponible.</p>
        <a href="https://www.renacli.com.ar/#contacto" style={{ display: "block", padding: 13, borderRadius: 10, background: "#173b65", color: "white", fontWeight: 700 }}>Contactar a RENACLI</a>
      </section>
    </main>
  )
}
