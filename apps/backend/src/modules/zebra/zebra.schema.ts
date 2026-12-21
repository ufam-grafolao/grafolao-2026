import type { MetricaOusadia, OrdemZebra } from './zebra.algoritmos.js'

// ─── Tipos de resposta

export interface LinhaRankingZebra {
  usuarioId: string
  nome: string
  avatarUrl: string | null
  posicao: number
  indice: number          // Σ ousadia × pontos
  indiceMedio: number     // indice / jogos palpitados
  jogosPalpitados: number
  acertosOusados: number  // jogos em que pontuou com ousadia > 0
}

export interface RankingZebraResponse {
  rodada: string | null
  ousadia: MetricaOusadia
  ordenarPor: OrdemZebra
  minPalpites: number
  jogosConsiderados: number
  ranking: LinhaRankingZebra[]
}

export interface NoMst {
  id: string
  nome: string
  avatarUrl: string | null
}

export interface ArestaMst {
  origem: string
  destino: string
  peso: number
  jogosEmComum?: number
}

export interface MstAgregadaResponse {
  rodada: string | null
  minPalpites: number
  minJogosEmComum: number
  nos: NoMst[]
  arestas: ArestaMst[]
  pesoTotal: number
  componentes: number     // 1 = árvore; > 1 = floresta (há grupos sem jogos em comum suficientes)
}

export interface PalpiteNoJogo {
  usuarioId: string
  nome: string
  avatarUrl: string | null
  golsCasa: number
  golsVisitante: number
  pontos: number
  ousadia: number
}

export interface DetalheJogoZebraResponse {
  jogo: {
    id: string
    rodada: string
    timeCasa: string | null
    timeVisitante: string | null
    golsCasa: number | null
    golsVisitante: number | null
  }
  ousadia: MetricaOusadia
  nos: PalpiteNoJogo[]
  arestas: ArestaMst[]
  pesoTotal: number
  ousadosQueAcertaram: PalpiteNoJogo[]
}

// ─── Zebra pela distribuição dos palpites

export type ResultadoJogo = 'CASA' | 'EMPATE' | 'VISITANTE'

export interface PessoaZebra {
  usuarioId: string
  nome: string
  avatarUrl: string | null
}

export interface JogoZebra {
  id: string
  rodada: string
  dataHora: string
  timeCasa: string | null
  timeVisitante: string | null
  golsCasa: number
  golsVisitante: number
  penalti: boolean
  palpiteiros: number
  contagem: Record<ResultadoJogo, number>
  favorito: ResultadoJogo
  resultadoReal: ResultadoJogo
  diferenca: number
  forca: number
  acertaram: PessoaZebra[]
}

export interface LinhaZebrou extends PessoaZebra {
  zebrasAcertadas: number
  zebrasPalpitadas: number
  forcaAcertada: number
}

export interface DistribuicaoZebraResponse {
  limiar: number
  minZebras: number
  jogosConsiderados: number
  zebras: JogoZebra[]
  selecoes: { time: string; surpresas: number; forcaSurpresas: number; decepcoes: number; forcaDecepcoes: number }[]
  rodadas: {
    rodada: string
    jogos: number
    zebras: number
    surpresaMedia: number
    zebraDaRodada: JogoZebra | null
    quemMaisZebrou: LinhaZebrou[]
  }[]
  ranking: (LinhaZebrou & { taxa: number; posicao: number })[]
}

// ─── JSON Schemas

const numero = { type: 'number' }
const inteiro = { type: 'integer' }
const texto = { type: 'string' }
const textoOuNulo = { type: ['string', 'null'] }

const arestaSchema = {
  type: 'object',
  properties: { origem: texto, destino: texto, peso: numero, jogosEmComum: inteiro },
}

const palpiteNoJogoSchema = {
  type: 'object',
  properties: {
    usuarioId: texto, nome: texto, avatarUrl: textoOuNulo,
    golsCasa: inteiro, golsVisitante: inteiro, pontos: inteiro, ousadia: numero,
  },
}

export const rankingZebraResponseSchema = {
  200: {
    type: 'object',
    properties: {
      rodada: textoOuNulo, ousadia: texto, ordenarPor: texto, minPalpites: inteiro, jogosConsiderados: inteiro,
      ranking: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            usuarioId: texto, nome: texto, avatarUrl: textoOuNulo, posicao: inteiro,
            indice: numero, indiceMedio: numero, jogosPalpitados: inteiro, acertosOusados: inteiro,
          },
        },
      },
    },
  },
}

export const mstAgregadaResponseSchema = {
  200: {
    type: 'object',
    properties: {
      rodada: textoOuNulo, minPalpites: inteiro, minJogosEmComum: inteiro,
      nos: { type: 'array', items: { type: 'object', properties: { id: texto, nome: texto, avatarUrl: textoOuNulo } } },
      arestas: { type: 'array', items: arestaSchema },
      pesoTotal: numero, componentes: inteiro,
    },
  },
}

export const detalheJogoZebraResponseSchema = {
  200: {
    type: 'object',
    properties: {
      jogo: {
        type: 'object',
        properties: {
          id: texto, rodada: texto, timeCasa: textoOuNulo, timeVisitante: textoOuNulo,
          golsCasa: { type: ['integer', 'null'] }, golsVisitante: { type: ['integer', 'null'] },
        },
      },
      ousadia: texto,
      nos: { type: 'array', items: palpiteNoJogoSchema },
      arestas: { type: 'array', items: arestaSchema },
      pesoTotal: numero,
      ousadosQueAcertaram: { type: 'array', items: palpiteNoJogoSchema },
    },
  },
  404: { type: 'object', properties: { erro: texto } },
}

const pessoaProps = { usuarioId: texto, nome: texto, avatarUrl: textoOuNulo }
const contagemSchema = { type: 'object', properties: { CASA: inteiro, EMPATE: inteiro, VISITANTE: inteiro } }
const jogoZebraSchema = {
  type: 'object',
  properties: {
    id: texto, rodada: texto, dataHora: texto, timeCasa: textoOuNulo, timeVisitante: textoOuNulo,
    golsCasa: inteiro, golsVisitante: inteiro, penalti: { type: 'boolean' }, palpiteiros: inteiro,
    contagem: contagemSchema, favorito: texto, resultadoReal: texto, diferenca: numero, forca: numero,
    acertaram: { type: 'array', items: { type: 'object', properties: pessoaProps } },
  },
}
const zebrouProps = { ...pessoaProps, zebrasAcertadas: inteiro, zebrasPalpitadas: inteiro, forcaAcertada: numero }

export const distribuicaoZebraResponseSchema = {
  200: {
    type: 'object',
    properties: {
      limiar: numero, minZebras: inteiro, jogosConsiderados: inteiro,
      zebras: { type: 'array', items: jogoZebraSchema },
      selecoes: {
        type: 'array',
        items: {
          type: 'object',
          properties: { time: texto, surpresas: inteiro, forcaSurpresas: numero, decepcoes: inteiro, forcaDecepcoes: numero },
        },
      },
      rodadas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            rodada: texto, jogos: inteiro, zebras: inteiro, surpresaMedia: numero,
            zebraDaRodada: { anyOf: [jogoZebraSchema, { type: 'null' }] },
            quemMaisZebrou: { type: 'array', items: { type: 'object', properties: zebrouProps } },
          },
        },
      },
      ranking: {
        type: 'array',
        items: { type: 'object', properties: { ...zebrouProps, taxa: numero, posicao: inteiro } },
      },
    },
  },
}
