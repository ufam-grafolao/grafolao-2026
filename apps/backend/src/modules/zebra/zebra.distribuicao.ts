// Proposta 3 — Aventura da Zebra, definição pela distribuição dos palpites (reunião de 26/11/2026).
// Funções puras (sem Prisma).
//
// Em cada jogo encerrado:
//   1. frações dos palpiteiros em vitória do mandante, empate e vitória do visitante;
//   2. favorito = resultado mais apostado;
//   3. diferença = fração do favorito − fração do resultado real (0 se o favorito venceu);
//   4. É ZEBRA quando diferença ≥ limiar (padrão 0,5). Vale também quando o resultado real é empate;
//   5. FORÇA = limite inferior de Wilson (95%) da fração do favorito − limite superior de Wilson
//      da fração do resultado real, com piso em 0. Cresce com a diferença e com o número de
//      palpiteiros: 80% × 20% com 60 pessoas é mais forte que 80% × 20% com 5.
// Jogo decidido nos pênaltis conta como EMPATE: o placar gravado já é o do empate e a
// pontuação trata assim (o vencedor nos pênaltis fica em Resultado.vencedorPenalti).
// "Acertar a zebra" = palpitar o resultado real (vencedor ou empate), não o placar exato.

import { resultadoDoPlacar, type Placar, type Resultado } from '../../shared/similaridade/similaridade-palpites.js'

export const LIMIAR_PADRAO = 0.5
export const MIN_ZEBRAS_PADRAO = 5
const Z_95 = 1.959963984540054
const ORDEM_RESULTADOS: Resultado[] = ['CASA', 'EMPATE', 'VISITANTE']

/** Intervalo de score de Wilson para uma proporção k/n. Com n = 0, devolve [0, 1]. */
export function intervaloWilson(k: number, n: number, z = Z_95): { inferior: number; superior: number } {
  if (n <= 0) return { inferior: 0, superior: 1 }
  const p = k / n
  const z2 = z * z
  const denominador = 1 + z2 / n
  const centro = (p + z2 / (2 * n)) / denominador
  const margem = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denominador
  return { inferior: Math.max(0, centro - margem), superior: Math.min(1, centro + margem) }
}

export interface PalpiteResultado extends Placar {
  usuarioId: string
}

export interface AnaliseJogo {
  palpiteiros: number
  contagem: Record<Resultado, number>
  fracoes: Record<Resultado, number>
  favorito: Resultado
  resultadoReal: Resultado
  diferenca: number
  forca: number
  zebra: boolean
  /** Quem palpitou o resultado real. */
  acertaram: string[]
}

/**
 * Analisa um jogo. Retorna null se ninguém palpitou.
 * Empate entre os mais apostados: o favorito é o primeiro na ordem CASA, EMPATE, VISITANTE,
 * a menos que o resultado real esteja entre eles (aí não há surpresa: diferença 0).
 */
export function analisarJogo(
  palpites: PalpiteResultado[],
  resultado: Placar,
  limiar = LIMIAR_PADRAO
): AnaliseJogo | null {
  const n = palpites.length
  if (n === 0) return null

  const contagem: Record<Resultado, number> = { CASA: 0, EMPATE: 0, VISITANTE: 0 }
  for (const p of palpites) contagem[resultadoDoPlacar(p)]++
  const fracoes = {
    CASA: contagem.CASA / n,
    EMPATE: contagem.EMPATE / n,
    VISITANTE: contagem.VISITANTE / n,
  }

  const real = resultadoDoPlacar(resultado)
  const maximo = Math.max(...ORDEM_RESULTADOS.map(r => contagem[r]))
  const favorito = contagem[real] === maximo ? real : ORDEM_RESULTADOS.find(r => contagem[r] === maximo)!

  const diferenca = (contagem[favorito] - contagem[real]) / n
  const forca = favorito === real
    ? 0
    : Math.max(0, intervaloWilson(contagem[favorito], n).inferior - intervaloWilson(contagem[real], n).superior)

  return {
    palpiteiros: n,
    contagem,
    fracoes,
    favorito,
    resultadoReal: real,
    diferenca,
    forca,
    // tolerância para o caso de a diferença cair exatamente no limiar (ex.: 0,5) com erro de ponto flutuante
    zebra: favorito !== real && diferenca >= limiar - 1e-9,
    acertaram: palpites.filter(p => resultadoDoPlacar(p) === real).map(p => p.usuarioId).sort(),
  }
}

