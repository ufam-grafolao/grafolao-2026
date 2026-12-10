import prisma from '../../db/prisma.js'
import { ordenarRodadasPorData } from '../../shared/utils/ordenar-rodadas.js'
import {
  cliquesMaximais,
  construirGrafoSimilaridade,
  quaseCliqueMaxima,
  resumirPanelas,
  type PalpiteAvaliado,
  type TipoPeso,
} from './panelinhas.algoritmos.js'
import type {
  ParametrosPanelinhas,
  PanelinhasResponse,
  PontoSeriePanelinhas,
} from './panelinhas.schema.js'

// Leitura do banco + chamada das funções puras de panelinhas.algoritmos.ts.
// Só jogos ENCERRADOS entram (palpites de jogos abertos ainda estão PENDENTE).

async function carregarBase(minPalpites: number) {
  const [jogos, usuarios] = await Promise.all([
    prisma.jogo.findMany({ select: { id: true, rodada: true, dataHora: true, status: true } }),
    prisma.usuario.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, nome: true, avatarUrl: true, _count: { select: { palpites: true } } },
    }),
  ])

  const encerrados = jogos.filter(j => j.status === 'ENCERRADO')
  const palpites = await prisma.palpite.findMany({
    where: { jogoId: { in: encerrados.map(j => j.id) } },
    select: { usuarioId: true, jogoId: true, status: true },
  })

  const participantes = usuarios.filter(u => u._count.palpites >= minPalpites)
  // A ordem das rodadas vem da data do primeiro jogo (ordenar-rodadas.ts), não do nome.
  const rodadas = ordenarRodadasPorData(encerrados)
  return { encerrados, palpites, participantes, rodadas }
}

/** Palpites dos jogos das rodadas até `rodada` (inclusive). Sem rodada: todos. */
function recortarAteRodada(
  base: Awaited<ReturnType<typeof carregarBase>>,
  rodada?: string
): { palpites: PalpiteAvaliado[]; jogos: number } {
  if (!rodada) return { palpites: base.palpites, jogos: base.encerrados.length }
  const indice = base.rodadas.indexOf(rodada)
  const acumuladas = new Set(indice < 0 ? [] : base.rodadas.slice(0, indice + 1))
  const jogos = new Set(base.encerrados.filter(j => acumuladas.has(j.rodada)).map(j => j.id))
  return { palpites: base.palpites.filter(p => jogos.has(p.jogoId)), jogos: jogos.size }
}

function grafoCom(ids: string[], palpites: PalpiteAvaliado[], params: ParametrosPanelinhas, peso: TipoPeso) {
  return construirGrafoSimilaridade(ids, palpites, params.percentil, {
    incluirBonus: params.incluirBonus,
    excluirAcimaDe: params.excluirAcimaDe,
    peso,
    limiarMinimo: params.limiarMinimo,
    minJogosEmComum: params.minJogosEmComum,
  })
}

/**
 * Calcula no peso escolhido (cliques, resumo e quase-clique) e, lado a lado, só o
 * tamanho da clique máxima e da quase-clique no outro peso.
 */
function calcular(ids: string[], palpites: PalpiteAvaliado[], params: ParametrosPanelinhas) {
  const grafo = grafoCom(ids, palpites, params, params.peso)
  const resultado = cliquesMaximais(grafo.vertices, grafo.arestas, params.orcamentoMs)
  const resumo = resumirPanelas(resultado.cliques, params.k)
  const quase = quaseCliqueMaxima(grafo.vertices, grafo.arestas, params.faltas, params.orcamentoMs)

  const outroPeso: TipoPeso = params.peso === 'contagem' ? 'normalizado' : 'contagem'
  const grafoOutro = grafoCom(ids, palpites, params, outroPeso)
  const cliquesOutro = cliquesMaximais(grafoOutro.vertices, grafoOutro.arestas, params.orcamentoMs)
  const quaseOutro = quaseCliqueMaxima(grafoOutro.vertices, grafoOutro.arestas, params.faltas, params.orcamentoMs)
  const comparacao = {
    peso: outroPeso,
    limiar: limiarOuNull(grafoOutro.limiar),
    totalArestas: grafoOutro.arestas.length,
    tamanhoMaximo: resumirPanelas(cliquesOutro.cliques, params.k).tamanhoMaximo,
    tamanhoQuaseClique: quaseOutro.membros.length,
    completou: cliquesOutro.completou && quaseOutro.completou,
  }
  return { grafo, resultado, resumo, quase, comparacao }
}

