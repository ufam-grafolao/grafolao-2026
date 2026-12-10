import type { TipoPeso } from './panelinhas.algoritmos.js'

// ─── Tipos de resposta

export interface ParametrosPanelinhas {
  rodada?: string            // rodada ACUMULADA: considera os jogos até ela (inclusive)
  minPalpites: number
  percentil: number          // 0–100: aresta se peso ≥ percentil p dos pesos positivos
  peso: TipoPeso             // 'contagem' (acertos em comum) ou 'normalizado' (taxa)
  limiarMinimo: number       // piso do limiar no peso por contagem (0 = sem piso)
  minJogosEmComum: number    // peso normalizado: mínimo de jogos palpitados em comum
  faltas: number             // quase-clique: ligações que podem faltar por membro
  excluirAcimaDe?: number    // 0–1: exclui jogos acertados por mais dessa fração de quem palpitou
  incluirBonus: boolean      // ACERTO_BONUS conta como acerto?
  k: number                  // quantas maiores panelas devolver / usar na média
  orcamentoMs: number
}

export interface ParticipantePanela {
  id: string
  nome: string
}

export interface NoPanelinhas {
  id: string
  nome: string
  avatarUrl: string | null
  panelas: number            // em quantas panelas (≥ 3) aparece
}

export interface ArestaPanelinhas {
  origem: string
  destino: string
  peso: number               // jogos acertados em comum (aresta não dirigida)
}

export interface ComparacaoPeso {
  peso: TipoPeso
  limiar: number | null
  totalArestas: number
  tamanhoMaximo: number
  tamanhoQuaseClique: number
  completou: boolean
}

export interface PanelinhasResponse {
  rodada: string | null      // null = campeonato inteiro
  jogosConsiderados: number
  percentil: number
  peso: TipoPeso
  limiar: number | null      // efetivo (percentil com piso); null = nenhum par com acerto em comum
  limiarPercentil: number | null // só pelo percentil, antes do piso
  limiarMinimo: number | null    // piso usado (só no peso por contagem)
  minJogosEmComum: number | null // só no peso normalizado
  nos: NoPanelinhas[]
  arestas: ArestaPanelinhas[]
  cliqueMaxima: { participantes: ParticipantePanela[]; tamanho: number }
  totalPanelas: number       // cliques maximais com 3 ou mais participantes
  maioresPanelas: { participantes: ParticipantePanela[]; tamanho: number }[]
  k: number
  tamanhoMedioTopK: number
  quaseClique: {
    participantes: ParticipantePanela[]
    tamanho: number
    faltas: number
    ligacoesFaltando: number
    completou: boolean
  }
  comparacao: ComparacaoPeso // o mesmo recorte no outro peso, para mostrar lado a lado
  completou: boolean         // false = orçamento esgotado, contagens são parciais
  tempoMs: number
}

export interface PontoSeriePanelinhas {
  rodada: string
  jogosAcumulados: number
  limiar: number | null
  limiarPercentil: number | null
  totalArestas: number
  tamanhoMaximo: number
  tamanhoMedioTopK: number
  totalPanelas: number
  tamanhoQuaseClique: number
  comparacao: ComparacaoPeso
  completou: boolean
  tempoMs: number
}

// ─── JSON Schemas

const participanteSchema = {
  type: 'object',
  properties: { id: { type: 'string' }, nome: { type: 'string' } },
}

const comparacaoSchema = {
  type: 'object',
  properties: {
    peso: { type: 'string' },
    limiar: { type: ['number', 'null'] },
    totalArestas: { type: 'integer' },
    tamanhoMaximo: { type: 'integer' },
    tamanhoQuaseClique: { type: 'integer' },
    completou: { type: 'boolean' },
  },
}

const panelaSchema = {
  type: 'object',
  properties: {
    participantes: { type: 'array', items: participanteSchema },
    tamanho: { type: 'integer' },
  },
}

export const panelinhasResponseSchema = {
  200: {
    type: 'object',
    properties: {
      rodada: { type: ['string', 'null'] },
      jogosConsiderados: { type: 'integer' },
      percentil: { type: 'number' },
      peso: { type: 'string' },
      limiar: { type: ['number', 'null'] },
      limiarPercentil: { type: ['number', 'null'] },
      limiarMinimo: { type: ['number', 'null'] },
      minJogosEmComum: { type: ['number', 'null'] },
      nos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            nome: { type: 'string' },
            avatarUrl: { type: ['string', 'null'] },
            panelas: { type: 'integer' },
          },
        },
      },
      arestas: {
        type: 'array',
        items: {
          type: 'object',
          properties: { origem: { type: 'string' }, destino: { type: 'string' }, peso: { type: 'number' } },
        },
      },
      cliqueMaxima: panelaSchema,
      totalPanelas: { type: 'integer' },
      maioresPanelas: { type: 'array', items: panelaSchema },
      k: { type: 'integer' },
      tamanhoMedioTopK: { type: 'number' },
      quaseClique: {
        type: 'object',
        properties: {
          participantes: { type: 'array', items: participanteSchema },
          tamanho: { type: 'integer' },
          faltas: { type: 'integer' },
          ligacoesFaltando: { type: 'integer' },
          completou: { type: 'boolean' },
        },
      },
      comparacao: comparacaoSchema,
      completou: { type: 'boolean' },
      tempoMs: { type: 'integer' },
    },
  },
}

export const serieResponseSchema = {
  200: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        rodada: { type: 'string' },
        jogosAcumulados: { type: 'integer' },
        limiar: { type: ['number', 'null'] },
        limiarPercentil: { type: ['number', 'null'] },
        totalArestas: { type: 'integer' },
        tamanhoMaximo: { type: 'integer' },
        tamanhoMedioTopK: { type: 'number' },
        totalPanelas: { type: 'integer' },
        tamanhoQuaseClique: { type: 'integer' },
        comparacao: comparacaoSchema,
        completou: { type: 'boolean' },
        tempoMs: { type: 'integer' },
      },
    },
  },
}