// "Rodada" aqui é a rodada do bolão: os dias de jogos da fase de grupos ("Matchday N")
// se juntam nas 3 rodadas dos grupos, e cada fase do mata-mata é uma rodada.
const RODADA_DO_DIA: Record<number, string> = {}
for (let d = 1; d <= 17; d++) RODADA_DO_DIA[d] = d <= 7 ? 'Rodada 1' : d <= 13 ? 'Rodada 2' : 'Rodada 3'

export function rodadaDoBolao(rodadaApi: string): string {
  const dia = /^Matchday (\d+)$/.exec(rodadaApi)
  return dia ? (RODADA_DO_DIA[Number(dia[1])] ?? rodadaApi) : rodadaApi
}

// ─── Agregações ───────────────────────────────────────────────────────────────

export interface JogoParaZebra {
  id: string
  rodada: string
  dataHora: Date
  timeCasa: string | null
  timeVisitante: string | null
  resultado: Placar & { penalti?: boolean }
  palpites: PalpiteResultado[]
}

export interface JogoAnalisado extends AnaliseJogo {
  jogo: JogoParaZebra
}

export function analisarJogos(jogos: JogoParaZebra[], limiar = LIMIAR_PADRAO): JogoAnalisado[] {
  const saida: JogoAnalisado[] = []
  for (const jogo of jogos) {
    const a = analisarJogo(jogo.palpites, jogo.resultado, limiar)
    if (a) saida.push({ ...a, jogo })
  }
  return saida
}

/** Ordem das zebras: força, depois diferença, depois palpiteiros, depois data e id (determinístico). */
export function compararZebras(x: JogoAnalisado, y: JogoAnalisado): number {
  return (
    y.forca - x.forca ||
    y.diferenca - x.diferenca ||
    y.palpiteiros - x.palpiteiros ||
    x.jogo.dataHora.getTime() - y.jogo.dataHora.getTime() ||
    x.jogo.id.localeCompare(y.jogo.id)
  )
}

// Zebras por seleção.
//   surpreendeu: o time foi o "azarão" que se deu bem. Venceu sem ser o favorito, ou empatou
//                quando o favorito era o adversário vencer.
//   decepcionou: o time era o favorito para vencer e não venceu (perdeu ou empatou).
// Se o favorito era o empate e um time venceu, ele surpreendeu e ninguém decepcionou.
export interface LinhaSelecao {
  time: string
  surpresas: number
  forcaSurpresas: number
  decepcoes: number
  forcaDecepcoes: number
}

export function zebrasPorSelecao(analisados: JogoAnalisado[]): LinhaSelecao[] {
  const linhas = new Map<string, LinhaSelecao>()
  const linha = (time: string) => {
    let l = linhas.get(time)
    if (!l) linhas.set(time, (l = { time, surpresas: 0, forcaSurpresas: 0, decepcoes: 0, forcaDecepcoes: 0 }))
    return l
  }
  const surpreendeu = (time: string | null, forca: number) => {
    if (!time) return
    const l = linha(time); l.surpresas++; l.forcaSurpresas += forca
  }
  const decepcionou = (time: string | null, forca: number) => {
    if (!time) return
    const l = linha(time); l.decepcoes++; l.forcaDecepcoes += forca
  }

  for (const a of analisados) {
    if (!a.zebra) continue
    const { timeCasa, timeVisitante } = a.jogo
    const doLado = (r: Resultado) => (r === 'CASA' ? timeCasa : r === 'VISITANTE' ? timeVisitante : null)

    if (a.resultadoReal === 'EMPATE') {
      // favorito era um dos lados vencer: ele decepcionou e o outro lado surpreendeu
      decepcionou(doLado(a.favorito), a.forca)
      surpreendeu(a.favorito === 'CASA' ? timeVisitante : timeCasa, a.forca)
    } else {
      surpreendeu(doLado(a.resultadoReal), a.forca)
      if (a.favorito !== 'EMPATE') decepcionou(doLado(a.favorito), a.forca)
    }
  }
  return [...linhas.values()].sort((x, y) => x.time.localeCompare(y.time))
}

// Por rodada: a maior zebra e quem mais zebrou (contando todo mundo, mesmo quem palpitou pouco).
export interface LinhaZebrouRodada {
  usuarioId: string
  zebrasAcertadas: number
  zebrasPalpitadas: number
  forcaAcertada: number
}

