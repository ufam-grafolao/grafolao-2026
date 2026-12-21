export interface NoGrafo {
  id: string
  nome: string
  avatarUrl: string | null
  pageRank: number
  posicao: number
}

export interface ArestaGrafo {
  origem: string
  destino: string
  peso: number
}

export interface GrafoConfrontosResponse {
  nos: NoGrafo[]
  arestas: ArestaGrafo[]
  totalConfrontos: number
  rodada: string | null
}

export interface CicloResponse {
  participantes: string[]
  tamanho: number
}

export interface CaminhoMaisLongoResponse {
  participantes: string[]
  tamanho: number
  completou: boolean
  limiteSuperior: number
  tempoMs: number
}

export interface ConectividadeResponse {
  totalComponentes: number
  tamanhosComponentes: number[]
  maiorComponente: {
    tamanho: number
    kappa: number
    grauMinimo: number
    corteMinimo: string[]
    par: { de: string; para: string } | null
  }
  /** alcançam a maior componente, sem serem alcançados por ela */
  acima: string[]
  /** são alcançados pela maior componente, sem alcançá-la */
  abaixo: string[]
  separados: string[]
  semConfrontos: string[]
  tempoMs: number
}

export type CriterioTemporal = 'jogo' | 'rodada'

export interface CaminhoTemporalResponse {
  criterio: CriterioTemporal
  participantes: string[]
  elos: number
  maximoPossivel: number
  saturou: boolean
  participantesDistintos: number
}
