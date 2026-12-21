import { useEffect, useId, useRef, useState } from 'react'

export interface PontoBarrasLinha {
  rotulo: { curto: string; longo: string }
  /** Altura da barra, de 0 a 1 */
  barra: number
  /** Texto acima da barra (ex.: "6 de 23") */
  rotuloBarra: string
  /** Valor da linha, de 0 a 1 */
  linha: number
  /** Barra esmaecida e hachurada (ex.: poucos jogos) */
  esmaecida?: boolean
}

interface Props {
  pontos: PontoBarrasLinha[]
  nomeBarra: string
  nomeLinha: string
  notaEsmaecida?: string
  /** Resumo para leitor de tela */
  titulo: string
  formatarBarra: (v: number) => string
  formatarLinha: (v: number) => string
}

const ALTURA = 260
const MARGEM = { topo: 24, direita: 12, baixo: 44, esquerda: 40 }
const MARCAS_Y = [0, 0.25, 0.5, 0.75, 1]

/**
 * Barras (fração de 0 a 1) com uma linha na mesma escala, em SVG e sem biblioteca.
 * Os números ficam também numa tabela recolhida, para teclado e leitor de tela.
 */
export function GraficoBarrasLinha({ pontos, nomeBarra, nomeLinha, notaEsmaecida, titulo, formatarBarra, formatarLinha }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(640)
  const [ativo, setAtivo] = useState<number | null>(null)
  const idHachura = useId()

  useEffect(() => {
    const el = caixaRef.current
    if (!el) return
    const obs = new ResizeObserver(([e]) => setLargura(Math.max(260, Math.round(e.contentRect.width))))
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const n = pontos.length
  const w = largura - MARGEM.esquerda - MARGEM.direita
  const h = ALTURA - MARGEM.topo - MARGEM.baixo
  const faixa = n > 0 ? w / n : w
  const larguraBarra = Math.min(48, faixa * 0.62)
  const xCentro = (i: number) => MARGEM.esquerda + faixa * (i + 0.5)
  const y = (v: number) => MARGEM.topo + h - Math.max(0, Math.min(1, v)) * h
  const estreito = faixa < 46
  const temEsmaecida = pontos.some((p) => p.esmaecida)

  const caminho = pontos.map((p, i) => `${i === 0 ? 'M' : 'L'}${xCentro(i).toFixed(1)},${y(p.linha).toFixed(1)}`).join(' ')

  function aoMover(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((e.clientX - r.left - MARGEM.esquerda) / faixa)
    setAtivo(i >= 0 && i < n ? i : null)
  }

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm" aria-hidden>
        <span className="flex items-center gap-2">
          <span className="size-3 shrink-0 rounded-sm bg-chart-1" />
          {nomeBarra}
        </span>
        <span className="flex items-center gap-2">
          <svg width="18" height="10" className="shrink-0">
            <path d="M0 5h18" stroke="var(--chart-4)" strokeWidth="2.5" />
            <circle cx="9" cy="5" r="3" fill="var(--chart-4)" />
          </svg>
          {nomeLinha}
        </span>
        {temEsmaecida && notaEsmaecida && (
          <span className="flex items-center gap-2 text-muted-foreground">
            <svg width="12" height="12" className="shrink-0 rounded-sm">
              <rect width="12" height="12" fill={`url(#${idHachura})`} className="stroke-chart-1" strokeWidth="1" />
            </svg>
            {notaEsmaecida}
          </span>
        )}
      </div>

      <div ref={caixaRef} className="relative w-full">
        <svg
          width={largura}
          height={ALTURA}
          role="img"
          aria-label={titulo}
          className="block touch-pan-y select-none"
          onPointerMove={aoMover}
          onPointerDown={aoMover}
          onPointerLeave={() => setAtivo(null)}
        >
          <defs>
            <pattern id={idHachura} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--chart-1)" opacity="0.18" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-1)" strokeWidth="2" opacity="0.7" />
            </pattern>
          </defs>

          {MARCAS_Y.map((v) => (
            <g key={v}>
              <line x1={MARGEM.esquerda} x2={largura - MARGEM.direita} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
              <text x={MARGEM.esquerda - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}

          {ativo !== null && (
            <rect x={MARGEM.esquerda + faixa * ativo} y={MARGEM.topo} width={faixa} height={h} className="fill-foreground/[0.06]" />
          )}

          {pontos.map((p, i) => {
            const topo = y(p.barra)
            const altura = MARGEM.topo + h - topo
            return (
              <g key={i}>
                <rect
                  x={xCentro(i) - larguraBarra / 2}
                  y={topo}
                  width={larguraBarra}
                  height={Math.max(altura, p.barra > 0 ? 1 : 0)}
                  rx={2}
                  fill={p.esmaecida ? `url(#${idHachura})` : 'var(--chart-1)'}
                  stroke={p.esmaecida ? 'var(--chart-1)' : undefined}
                  strokeWidth={p.esmaecida ? 1 : 0}
                />
                <text
                  x={xCentro(i)}
                  y={ALTURA - MARGEM.baixo + 16}
                  textAnchor={estreito ? 'end' : 'middle'}
                  transform={estreito ? `rotate(-35 ${xCentro(i)} ${ALTURA - MARGEM.baixo + 16})` : undefined}
                  className="fill-muted-foreground text-[11px]"
                >
                  {p.rotulo.curto}
                </text>
              </g>
            )
          })}

          <path d={caminho} fill="none" stroke="var(--chart-4)" strokeWidth={2.5} strokeLinejoin="round" />
          {pontos.map((p, i) => (
            <circle
              key={i}
              cx={xCentro(i)}
              cy={y(p.linha)}
              r={ativo === i ? 5 : 3.5}
              fill="var(--chart-4)"
              className="stroke-card"
              strokeWidth={2}
            />
          ))}
          {/* Rótulos das barras por cima da linha, com contorno da cor do cartão para não serem cortados por ela */}
          {pontos.map((p, i) => {
            const topo = y(p.barra)
            return (
              <text
                key={i}
                x={xCentro(i)}
                // acima da barra e do ponto da linha, o que estiver mais alto, para não cruzar o texto
                y={Math.max(11, Math.min(topo, y(p.linha) - 4) - 7)}
                textAnchor="middle"
                paintOrder="stroke"
                strokeWidth={4}
                strokeLinejoin="round"
                className={`stroke-card text-[11px] tabular-nums ${p.esmaecida ? 'fill-muted-foreground' : 'fill-foreground'}`}
              >
                {estreito ? p.rotuloBarra.replace(' de ', '/') : p.rotuloBarra}
              </text>
            )
          })}
        </svg>

        {ativo !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-md border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
            style={xCentro(ativo) > largura / 2 ? { right: largura - xCentro(ativo) + faixa / 2 } : { left: xCentro(ativo) + faixa / 2 }}
            aria-hidden
          >
            <p className="font-semibold">{pontos[ativo].rotulo.longo}</p>
            <p className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">{nomeBarra}</span>
              <span className="font-semibold tabular-nums">
                {formatarBarra(pontos[ativo].barra)} ({pontos[ativo].rotuloBarra})
              </span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">{nomeLinha}</span>
              <span className="font-semibold tabular-nums">{formatarLinha(pontos[ativo].linha)}</span>
            </p>
            {pontos[ativo].esmaecida && notaEsmaecida && <p className="mt-1 text-xs text-muted-foreground">{notaEsmaecida}</p>}
          </div>
        )}
      </div>

      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">Ver os números em tabela</summary>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left tabular-nums">
            <thead className="bg-card">
              <tr className="border-b border-border">
                <th scope="col" className="px-3 py-2 font-semibold">Rodada</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">{nomeBarra}</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">{nomeLinha}</th>
              </tr>
            </thead>
            <tbody>
              {pontos.map((p, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  <th scope="row" className="px-3 py-1.5 font-normal">
                    {p.rotulo.longo}
                    {p.esmaecida && <span className="ml-1 text-muted-foreground">(poucos jogos)</span>}
                  </th>
                  <td className="px-3 py-1.5 text-right">
                    {formatarBarra(p.barra)} ({p.rotuloBarra})
                  </td>
                  <td className="px-3 py-1.5 text-right">{formatarLinha(p.linha)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
