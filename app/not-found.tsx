import Link from "next/link";

export default function NotFound() {
  return (
    <section className="av-404 fade-in">
      <div className="crt av-404-crt">
        <div className="crt-screen">
          <div className="av-404-static" aria-hidden="true" />
          <div className="crt-content av-404-screen">
            <div className="av-404-code" data-text="404" aria-hidden="true">
              404
            </div>
            <div className="av-404-signal">SIN SEÑAL</div>
          </div>
        </div>
        <div className="crt-bottom">
          <span className="led av-404-led">CANAL 404</span>
          <span>ARCADE VAULT</span>
        </div>
      </div>

      <h1 className="pixel av-404-title">ESTA PANTALLA NO EXISTE</h1>
      <p className="av-404-text">
        La dirección no lleva a ningún juego ni sección del vault. Revisa el enlace o vuelve a la
        biblioteca.
      </p>
      <Link href="/biblioteca" className="btn lg pulse">
        VOLVER AL VAULT
      </Link>
    </section>
  );
}