const limiarOuNull = (x: number) => (Number.isFinite(x) ? x : null)

export async function buscarPanelinhas(params: ParametrosPanelinhas): Promise<PanelinhasResponse> {
  const base = await carregarBase(params.minPalpites)
  const { palpites, jogos } = recortarAteRodada(base, params.rodada)
  const ids = base.participantes.map(u => u.id)
  const { grafo, resultado, resumo, quase, comparacao } = calcular(ids, palpites, params)

  const nomes = new Map(base.participantes.map(u => [u.id, u.nome]))
  const participante = (id: string) => ({ id, nome: nomes.get(id) ?? id })
  const panela = (membros: string[]) => ({ participantes: membros.map(participante), tamanho: membros.length })

  return {
    rodada: params.rodada ?? null,
    jogosConsiderados: jogos,
    percentil: params.percentil,
    peso: params.peso,
    limiar: limiarOuNull(grafo.limiar),
    limiarPercentil: limiarOuNull(grafo.limiarPercentil),
    limiarMinimo: params.peso === 'contagem' ? params.limiarMinimo : null,
    minJogosEmComum: params.peso === 'normalizado' ? params.minJogosEmComum : null,
    nos: base.participantes.map(u => ({
      id: u.id,
      nome: u.nome,
      avatarUrl: u.avatarUrl,
      panelas: resumo.panelasPorParticipante.get(u.id) ?? 0,
    })),
    arestas: grafo.arestas.map(a => ({ origem: a.a, destino: a.b, peso: a.peso })),
    cliqueMaxima: panela(resumo.cliqueMaxima),
    totalPanelas: resumo.totalPanelas,
    maioresPanelas: resumo.maioresPanelas.map(panela),
    k: params.k,
    tamanhoMedioTopK: resumo.tamanhoMedioTopK,
    quaseClique: {
      ...panela(quase.membros),
      faltas: quase.faltas,
      ligacoesFaltando: quase.ligacoesFaltando,
      completou: quase.completou,
    },
    comparacao,
    completou: resultado.completou && quase.completou,
    tempoMs: resultado.tempoMs + quase.tempoMs,
  }
}

/**
 * Série ao longo do campeonato (pedido da orientadora: "panelas grandes e tamanho ao
 * longo do campeonato"): para cada rodada, o grafo acumulado até ela. O limiar é
 * recalculado a cada rodada, porque os pesos crescem com o número de jogos; no peso
 * por contagem ele nunca fica abaixo do piso (limiarMinimo), o que tira o pico falso
 * das primeiras rodadas.
 */
export async function buscarSeriePanelinhas(
  params: Omit<ParametrosPanelinhas, 'rodada'>
): Promise<PontoSeriePanelinhas[]> {
  const base = await carregarBase(params.minPalpites)
  const ids = base.participantes.map(u => u.id)

  return base.rodadas.map(rodada => {
    const { palpites, jogos } = recortarAteRodada(base, rodada)
    const { grafo, resultado, resumo, quase, comparacao } = calcular(ids, palpites, params)
    return {
      rodada,
      jogosAcumulados: jogos,
      limiar: limiarOuNull(grafo.limiar),
      limiarPercentil: limiarOuNull(grafo.limiarPercentil),
      totalArestas: grafo.arestas.length,
      tamanhoMaximo: resumo.tamanhoMaximo,
      tamanhoMedioTopK: resumo.tamanhoMedioTopK,
      totalPanelas: resumo.totalPanelas,
      tamanhoQuaseClique: quase.membros.length,
      comparacao,
      completou: resultado.completou && quase.completou && comparacao.completou,
      tempoMs: resultado.tempoMs + quase.tempoMs,
    }
  })
}
