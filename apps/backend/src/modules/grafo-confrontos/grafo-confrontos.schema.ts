// ─── Tipos de resposta

export interface NoGrafo {
  id: string 
  nome: string
  avatarUrl: string | null
  pageRank: number
  posicao: number
}

export interface ArestaGrafo {
  origem: string      // usuarioId vencedor
  destino: string     // usuarioId perdedor
  peso: number        // saldo de confrontos
}

export interface GrafoConfrontosResponse {
  nos: NoGrafo[]
  arestas: ArestaGrafo[]
  totalConfrontos: number
  rodada: string | null  // null = grafo acumulado total
}

export interface CicloResponse {
  participantes: string[]   // nomes, em ordem do ciclo
  tamanho: number
}

export interface CaminhoMaisLongoResponse {
  participantes: string[]   // nomes, em ordem do caminho
  tamanho: number           // número de vértices no caminho
  completou: boolean        // true = ótimo garantido (busca esgotada ou caminho atingiu o limite superior)
                             // false = orçamento de tempo esgotado (apenas lower bound)
  limiteSuperior: number    // limite superior do tamanho (PD no grafo condensado)
  tempoMs: number           // tempo de execução da busca, em milissegundos
}

export interface ConectividadeResponse {
  totalComponentes: number          // componentes fortemente conexas
  tamanhosComponentes: number[]     // em ordem decrescente
  maiorComponente: {
    tamanho: number
    kappa: number                   // conectividade por vértices (grafo dirigido)
    grauMinimo: number              // limite superior trivial de κ
    corteMinimo: string[]           // nomes
    par: { de: string; para: string } | null
  }
  acima: string[]                   // alcançam a maior componente, sem serem alcançados
  abaixo: string[]                  // são alcançados por ela, sem alcançá-la
  separados: string[]
  semConfrontos: string[]           // no recorte, mas sem nenhuma aresta: ficam fora da análise
  tempoMs: number
}

export interface CaminhoTemporalResponse {
  criterio: 'jogo' | 'rodada'
  participantes: string[]           // nomes; podem se repetir (passeio no tempo)
  elos: number
  maximoPossivel: number            // número de instantes com confrontos
  saturou: boolean                  // elos = máximo possível: a métrica não diferencia
  participantesDistintos: number
}

export interface ResultadoCaminhoMaisLongo {
  caminhoIds: string[]
  completou: boolean   // true = espaço de busca esgotado (ótimo garantido)
  tempoMs: number
}

export interface EvolucaoRodadaResponse {
  rodada: string
  ranking: { usuarioId: string; nome: string; pageRank: number; posicao: number }[]
}

// ─── JSON Schemas

const noGrafoSchema = {
  type: 'object',
  properties: {
    id:        { type: 'string' },
    nome:      { type: 'string' },
    avatarUrl: { type: ['string', 'null'] },
    pageRank:  { type: 'number' },
    posicao:   { type: 'integer' },
  },
}

const arestaGrafoSchema = {
  type: 'object',
  properties: {
    origem:  { type: 'string' },
    destino: { type: 'string' },
    peso:    { type: 'integer' },
  },
}

export const grafoConfrontosResponseSchema = {
  200: {
    type: 'object',
    properties: {
      nos:             { type: 'array', items: noGrafoSchema },
      arestas:         { type: 'array', items: arestaGrafoSchema },
      totalConfrontos: { type: 'integer' },
      rodada:          { type: ['string', 'null'] },
    },
  },
}

export const ciclosResponseSchema = {
  200: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        participantes: { type: 'array', items: { type: 'string' } },
        tamanho:       { type: 'integer' },
      },
    },
  },
}

export const caminhoMaisLongoResponseSchema = {
  200: {
    type: 'object',
    properties: {
      participantes: { type: 'array', items: { type: 'string' } },
      tamanho:       { type: 'integer' },
      completou:     { type: 'boolean' },
      limiteSuperior: { type: 'integer' },
      tempoMs:       { type: 'integer' },
    },
  },
}

const listaDeNomes = { type: 'array', items: { type: 'string' } }

export const conectividadeResponseSchema = {
  200: {
    type: 'object',
    properties: {
      totalComponentes:    { type: 'integer' },
      tamanhosComponentes: { type: 'array', items: { type: 'integer' } },
      maiorComponente: {
        type: 'object',
        properties: {
          tamanho:     { type: 'integer' },
          kappa:       { type: 'integer' },
          grauMinimo:  { type: 'integer' },
          corteMinimo: listaDeNomes,
          par: {
            type: ['object', 'null'],
            properties: { de: { type: 'string' }, para: { type: 'string' } },
          },
        },
      },
      acima:     listaDeNomes,
      abaixo:    listaDeNomes,
      separados: listaDeNomes,
      semConfrontos: listaDeNomes,
      tempoMs:   { type: 'integer' },
    },
  },
}

export const caminhoTemporalResponseSchema = {
  200: {
    type: 'object',
    properties: {
      criterio:               { type: 'string' },
      participantes:          listaDeNomes,
      elos:                   { type: 'integer' },
      maximoPossivel:         { type: 'integer' },
      saturou:                { type: 'boolean' },
      participantesDistintos: { type: 'integer' },
    },
  },
}