import prisma from '../../db/prisma.js'
import { getNomePt } from '../../shared/utils/nomes-times.js'
import { ordenarRodadasPorData } from '../../shared/utils/ordenar-rodadas.js'
import { distanciaMediaAgregada } from '../../shared/similaridade/similaridade-palpites.js'
import {
  indiceDeZebra,
  mstDoJogo,
  mstKruskal,
  ousadiaNoJogo,
  ousadosQueAcertaram,
  type MetricaOusadia,
  type OrdemZebra,
  type PalpiteJogo,
} from './zebra.algoritmos.js'
import {
  analisarJogos,
  compararZebras,
  rankingGeralZebras,
  resumirRodadas,
  rodadaDoBolao,
  zebrasPorSelecao,
  type JogoAnalisado,
  type JogoParaZebra,
  posicoesDeCompeticao,
} from './zebra.distribuicao.js'
import type {
  DetalheJogoZebraResponse,
  DistribuicaoZebraResponse,
  JogoZebra,
  MstAgregadaResponse,
  RankingZebraResponse,
} from './zebra.schema.js'

// Leitura do banco + funções puras de zebra.algoritmos.ts.
// Só jogos ENCERRADOS: num jogo aberto, mostrar a MST ou a ousadia revelaria os
// palpites dos outros antes do prazo.

async function carregar(rodada: string | undefined, minPalpites: number) {
  const jogos = await prisma.jogo.findMany({
    where: { status: 'ENCERRADO', ...(rodada ? { rodada } : {}) },
    select: { id: true },
  })
  const usuarios = await prisma.usuario.findMany({
    orderBy: { id: 'asc' },
    select: { id: true, nome: true, avatarUrl: true, _count: { select: { palpites: true } } },
  })
  const palpites: PalpiteJogo[] = await prisma.palpite.findMany({
    where: { jogoId: { in: jogos.map(j => j.id) } },
    select: { usuarioId: true, jogoId: true, golsCasa: true, golsVisitante: true, pontos: true },
  })
  const participantes = usuarios.filter(u => u._count.palpites >= minPalpites)
  return { jogos, palpites, participantes }
}

export async function buscarRankingZebra(params: {
  rodada?: string
  minPalpites: number
  ousadia: MetricaOusadia
  ordenarPor: OrdemZebra
}): Promise<RankingZebraResponse> {
  const { jogos, palpites, participantes } = await carregar(params.rodada, params.minPalpites)
  const dados = new Map(participantes.map(u => [u.id, u]))

  // A ousadia é calculada com TODOS os palpiteiros do jogo; minPalpites só filtra o ranking.
  const ranking = indiceDeZebra(palpites, params.ousadia, params.ordenarPor)
    .filter(l => dados.has(l.usuarioId))
    .map((l, i) => ({
      ...l,
      nome: dados.get(l.usuarioId)!.nome,
      avatarUrl: dados.get(l.usuarioId)!.avatarUrl,
      posicao: i + 1,
    }))

  return {
    rodada: params.rodada ?? null,
    ousadia: params.ousadia,
    ordenarPor: params.ordenarPor,
    minPalpites: params.minPalpites,
    jogosConsiderados: jogos.length,
    ranking,
  }
}

export async function buscarMstAgregada(params: {
  rodada?: string
  minPalpites: number
  minJogosEmComum: number
}): Promise<MstAgregadaResponse> {
  const { palpites, participantes } = await carregar(params.rodada, params.minPalpites)
  const permitido = new Set(participantes.map(u => u.id))

  const porJogo = new Map<string, PalpiteJogo[]>()
  for (const p of palpites) {
    if (!permitido.has(p.usuarioId)) continue
    const lista = porJogo.get(p.jogoId)
    if (lista) lista.push(p)
    else porJogo.set(p.jogoId, [p])
  }

  // Só entra no grafo quem palpitou em algum jogo considerado.
  const presentes = new Set([...porJogo.values()].flat().map(p => p.usuarioId))
  const nos = participantes.filter(u => presentes.has(u.id))
  const pares = distanciaMediaAgregada([...porJogo.values()]).filter(a => a.jogosEmComum >= params.minJogosEmComum)
  const emComum = new Map(pares.map(a => [`${a.a}|${a.b}`, a.jogosEmComum]))
  const mst = mstKruskal(nos.map(u => u.id), pares.map(({ a, b, peso }) => ({ a, b, peso })))

  return {
    rodada: params.rodada ?? null,
    minPalpites: params.minPalpites,
    minJogosEmComum: params.minJogosEmComum,
    nos: nos.map(u => ({ id: u.id, nome: u.nome, avatarUrl: u.avatarUrl })),
    arestas: mst.arestas.map(e => ({ origem: e.a, destino: e.b, peso: e.peso, jogosEmComum: emComum.get(`${e.a}|${e.b}`) })),
    pesoTotal: mst.pesoTotal,
    componentes: mst.componentes,
  }
}

export class JogoNaoEncontradoError extends Error {}

