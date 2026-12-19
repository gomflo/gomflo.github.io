// Dibujos propios de la ruleta. Las partes móviles tienen ejes independientes del disco.
export function Carita() {
  return (
    <svg className="tm-carita" aria-hidden="true" viewBox="0 0 100 100" fill="none">
      <g stroke="#201e26" strokeWidth="3.4" strokeLinejoin="round">
        <circle cx="50" cy="52" r="46" fill="#201e26" />
        <circle cx="50" cy="49" r="46" fill="#fffdf4" />
        <circle cx="50" cy="49" r="39.8" fill="#ffda3d" strokeWidth="2.4" />
      </g>
      <g fill="#201e26" transform="rotate(-8 50 49)">
        <g className="tm-ojos">
          <path d="M32.5 41c0-7 2.6-12.3 6.5-12.3 2.6 0 4.7 2.4 5.6 6.7l-5.1 4.3 5.8.5c.1 7.9-2.8 13.2-6.7 13.2S32.5 48 32.5 41Z"/>
          <path d="M55.5 41c0-7 2.6-12.3 6.5-12.3 2.6 0 4.7 2.4 5.6 6.7l-5.1 4.3 5.8.5c.1 7.9-2.8 13.2-6.7 13.2S55.5 48 55.5 41Z"/>
        </g>
        <path d="M27 57q5 13 17 16c11 3 24-2 29-16M23.5 60q1-5 7-5m39 0q5 0 6.5 5" stroke="#201e26" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

/** La punta del dedo, en (4,47), es la referencia de todos los ángulos de la ruleta. */
export function Mano() {
  return (
    <svg aria-hidden="true" viewBox="0 0 138 96" fill="#fffefa" stroke="#201e26" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <path fill="#201e26" d="m5 47 10-7 39-2 24-17 37 9 14 48-19 2-10-5c-13 6-29 14-47 7q-10-3-9-12c-7-4-6-10-4-14L16 56Z" />
      <path d="M106 30C93 18 83 13 72 12c-10-1-22-1-23 6s9 12 23 14L17 36C8 37 3 40 4 47s10 7 16 7l23-1c-5 8-3 14 3 16 0 8 6 11 13 12 18 4 33-4 46-12Z"/>
      <path d="M69 36c-16-6-33-1-31 9 1 6 10 10 20 9l8-1M63 54c-6 1-12-1-18-1-9 0-9 13 2 15l9 1c6 0 9-2 9-6M46 68c-2 6 2 11 11 12 7 1 11-1 11-5" />
      <path d="M52 28c9 1 22-2 25 7 1 5-1 10-7 12-6 2-17 0-21-2-7-4-6-10-1-12 4-2 7-2 11-1" stroke="none"/>
      <path d="M54 27c8 2 15 0 20 4 7 6 2 16-7 16l-8-1M82 38c-8 7-9 18 0 23" fill="none"/>
      <path d="M115 22c-7-3-17-1-18 5-3 12-1 38 4 45 3 5 13 5 19 1Z" fill="#ff725a"/>
      <path d="M113 22q11-3 14 5c5 11 6 26 6 38 0 6-6 9-13 9-8 0-12-5-14-15-3-15-3-34 7-37Z" fill="#ff725a"/>
      <path d="M113 32q-3 6-1 16" stroke="#ffcf9e" strokeWidth="3.5" fill="none"/>
      <circle cx="121" cy="63" r="4.4" fill="#ffda3d" strokeWidth="2.7"/>
    </svg>
  );
}

export function Adornos() {
  return (
    <svg className="tm-adornos" aria-hidden="true" viewBox="0 0 700 560" fill="none" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round">
      <g transform="translate(71 90) rotate(-12)">
        <path fill="#ffda3d" d="M0-30C3-8 6-4 24-1 6 3 4 6 0 29-3 7-6 3-24 0-5-5-4-7 0-30Z"/>
        <path strokeWidth="2.4" d="M-32 15v15m-7-8h14M31-33v14m-6-7h12" />
      </g>
      <g transform="translate(612 466) rotate(11)">
        <path fill="#ff92b7" d="M0-28C3-7 7-4 23 0 7 3 4 7 0 26-4 7-7 3-23 0-6-4-3-8 0-28Z" />
        <path strokeWidth="2.4" d="M28-27v15m-7-8h14"/>
      </g>
      <g strokeWidth="5">
        <path d="M568 66q7-16 10-25m5 38 21-19m-11 35 23-5" />
        <path d="M110 466q-16 7-23 14m38 0-14 20" />
      </g>
      <path d="M20 352q45 10 29-13c-10-13-20 20 6 32l16 5" stroke="#6a9ef8" strokeWidth="6"/>
      <path d="M639 163c15-15 18-1 5 4-15 5-17-22 7-33" stroke="#ff805e" strokeWidth="5.5"/>
      <path d="m65 203 10-7m91-157 4 10m487 300-9 10M183 516l-3 10" strokeWidth="7" stroke="#ff986b"/>
      <path d="m509 524 9-12M39 290l-4-10m467-237 5-9" strokeWidth="7" stroke="#a787f5"/>
      <circle cx="95" cy="146" r="4.7" fill="#ff82a7" stroke="none"/>
      <circle cx="628" cy="396" r="5.4" fill="#28b899" stroke="none"/>
      <circle cx="79" cy="417" r="4.5" fill="currentColor" stroke="none"/>
    </svg>
  );
}

export function Marca() {
  return (
    <a href="/tinmarin/" aria-label="Tin Marín, inicio" className="tm-marca">
      <svg viewBox="0 0 54 54" aria-hidden="true" fill="#201e26" stroke="#201e26" strokeLinejoin="round" strokeWidth="2.6">
        <g transform="rotate(-13 27 27)">
          <path fill="#ffda3d" d="m27 2 6 7 9-3 .8 9.5 9 3-5 8.5 5 8.3-9.5 2.9-.9 9.7-9-3.1-5.8 7.3-6.1-7.6-8.9 3.1-1-9.3L2 35l5-8-5-8.3 9.2-3 .9-9.2 9.1 2.9Z"/>
          <ellipse cx="21" cy="22" rx="3" ry="5.9" stroke="none"/>
          <ellipse cx="33" cy="22" rx="3" ry="5.9" stroke="none"/>
          <path d="M16 30q11 15 22 0" strokeWidth="2.7" strokeLinecap="round" fill="none"/>
        </g>
      </svg>
      <span>Tin Marín</span>
    </a>
  );
}

/** La copa se imprime encima del color de la casilla que ganó. */
export function Copa() {
  return (
    <svg className="tm-copa" viewBox="0 0 182 84" fill="none" aria-hidden="true" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <g stroke="currentColor">
        <path d="m40 18 9 8m-20 5 14 4m-4 12 4-2M135 26l10-8m-6 18 16-4m-15 14 7 3" />
        <path fill="currentColor" strokeWidth="1" d="M17 39q0 14 12 15-12 0-12 17 0-17-13-17 13-1 13-15ZM167 9q0 10 10 11-10 0-10 12 0-12-10-12 10-1 10-11Z"/>
        <circle cx="33" cy="62" r="2" fill="currentColor" stroke="none"/>
        <circle cx="157" cy="40" r="2.8" fill="currentColor" stroke="none"/>
      </g>
      <g stroke="#201e26" transform="rotate(-7 91 42)" fill="#ffda42">
        <path d="M84 39C53 40 51 14 61 14h17v7H64c-1 4 4 10 19 11Zm16 0c31 1 33-25 23-25h-17v7h14c1 4-4 10-19 11Z"/>
        <path d="M76 66q12-4 10-19h10q-1 15 11 19Z" />
        <path d="M70 11h42q-1 40-21 40T70 11Z"/>
        <path d="M107 16q-1 31-21 32" stroke="#ee9636" strokeWidth="3.5"/>
        <rect x="67" y="6" width="48" height="8" rx="4"/>
        <path d="M74 65h34l3 9q-17 4-40 0Z" fill="#fffdf4"/>
        <path d="M80 73h24" strokeWidth="3.3"/>
        <path d="m85 24 .2 4m11-4-.2 4M84 34q7 9 14-1" strokeWidth="3.4"/>
        <path d="m75 18 1.2 9" stroke="#fffdf4" strokeWidth="2.5" />
      </g>
    </svg>
  );
}