export interface ResumoRodada {
  rodada: string
  jogos: number
  /** Média da diferença de TODOS os jogos da rodada (0 quando o favorito venceu); não depende do limiar. */
  surpresaMedia: number
  zebras: JogoAnalisado[]
  quemMaisZebrou: LinhaZebrouRodada[]
}

/** Conta zebras palpitadas e acertadas por participante num conjunto de jogos analisados. */
export function contarZebrasPorParticipante(analisados: JogoAnalisado[]): Map<string, LinhaZebrouRodada> {
  const m = new Map<string, LinhaZebrouRodada>()
  for (const a of analisados) {
    if (!a.zebra) continue
    const acertou = new Set(a.acertaram)
    for (const p of a.jogo.palpites) {
      const l = m.get(p.usuarioId) ?? { usuarioId: p.usuarioId, zebrasAcertadas: 0, zebrasPalpitadas: 0, forcaAcertada: 0 }
      l.zebrasPalpitadas++
      if (acertou.has(p.usuarioId)) {
        l.zebrasAcertadas++
        l.forcaAcertada += a.forca
      }
      m.set(p.usuarioId, l)
    }
  }
  return m
}

const compararZebrou = (x: LinhaZebrouRodada, y: LinhaZebrouRodada) =>
  y.zebrasAcertadas - x.zebrasAcertadas || y.forcaAcertada - x.forcaAcertada || x.usuarioId.localeCompare(y.usuarioId)

/**
 * Agrupa por rodada (na ordem recebida em `ordemRodadas`). Em quemMaisZebrou só entra
 * quem acertou pelo menos uma zebra da rodada; desempate pela soma das forças.
 */
export function resumirRodadas(analisados: JogoAnalisado[], ordemRodadas: string[]): ResumoRodada[] {
  const porRodada = new Map<string, JogoAnalisado[]>()
  for (const a of analisados) {
    const lista = porRodada.get(a.jogo.rodada)
    if (lista) lista.push(a)
    else porRodada.set(a.jogo.rodada, [a])
  }
  return ordemRodadas
    .filter(r => porRodada.has(r))
    .map(rodada => {
      const doRodada = porRodada.get(rodada)!
      return {
        rodada,
        jogos: doRodada.length,
        surpresaMedia: doRodada.reduce((soma, a) => soma + a.diferenca, 0) / doRodada.length,
        zebras: doRodada.filter(a => a.zebra).sort(compararZebras),
        quemMaisZebrou: [...contarZebrasPorParticipante(doRodada).values()]
          .filter(l => l.zebrasAcertadas > 0)
          .sort(compararZebrou),
      }
    })
}

// Ranking geral: taxa = zebras acertadas / zebras palpitadas, só para quem palpitou pelo
// menos `minZebras` zebras (quem palpitou pouco não entra). Desempate: mais acertos, mais força.
export interface LinhaRankingGeral extends LinhaZebrouRodada {
  taxa: number
}

export function rankingGeralZebras(analisados: JogoAnalisado[], minZebras = MIN_ZEBRAS_PADRAO): LinhaRankingGeral[] {
  return [...contarZebrasPorParticipante(analisados).values()]
    .filter(l => l.zebrasPalpitadas >= minZebras)
    .map(l => ({ ...l, taxa: l.zebrasAcertadas / l.zebrasPalpitadas }))
    .sort((x, y) => y.taxa - x.taxa || compararZebrou(x, y))
}

type LinhaComparavel = { zebrasAcertadas: number; zebrasPalpitadas: number; forcaAcertada: number }

// Posição de competição ("1, 1, 3"): quem empata em acertadas, palpitadas e força
// somada divide a posição com quem vem antes. A ordem das linhas não muda.
export function posicoesDeCompeticao<T extends LinhaComparavel>(linhas: T[]): (T & { posicao: number })[] {
  const saida: (T & { posicao: number })[] = []
  linhas.forEach((l, i) => {
    const a = saida[i - 1]
    const empata = a !== undefined &&
      a.zebrasAcertadas === l.zebrasAcertadas &&
      a.zebrasPalpitadas === l.zebrasPalpitadas &&
      Math.abs(a.forcaAcertada - l.forcaAcertada) < 1e-9
    saida.push({ ...l, posicao: empata ? a.posicao : i + 1 })
  })
  return saida
}