export async function buscarDetalheJogoZebra(
  jogoId: string,
  ousadia: MetricaOusadia,
  limite: number
): Promise<DetalheJogoZebraResponse> {
  const jogo = await prisma.jogo.findUnique({
    where: { id: jogoId },
    select: {
      id: true, rodada: true, status: true,
      timeCasa: { select: { nome: true } },
      timeVisitante: { select: { nome: true } },
      resultado: { select: { golsCasa: true, golsVisitante: true } },
      palpites: {
        orderBy: { usuarioId: 'asc' },
        select: {
          usuarioId: true, golsCasa: true, golsVisitante: true, pontos: true,
          usuario: { select: { nome: true, avatarUrl: true } },
        },
      },
    },
  })
  if (!jogo || jogo.status !== 'ENCERRADO') {
    throw new JogoNaoEncontradoError('Jogo não encontrado ou ainda não encerrado')
  }

  const valores = ousadiaNoJogo(jogo.palpites, ousadia)
  const porId = new Map(jogo.palpites.map(p => [p.usuarioId, {
    usuarioId: p.usuarioId,
    nome: p.usuario.nome,
    avatarUrl: p.usuario.avatarUrl,
    golsCasa: p.golsCasa,
    golsVisitante: p.golsVisitante,
    pontos: p.pontos,
    ousadia: valores.get(p.usuarioId) ?? 0,
  }]))
  const mst = mstDoJogo(jogo.palpites)

  return {
    jogo: {
      id: jogo.id,
      rodada: jogo.rodada,
      timeCasa: jogo.timeCasa?.nome ?? null,
      timeVisitante: jogo.timeVisitante?.nome ?? null,
      golsCasa: jogo.resultado?.golsCasa ?? null,
      golsVisitante: jogo.resultado?.golsVisitante ?? null,
    },
    ousadia,
    nos: [...porId.values()],
    arestas: mst.arestas.map(e => ({ origem: e.a, destino: e.b, peso: e.peso })),
    pesoTotal: mst.pesoTotal,
    ousadosQueAcertaram: ousadosQueAcertaram(jogo.palpites, ousadia, limite).map(o => porId.get(o.usuarioId)!),
  }
}

// ─── Zebra pela distribuição dos palpites (definição de 26/11/2026) ───────────
//
export async function buscarDistribuicaoZebra(params: {
  limiar: number
  minZebras: number
}): Promise<DistribuicaoZebraResponse> {
  const jogos = await prisma.jogo.findMany({
    where: { status: 'ENCERRADO', resultado: { isNot: null } },
    orderBy: [{ dataHora: 'asc' }, { id: 'asc' }],
    select: {
      id: true, rodada: true, dataHora: true,
      timeCasa: { select: { nome: true } },
      timeVisitante: { select: { nome: true } },
      resultado: { select: { golsCasa: true, golsVisitante: true, penalti: true } },
      palpites: { select: { usuarioId: true, golsCasa: true, golsVisitante: true } },
    },
  })
  const usuarios = await prisma.usuario.findMany({ select: { id: true, nome: true, avatarUrl: true } })
  const pessoa = new Map(usuarios.map(u => [u.id, { usuarioId: u.id, nome: u.nome, avatarUrl: u.avatarUrl }]))
  const quem = (id: string) => pessoa.get(id) ?? { usuarioId: id, nome: id, avatarUrl: null }

  const paraZebra: JogoParaZebra[] = jogos.map(j => ({
    id: j.id,
    rodada: rodadaDoBolao(j.rodada),
    dataHora: j.dataHora,
    timeCasa: j.timeCasa ? getNomePt(j.timeCasa.nome) : null,
    timeVisitante: j.timeVisitante ? getNomePt(j.timeVisitante.nome) : null,
    resultado: j.resultado!,
    palpites: j.palpites,
  }))
  const ordemRodadas = ordenarRodadasPorData(paraZebra.map(j => ({ rodada: j.rodada, dataHora: j.dataHora })))
  const analisados = analisarJogos(paraZebra, params.limiar)

  const paraResposta = (a: JogoAnalisado): JogoZebra => ({
    id: a.jogo.id,
    rodada: a.jogo.rodada,
    dataHora: a.jogo.dataHora.toISOString(),
    timeCasa: a.jogo.timeCasa,
    timeVisitante: a.jogo.timeVisitante,
    golsCasa: a.jogo.resultado.golsCasa,
    golsVisitante: a.jogo.resultado.golsVisitante,
    penalti: a.jogo.resultado.penalti ?? false,
    palpiteiros: a.palpiteiros,
    contagem: a.contagem,
    favorito: a.favorito,
    resultadoReal: a.resultadoReal,
    diferenca: a.diferenca,
    forca: a.forca,
    acertaram: a.acertaram.map(quem),
  })

  const zebras = analisados.filter(a => a.zebra).sort(compararZebras)
  return {
    limiar: params.limiar,
    minZebras: params.minZebras,
    jogosConsiderados: analisados.length,
    zebras: zebras.map(paraResposta),
    selecoes: zebrasPorSelecao(analisados),
    rodadas: resumirRodadas(analisados, ordemRodadas).map(r => ({
      rodada: r.rodada,
      jogos: r.jogos,
      zebras: r.zebras.length,
      surpresaMedia: r.surpresaMedia,
      zebraDaRodada: r.zebras[0] ? paraResposta(r.zebras[0]) : null,
      quemMaisZebrou: r.quemMaisZebrou.slice(0, 10).map(l => ({ ...l, ...quem(l.usuarioId) })),
    })),
    ranking: posicoesDeCompeticao(rankingGeralZebras(analisados, params.minZebras)).map(l => ({ ...l, ...quem(l.usuarioId) })),
  }
}
