import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { GradeMetricas } from '@/components/grafo/cartao-metrica'
import { ControleSegmentado } from '@/components/grafo/controle-segmentado'
import { GraficoBarrasLinha } from '@/components/grafo/grafico-barras-linha'
import { LimiteDeErroGrafo } from '@/components/grafo/estados-grafo'
import { rotuloRodadaApi } from '@/lib/rodada'
import { useDistribuicaoZebra } from '@/hooks/use-grafo-zebra'
import type {
  DistribuicaoZebraResponse,
  JogoZebra,
  LinhaZebrou,
  ResultadoJogo,
  SelecaoZebra,
} from '@/types/grafo-zebra'

const MIN_ZEBRAS = 5
const TOP = 5
const LIMIARES = [0.3, 0.4, 0.5, 0.6, 0.7]

const fmt = (v: number, casas = 0) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
const pct = (v: number) => `${fmt(v * 100)}%`

const nomeTime = (t: string | null) => t ?? 'A definir'

/** "Rodada N" é rodada do bolão na fase de grupos; o mata-mata vem com o nome da fase da API. */
function rotuloRodada(rodada: string): string {
  const m = /^Rodada (\d+)$/.exec(rodada)
  return m ? `Rodada ${m[1]} dos grupos` : rotuloRodadaApi(rodada).longo
}

const SEGMENTOS: { chave: ResultadoJogo; rotulo: string; cor: string }[] = [
  { chave: 'CASA', rotulo: 'Casa', cor: 'bg-chart-1' },
  { chave: 'EMPATE', rotulo: 'Empate', cor: 'bg-chart-5' },
  { chave: 'VISITANTE', rotulo: 'Visitante', cor: 'bg-chart-2' },
]

const ROTULO_RESULTADO: Record<ResultadoJogo, string> = { CASA: 'Casa', EMPATE: 'Empate', VISITANTE: 'Visitante' }

export default function GrafoZebraPage() {
  const [limiar, setLimiar] = useState(0.5)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[60ch]">
          <h1 className="text-5xl leading-[0.95] sm:text-6xl">Aventura da Zebra</h1>
          <p className="mt-2 text-muted-foreground">
            Zebra é o jogo em que o resultado que quase ninguém palpitou aconteceu: o favorito dos palpites, o resultado mais
            apostado, não venceu e a diferença para o que de fato ocorreu é grande.
          </p>
        </div>
        <div className="flex max-w-md flex-col gap-2">
          <ControleSegmentado
            rotulo="Limiar de zebra"
            valor={limiar}
            onChange={setLimiar}
            opcoes={LIMIARES.map((l) => ({ valor: l, rotulo: fmt(l, 1) }))}
          />
          <p className="text-[13px] leading-snug text-muted-foreground">
            Diferença mínima entre a fração de palpites no favorito e a no resultado real para o jogo contar como zebra.
          </p>
        </div>
      </header>

      <LimiteDeErroGrafo titulo="Não foi possível carregar a Aventura da Zebra">
        <ConteudoZebra limiar={limiar} />
      </LimiteDeErroGrafo>
    </div>
  )
}

function ConteudoZebra({ limiar }: { limiar: number }) {
  const q = useDistribuicaoZebra(limiar, MIN_ZEBRAS)
  const d = q.data
  const carregando = q.isLoading

  const maior = d?.zebras[0] // já vêm ordenadas por força
  const rodadasComZebra = d?.rodadas.filter((r) => r.zebras > 0).length ?? 0

  return (
    <div className="flex flex-col gap-6">
      <GradeMetricas
        metricas={[
          { rotulo: 'Jogos considerados', valor: carregando ? null : fmt(d?.jogosConsiderados ?? 0), explicacao: 'Jogos encerrados com palpites.' },
          { rotulo: 'Zebras', valor: carregando ? null : fmt(d?.zebras.length ?? 0), explicacao: `Diferença de ${fmt(limiar, 1)} ou mais.` },
          {
            rotulo: 'Maior zebra',
            valor: carregando ? null : maior ? fmt(maior.forca, 2) : '–',
            explicacao: maior ? `Força de ${nomeTime(maior.timeCasa)} × ${nomeTime(maior.timeVisitante)}.` : 'Nenhuma zebra com este limiar.',
          },
          { rotulo: 'Rodadas com zebra', valor: carregando ? null : fmt(rodadasComZebra), explicacao: `De ${fmt(d?.rodadas.length ?? 0)} rodadas.` },
        ]}
      />

      <SecaoEvolucao rodadas={d?.rodadas ?? []} carregando={carregando} />
      <SecaoZebras zebras={d?.zebras ?? []} carregando={carregando} />
      <SecaoSelecoes selecoes={d?.selecoes ?? []} carregando={carregando} />
      <SecaoRodadas rodadas={d?.rodadas ?? []} carregando={carregando} />
      <SecaoRanking ranking={d?.ranking ?? []} carregando={carregando} minZebras={d?.minZebras ?? MIN_ZEBRAS} />
    </div>
  )
}

