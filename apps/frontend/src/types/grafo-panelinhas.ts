// Contratos de /grafos/panelinhas* (backend: modules/panelinhas/panelinhas.schema.ts, branch feat/panelinhas)

/** contagem = jogos acertados em comum; normalizado = acertos em comum ÷ jogos palpitados em comum (0–1) */
export type TipoPeso = 'contagem' | 'normalizado'

export interface ParticipantePanela {
  id: string
  nome: string
}

export interface Panela {
  participantes: ParticipantePanela[]
  tamanho: number
}

export interface NoPanelinhas {
  id: string
  nome: string
  avatarUrl: string | null
  /** em quantas panelas (≥ 3) aparece */
  panelas: number
}

export interface ArestaPanelinhas {
  origem: string
  destino: string
  /** contagem: jogos acertados em comum; normalizado: taxa 0–1 (aresta não dirigida) */
  peso: number
}

/** O mesmo recorte no outro peso, para mostrar lado a lado */
export interface ComparacaoPeso {
  peso: TipoPeso
  limiar: number | null
  totalArestas: number
  tamanhoMaximo: number
  tamanhoQuaseClique: number
  completou: boolean
}

/** Quase-clique (k-plex): cada membro pode não estar ligado a até `faltas` outros membros */
export interface QuaseClique extends Panela {
  faltas: number
  /** pares de membros sem ligação dentro do grupo */
  ligacoesFaltando: number
  completou: boolean
}

export interface PanelinhasResponse {
  /** null = campeonato inteiro */
  rodada: string | null
  jogosConsiderados: number
  percentil: number
  peso: TipoPeso
  /** limiar efetivo (percentil com piso); null = nenhum par com acerto em comum */
  limiar: number | null
  /** limiar só pelo percentil, antes do piso */
  limiarPercentil: number | null
  /** piso do limiar (só no peso por contagem) */
  limiarMinimo: number | null
  /** mínimo de jogos palpitados em comum (só no peso normalizado) */
  minJogosEmComum: number | null
  nos: NoPanelinhas[]
  arestas: ArestaPanelinhas[]
  cliqueMaxima: Panela
  /** cliques maximais com 3 ou mais participantes */
  totalPanelas: number
  maioresPanelas: Panela[]
  k: number
  tamanhoMedioTopK: number
  quaseClique: QuaseClique
  comparacao: ComparacaoPeso
  /** false = orçamento esgotado, contagens parciais */
  completou: boolean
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