function Esqueleto({ linhas = 5 }: { linhas?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {Array.from({ length: linhas }).map((_, i) => <Skeleton key={i} className="h-11 rounded-md" />)}
    </div>
  )
}

function BotaoVerTodos({ todos, onAlternar, total, rotuloTodos }: { todos: boolean; onAlternar: () => void; total: number; rotuloTodos: string }) {
  return (
    <button
      type="button"
      onClick={onAlternar}
      aria-expanded={todos}
      className="flex min-h-11 cursor-pointer items-center gap-1.5 self-start text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {todos ? `Mostrar só ${rotuloTodos === 'zebras' ? 'as 10 primeiras' : 'os 10 primeiros'}` : `Ver ${rotuloTodos === 'zebras' ? 'todas as' : 'todos os'} ${fmt(total)}`}
      <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${todos ? 'rotate-180' : ''}`} aria-hidden />
    </button>
  )
}

// ─── Evolução por rodada

const MIN_JOGOS_RODADA = 5

/** Rótulo curto do eixo: R1, R2, R3 nos grupos; nome curto da fase no mata-mata. */
function rotuloCurtoRodada(rodada: string): string {
  const m = /^Rodada (\d+)$/.exec(rodada)
  return m ? `R${m[1]}` : rotuloRodadaApi(rodada).curto
}

function SecaoEvolucao({ rodadas, carregando }: { rodadas: DistribuicaoZebraResponse['rodadas']; carregando: boolean }) {
  const pontos = rodadas.map((r) => ({
    rotulo: { curto: rotuloCurtoRodada(r.rodada), longo: rotuloRodada(r.rodada) },
    barra: r.jogos > 0 ? r.zebras / r.jogos : 0,
    rotuloBarra: `${r.zebras} de ${r.jogos}`,
    linha: r.surpresaMedia,
    esmaecida: r.jogos < MIN_JOGOS_RODADA,
  }))
  const resumo = pontos.map((p) => `${p.rotulo.longo}: ${p.rotuloBarra} zebras (${pct(p.barra)}), surpresa média ${fmt(p.linha, 2)}`).join('; ')

  return (
    <section aria-labelledby="titulo-evolucao" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-evolucao" className="font-display text-2xl font-bold leading-tight">Evolução por rodada</h2>
        <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">
          Barras: parte dos jogos da rodada que virou zebra. Linha: surpresa média, a diferença média entre o favorito e o
          que aconteceu em todos os jogos da rodada (0 = os favoritos venceram sempre).
        </p>
      </div>
      {carregando ? (
        <Esqueleto linhas={6} />
      ) : pontos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma rodada encerrada ainda.</p>
      ) : (
        <GraficoBarrasLinha
          pontos={pontos}
          nomeBarra="Jogos que viraram zebra"
          nomeLinha="Surpresa média"
          notaEsmaecida={`Poucos jogos (menos de ${MIN_JOGOS_RODADA}): a porcentagem oscila muito`}
          titulo={`Evolução das zebras por rodada. ${resumo}.`}
          formatarBarra={pct}
          formatarLinha={(v) => fmt(v, 2)}
        />
      )}
    </section>
  )
}

// ─── Zebras do torneio

function BarraDistribuicao({ jogo }: { jogo: JogoZebra }) {
  const total = jogo.palpiteiros || 1
  const frac = (k: ResultadoJogo) => jogo.contagem[k] / total
  const texto = SEGMENTOS.map((s) => `${s.rotulo} ${pct(frac(s.chave))}`).join(', ')
  return (
    <div className="min-w-[11rem]">
      <div
        role="img"
        aria-label={`Palpites: ${texto}. Resultado real: ${ROTULO_RESULTADO[jogo.resultadoReal]}.`}
        className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        {SEGMENTOS.map((s) => (
          <span
            key={s.chave}
            className={`${s.cor} h-full ${s.chave === jogo.resultadoReal ? 'ring-2 ring-inset ring-foreground' : ''}`}
            style={{ width: `${frac(s.chave) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-1 flex flex-wrap gap-x-2.5 text-xs tabular-nums" aria-hidden>
        {SEGMENTOS.map((s) => (
          <li key={s.chave} className={`flex items-center gap-1 ${s.chave === jogo.resultadoReal ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>
            <span className={`${s.cor} size-2 rounded-sm`} />
            {s.rotulo} {pct(frac(s.chave))}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Placar({ jogo }: { jogo: JogoZebra }) {
  return (
    <>
      {nomeTime(jogo.timeCasa)} <span className="font-bold">{jogo.golsCasa} × {jogo.golsVisitante}</span> {nomeTime(jogo.timeVisitante)}
      {jogo.penalti && <span className="text-muted-foreground"> (pênaltis)</span>}
    </>
  )
}

function SecaoZebras({ zebras, carregando }: { zebras: JogoZebra[]; carregando: boolean }) {
  const [todas, setTodas] = useState(false)
  const visiveis = todas ? zebras : zebras.slice(0, 10)

  return (
    <section aria-labelledby="titulo-zebras" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-zebras" className="font-display text-2xl font-bold leading-tight">Zebras do torneio</h2>
        <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">
          Da mais forte para a mais fraca. A força cresce com a diferença e com o número de palpiteiros. A barra mostra a
          fração de palpites em cada resultado; o contorno marca o que aconteceu.
        </p>
      </div>

      {carregando ? (
        <Esqueleto />
      ) : zebras.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma zebra com este limiar. Tente um limiar menor.</p>
      ) : (
        <>
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[44rem] text-left text-sm tabular-nums">
              <caption className="sr-only">Zebras do torneio, da mais forte para a mais fraca</caption>
              <thead>
                <tr className="border-b border-border text-[13px] text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 font-semibold">Jogo</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Palpites (casa, empate, visitante)</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Diferença</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Força</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Palpiteiros</th>
                  <th scope="col" className="py-2 text-right font-semibold">Acertaram</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((j) => (
                  <tr key={j.id} className="border-b border-border align-top last:border-0">
                    <td className="py-2.5 pr-3">
                      <span className="block font-medium"><Placar jogo={j} /></span>
                      <span className="block text-xs text-muted-foreground">
                        {rotuloRodada(j.rodada)} · deu {ROTULO_RESULTADO[j.resultadoReal].toLowerCase()}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3"><BarraDistribuicao jogo={j} /></td>
                    <td className="py-2.5 pr-3 text-right">{fmt(j.diferenca, 2)}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold">{fmt(j.forca, 2)}</td>
                    <td className="py-2.5 pr-3 text-right text-muted-foreground">{fmt(j.palpiteiros)}</td>
                    <td className="py-2.5 text-right text-muted-foreground">{fmt(j.acertaram.length)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {zebras.length > 10 && <BotaoVerTodos todos={todas} onAlternar={() => setTodas((t) => !t)} total={zebras.length} rotuloTodos="zebras" />}
        </>
      )}
    </section>
  )
}

// ─── Zebras por seleção

function ListaSelecoes({
  titulo,
  descricao,
  itens,
}: {
  titulo: string
  descricao: string
  itens: { time: string; contagem: number; forca: number }[]
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-5">
      <div>
        <h3 className="font-display text-xl font-bold leading-tight">{titulo}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>
      </div>
      {itens.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma seleção com este limiar.</p>
      ) : (
        <ol className="flex flex-col">
          {itens.map((s, i) => (
            <li key={s.time} className="flex min-h-11 items-center gap-3 border-b border-border py-1.5 text-sm tabular-nums last:border-0">
              <span className="w-6 text-right font-display text-lg font-bold">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{s.time}</span>
              <span className="shrink-0 text-right">
                <span className="font-semibold">{fmt(s.contagem)} {s.contagem === 1 ? 'jogo' : 'jogos'}</span>
                <span className="block text-xs text-muted-foreground">força {fmt(s.forca, 2)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function SecaoSelecoes({ selecoes, carregando }: { selecoes: SelecaoZebra[]; carregando: boolean }) {
  const surpresas = useMemo(
    () =>
      selecoes
        .filter((s) => s.surpresas > 0)
        .sort((a, b) => b.forcaSurpresas - a.forcaSurpresas || b.surpresas - a.surpresas)
        .slice(0, 8)
        .map((s) => ({ time: s.time, contagem: s.surpresas, forca: s.forcaSurpresas })),
    [selecoes],
  )
  const decepcoes = useMemo(
    () =>
      selecoes
        .filter((s) => s.decepcoes > 0)
        .sort((a, b) => b.forcaDecepcoes - a.forcaDecepcoes || b.decepcoes - a.decepcoes)
        .slice(0, 8)
        .map((s) => ({ time: s.time, contagem: s.decepcoes, forca: s.forcaDecepcoes })),
    [selecoes],
  )

  return (
    <section aria-labelledby="titulo-selecoes" className="flex flex-col gap-3">
      <h2 id="titulo-selecoes" className="font-display text-3xl font-bold leading-tight">Zebras por seleção</h2>
      {carregando ? (
        <Esqueleto />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ListaSelecoes titulo="Mais surpreenderam" descricao="Azarões que se deram bem: o resultado que pouca gente palpitou." itens={surpresas} />
          <ListaSelecoes titulo="Mais decepcionaram como favoritos" descricao="Favoritos dos palpites que não venceram." itens={decepcoes} />
        </div>
      )}
    </section>
  )
}

// ─── Rodada a rodada

function SecaoRodadas({ rodadas, carregando }: { rodadas: DistribuicaoZebraResponse['rodadas']; carregando: boolean }) {
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const atual = rodadas.find((r) => r.rodada === escolhida) ?? rodadas[0]

  return (
    <section aria-labelledby="titulo-rodadas" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 id="titulo-rodadas" className="font-display text-2xl font-bold leading-tight">Rodada a rodada</h2>
          <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">A zebra de cada rodada e quem mais acertou zebras nela.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Rodada
          <select
            value={atual?.rodada ?? ''}
            onChange={(e) => setEscolhida(e.target.value)}
            disabled={rodadas.length === 0}
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm md:w-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {rodadas.map((r) => (
              <option key={r.rodada} value={r.rodada}>
                {rotuloRodada(r.rodada)} ({fmt(r.zebras)} {r.zebras === 1 ? 'zebra' : 'zebras'})
              </option>
            ))}
          </select>
        </label>
      </div>

      {carregando ? (
        <Esqueleto linhas={4} />
      ) : !atual ? (
        <p className="text-sm text-muted-foreground">Nenhum jogo encerrado ainda.</p>
      ) : (
        <div className="flex flex-col gap-4" aria-live="polite">
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold">Zebra da rodada</h3>
            {atual.zebraDaRodada ? (
              <>
                <p className="font-display text-2xl font-bold leading-tight"><Placar jogo={atual.zebraDaRodada} /></p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  Diferença {fmt(atual.zebraDaRodada.diferenca, 2)} · força {fmt(atual.zebraDaRodada.forca, 2)} ·{' '}
                  {fmt(atual.zebraDaRodada.palpiteiros)} palpiteiros
                </p>
                <p className="text-sm">
                  <span className="font-semibold">Quem acertou: </span>
                  {atual.zebraDaRodada.acertaram.length === 0
                    ? 'Ninguém acertou'
                    : atual.zebraDaRodada.acertaram.map((p) => p.nome).join(', ')}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma zebra nesta rodada com este limiar.</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Quem mais zebrou na rodada</h3>
            {atual.quemMaisZebrou.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém acertou zebra nesta rodada.</p>
            ) : (
              <div className="-mx-5 overflow-x-auto px-5">
                <table className="w-full min-w-[22rem] text-left text-sm tabular-nums">
                  <caption className="sr-only">Quem mais acertou zebras em {rotuloRodada(atual.rodada)}</caption>
                  <thead>
                    <tr className="border-b border-border text-[13px] text-muted-foreground">
                      <th scope="col" className="py-2 pr-2 font-semibold">Participante</th>
                      <th scope="col" className="py-2 pr-2 text-right font-semibold">Zebras acertadas</th>
                      <th scope="col" className="py-2 text-right font-semibold">Força somada</th>
                    </tr>
                  </thead>
                  <tbody>
                    {atual.quemMaisZebrou.map((l: LinhaZebrou) => (
                      <tr key={l.usuarioId} className="border-b border-border last:border-0">
                        <td className="max-w-0 truncate py-2.5 pr-2 font-medium">{l.nome}</td>
                        <td className="py-2.5 pr-2 text-right font-semibold">{fmt(l.zebrasAcertadas)}</td>
                        <td className="py-2.5 text-right text-muted-foreground">{fmt(l.forcaAcertada, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

// ─── Quem mais zebrou no geral

function SecaoRanking({ ranking, carregando, minZebras }: { ranking: DistribuicaoZebraResponse['ranking']; carregando: boolean; minZebras: number }) {
  const [todos, setTodos] = useState(false)
  const visiveis = todos ? ranking : ranking.slice(0, 10)

  return (
    <section aria-labelledby="titulo-ranking-zebra" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-ranking-zebra" className="font-display text-2xl font-bold leading-tight">Quem mais zebrou no geral</h2>
        <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">
          Taxa = zebras acertadas ÷ zebras palpitadas (jogos de zebra em que a pessoa deu palpite). Só entra quem palpitou pelo menos {fmt(minZebras)} zebras. As taxas costumam ser baixas: acertar zebra é difícil.
        </p>
      </div>

      {carregando ? (
        <Esqueleto />
      ) : ranking.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ninguém palpitou {fmt(minZebras)} zebras ou mais com este limiar.</p>
      ) : (
        <>
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[30rem] text-left text-sm tabular-nums">
              <caption className="sr-only">Ranking de quem mais acertou zebras, pela taxa de acerto</caption>
              <thead>
                <tr className="border-b border-border text-[13px] text-muted-foreground">
                  <th scope="col" className="w-12 py-2 pr-2 font-semibold">#</th>
                  <th scope="col" className="py-2 pr-2 font-semibold">Participante</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Acertadas / palpitadas</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Taxa</th>
                  <th scope="col" className="py-2 text-right font-semibold">Força somada</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((l) => {
                  const top = l.posicao <= TOP
                  return (
                    <tr key={l.usuarioId} data-top={top || undefined} className={`border-b border-border last:border-0 ${top ? 'bg-gold/10 dark:bg-gold/[0.06]' : ''}`}>
                      <td className="py-2.5 pr-2 font-display text-lg font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          {l.posicao}
                          {top && <span className="size-2.5 rounded-full bg-gold ring-1 ring-gold-foreground/70 dark:ring-0" aria-hidden />}
                        </span>
                        {top && <span className="sr-only"> (top {TOP})</span>}
                      </td>
                      <td className="max-w-0 truncate py-2.5 pr-2 font-medium">{l.nome}</td>
                      <td className="py-2.5 pr-2 text-right">{fmt(l.zebrasAcertadas)} de {fmt(l.zebrasPalpitadas)}</td>
                      <td className="py-2.5 pr-2 text-right font-semibold">{pct(l.taxa)}</td>
                      <td className="py-2.5 text-right text-muted-foreground">{fmt(l.forcaAcertada, 2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {ranking.length > 10 && <BotaoVerTodos todos={todos} onAlternar={() => setTodos((t) => !t)} total={ranking.length} rotuloTodos="participantes" />}
        </>
      )}
    </section>
  )
}
