import { describe, expect, it } from 'vitest'
import type { ConfrontoAgregado } from '../../src/modules/grafo-confrontos/grafo-confrontos.algoritmos.js'
import {
  caminhoMaisLongoComLimite,
  caminhoTemporalMaisLongo,
  ciclosJohnson,
  componentesFortementeConexas,
  conectividadeDeVertices,
  conectividadeNaoDirigida,
  pontosDeArticulacao,
  resumoConectividade,
} from '../../src/modules/grafo-confrontos/grafo-confrontos.conectividade.js'

// Aresta { vencedorId: 'A', perdedorId: 'B' } = "A venceu B no saldo", desenhada A → B.
const aresta = (vencedorId: string, perdedorId: string): ConfrontoAgregado => ({ vencedorId, perdedorId, peso: 1 })
const ciclo = (ids: string[]) => ids.map((id, i) => aresta(id, ids[(i + 1) % ids.length]))

// ─── Força bruta (só para grafos pequenos), para conferir os algoritmos ──────

function alcanca(vertices: string[], arestas: ConfrontoAgregado[], removidos: Set<string>, de: string): Set<string> {
  const vis = new Set([de])
  const fila = [de]
  while (fila.length) {
    const u = fila.pop()!
    for (const a of arestas) {
      if (a.vencedorId === u && !removidos.has(a.perdedorId) && !vis.has(a.perdedorId)) {
        vis.add(a.perdedorId); fila.push(a.perdedorId)
      }
    }
  }
  return vis
}

function fortementeConexoBruto(vertices: string[], arestas: ConfrontoAgregado[], removidos: Set<string>) {
  const resto = vertices.filter(v => !removidos.has(v))
  if (resto.length <= 1) return true
  return resto.every(v => alcanca(vertices, arestas, removidos, v).size === resto.length)
}

function kappaBruto(vertices: string[], arestas: ConfrontoAgregado[]): number {
  const n = vertices.length
  for (let k = 0; k < n - 1; k++) {
    // todos os subconjuntos de tamanho k
    const escolher = (inicio: number, atual: string[]): boolean => {
      if (atual.length === k) return !fortementeConexoBruto(vertices, arestas, new Set(atual))
      for (let i = inicio; i < n; i++) if (escolher(i + 1, [...atual, vertices[i]])) return true
      return false
    }
    if (escolher(0, [])) return k
  }
  return n - 1
}

function caminhoMaisLongoBruto(vertices: string[], arestas: ConfrontoAgregado[]): number {
  let melhor = 0
  const dfs = (v: string, vis: Set<string>) => {
    melhor = Math.max(melhor, vis.size)
    for (const a of arestas) if (a.vencedorId === v && !vis.has(a.perdedorId)) {
      vis.add(a.perdedorId); dfs(a.perdedorId, vis); vis.delete(a.perdedorId)
    }
  }
  for (const v of vertices) dfs(v, new Set([v]))
  return arestas.length === 0 ? 0 : melhor
}

function contarCiclosBruto(vertices: string[], arestas: ConfrontoAgregado[], minimo: number): number {
  // Conta ciclos simples pelo menor vértice (índice) do ciclo.
  const idx = new Map(vertices.map((v, i) => [v, i]))
  let total = 0
  vertices.forEach((s, is) => {
    const dfs = (v: string, vis: Set<string>) => {
      for (const a of arestas) {
        if (a.vencedorId !== v) continue
        const w = a.perdedorId
        if (w === s && vis.size >= minimo) total++
        else if (!vis.has(w) && idx.get(w)! > is) { vis.add(w); dfs(w, vis); vis.delete(w) }
      }
    }
    dfs(s, new Set([s]))
  })
  return total
}

/** Grafo aleatório reprodutível com no máximo uma aresta por par (como o do saldo). */
function grafoAleatorio(n: number, p: number, semente: number) {
  let a = semente
  const rand = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648 }
  const vertices = Array.from({ length: n }, (_, i) => `u${i}`)
  const arestas: ConfrontoAgregado[] = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (rand() < p) arestas.push(rand() < 0.5 ? aresta(vertices[i], vertices[j]) : aresta(vertices[j], vertices[i]))
  }
  return { vertices, arestas }
}

// ─── Componentes fortemente conexas ─────────────────────────────────────────

describe('Componentes fortemente conexas (Tarjan)', () => {
  it('separa dois ciclos ligados por uma aresta só de ida', () => {
    // A → B → C → A  e  D → E → D, com C → D: de D não se volta para C.
    const arestas = [...ciclo(['A', 'B', 'C']), ...ciclo(['D', 'E']), aresta('C', 'D')]
    expect(componentesFortementeConexas(['A', 'B', 'C', 'D', 'E'], arestas)).toEqual([['A', 'B', 'C'], ['D', 'E']])
  })

  it('num ranking transitivo, cada participante é a própria componente', () => {
    const arestas = [aresta('A', 'B'), aresta('B', 'C'), aresta('A', 'C')]
    expect(componentesFortementeConexas(['A', 'B', 'C'], arestas)).toEqual([['A'], ['B'], ['C']])
  })

  it('classifica quem está acima e abaixo da maior componente', () => {
    // T vence todos do ciclo; o ciclo vence F; X não tem aresta.
    const arestas = [...ciclo(['A', 'B', 'C']), aresta('T', 'A'), aresta('C', 'F')]
    const r = resumoConectividade(['A', 'B', 'C', 'T', 'F', 'X'], arestas)
    expect(r.maior.tamanho).toBe(3)
    expect(r.acima).toEqual(['T'])
    expect(r.abaixo).toEqual(['F'])
    expect(r.separados).toEqual(['X'])
  })
})

// ─── Conectividade κ ────────────────────────────────────────────────────────

describe('Conectividade por vértices (κ) do grafo dirigido', () => {
  it('é 0 quando o grafo não é fortemente conexo', () => {
    const r = conectividadeDeVertices(['A', 'B', 'C'], [aresta('A', 'B'), aresta('B', 'C')])
    expect(r.kappa).toBe(0)
    expect(r.fortementeConexo).toBe(false)
  })

  it('é 1 num ciclo dirigido, e o corte separa o par indicado', () => {
    const vertices = ['A', 'B', 'C', 'D']
    const arestas = ciclo(vertices)
    const r = conectividadeDeVertices(vertices, arestas)
    expect(r.kappa).toBe(1)
    expect(r.corteMinimo).toHaveLength(1)
    const removidos = new Set(r.corteMinimo)
    expect(alcanca(vertices, arestas, removidos, r.par!.de).has(r.par!.para)).toBe(false)
  })

  it('dois ciclos que compartilham um participante têm κ = 1', () => {
    // A → B → C → A e C → D → E → C. Tirar C separa os ciclos; tirar B também
    // (A fica sem saída). Qualquer corte de 1 vértice é válido: conferimos que separa.
    const vertices = ['A', 'B', 'C', 'D', 'E']
    const arestas = [...ciclo(['A', 'B', 'C']), ...ciclo(['C', 'D', 'E'])]
    const r = conectividadeDeVertices(vertices, arestas)
    expect(r.kappa).toBe(1)
    expect(alcanca(vertices, arestas, new Set(r.corteMinimo), r.par!.de).has(r.par!.para)).toBe(false)
  })

  it('confere com a força bruta em grafos aleatórios pequenos', () => {
    for (let semente = 1; semente <= 40; semente++) {
      const { vertices, arestas } = grafoAleatorio(7, 0.9, semente)
      const r = conectividadeDeVertices(vertices, arestas)
      expect(r.kappa, `semente ${semente}`).toBe(kappaBruto(vertices, arestas))
      if (r.kappa > 0) {
        // o corte devolvido de fato separa o par devolvido
        expect(alcanca(vertices, arestas, new Set(r.corteMinimo), r.par!.de).has(r.par!.para)).toBe(false)
        expect(r.corteMinimo).toHaveLength(r.kappa)
      }
    }
  })
})

describe('Versões não dirigidas (só para comparação)', () => {
  it('um caminho tem κ = 1 e os vértices internos são articulações', () => {
    const vertices = ['A', 'B', 'C', 'D']
    const arestas = [aresta('A', 'B'), aresta('C', 'B'), aresta('C', 'D')]
    expect(conectividadeNaoDirigida(vertices, arestas).kappa).toBe(1)
    expect(pontosDeArticulacao(vertices, arestas)).toEqual(['B', 'C'])
  })

  it('um ciclo não tem articulação (é 2-conexo)', () => {
    const vertices = ['A', 'B', 'C', 'D']
    expect(pontosDeArticulacao(vertices, ciclo(vertices))).toEqual([])
    expect(conectividadeNaoDirigida(vertices, ciclo(vertices)).kappa).toBe(2)
  })
})

// ─── Johnson ────────────────────────────────────────────────────────────────

describe('Ciclos elementares (Johnson)', () => {
  it('conta os ciclos de um torneio de 4 vértices por tamanho', () => {
    // A→B, B→C, C→A, A→D, B→D, D→C. Ciclos à mão: A→B→C→A, A→D→C→A e A→B→D→C→A.
    const vertices = ['A', 'B', 'C', 'D']
    const arestas = [aresta('A', 'B'), aresta('B', 'C'), aresta('C', 'A'), aresta('A', 'D'), aresta('B', 'D'), aresta('D', 'C')]
    const r = ciclosJohnson(vertices, arestas)
    expect(r.completou).toBe(true)
    expect(r.total).toBe(3)
    expect(r.contagemPorTamanho).toEqual({ 3: 2, 4: 1 })
    expect(r.total).toBe(contarCiclosBruto(vertices, arestas, 3))
  })

  it('ignora triângulos quando tamanhoMinimo = 4', () => {
    const r = ciclosJohnson(['A', 'B', 'C'], ciclo(['A', 'B', 'C']), { tamanhoMinimo: 4 })
    expect(r.total).toBe(0)
  })

  it('confere com a força bruta em grafos aleatórios pequenos', () => {
    for (let semente = 1; semente <= 30; semente++) {
      const { vertices, arestas } = grafoAleatorio(7, 0.8, semente)
      expect(ciclosJohnson(vertices, arestas).total, `semente ${semente}`).toBe(contarCiclosBruto(vertices, arestas, 3))
    }
  })

  it('para no limite de ciclos e avisa que não completou', () => {
    const { vertices, arestas } = grafoAleatorio(12, 1, 3)
    const r = ciclosJohnson(vertices, arestas, { maxCiclos: 5 })
    expect(r.total).toBe(5)
    expect(r.completou).toBe(false)
  })
})

// ─── Caminho mais longo com limite superior ────────────────────────────────

describe('Caminho mais longo com limite superior', () => {
  it('num torneio transitivo, acha o caminho hamiltoniano e prova o ótimo', () => {
    const vertices = ['A', 'B', 'C', 'D']
    const arestas = [aresta('A', 'B'), aresta('A', 'C'), aresta('A', 'D'), aresta('B', 'C'), aresta('B', 'D'), aresta('C', 'D')]
    const r = caminhoMaisLongoComLimite(vertices, arestas)
    expect(r.caminhoIds).toEqual(['A', 'B', 'C', 'D'])
    expect(r.limiteSuperior).toBe(4)
    expect(r.otimoProvado).toBe(true)
  })

  it('o limite soma as componentes ao longo do grafo condensado', () => {
    // Componente {A,B,C} → componente {D,E}, mais um vértice solto F ← A.
    const arestas = [...ciclo(['A', 'B', 'C']), ...ciclo(['D', 'E']), aresta('C', 'D'), aresta('A', 'F')]
    const r = caminhoMaisLongoComLimite(['A', 'B', 'C', 'D', 'E', 'F'], arestas)
    expect(r.limiteSuperior).toBe(5)
    expect(r.caminhoIds).toHaveLength(5)
    expect(r.otimoProvado).toBe(true)
  })

  it('devolve sempre um caminho válido, igual ao ótimo da força bruta em grafos pequenos', () => {
    for (let semente = 1; semente <= 30; semente++) {
      const { vertices, arestas } = grafoAleatorio(8, 0.6, semente)
      const r = caminhoMaisLongoComLimite(vertices, arestas, 2_000)
      const existe = new Set(arestas.map(a => `${a.vencedorId}>${a.perdedorId}`))
      for (let i = 0; i + 1 < r.caminhoIds.length; i++) {
        expect(existe.has(`${r.caminhoIds[i]}>${r.caminhoIds[i + 1]}`)).toBe(true)
      }
      expect(new Set(r.caminhoIds).size).toBe(r.caminhoIds.length)
      expect(r.otimoProvado).toBe(true)
      expect(r.caminhoIds.length, `semente ${semente}`).toBe(caminhoMaisLongoBruto(vertices, arestas))
      expect(r.limiteSuperior).toBeGreaterThanOrEqual(r.caminhoIds.length)
    }
  })

  it('grafo sem arestas: caminho vazio', () => {
    const r = caminhoMaisLongoComLimite(['A', 'B'], [])
    expect(r.caminhoIds).toEqual([])
    expect(r.otimoProvado).toBe(true)
  })
})

// ─── Caminho temporal ──────────────────────────────────────────────────────

describe('Caminho temporal mais longo (programação dinâmica)', () => {
  const t = (vencedorId: string, perdedorId: string, instante: number) => ({ vencedorId, perdedorId, instante })

  it('encadeia vitórias só com o tempo avançando', () => {
    // A venceu B em 1, B venceu C em 2, C venceu D em 3: 3 elos.
    // C venceu A em 1 não ajuda: antes de A vencer B não há como chegar a C.
    const r = caminhoTemporalMaisLongo([t('A', 'B', 1), t('B', 'C', 2), t('C', 'D', 3), t('C', 'A', 1)])
    expect(r.caminhoIds).toEqual(['A', 'B', 'C', 'D'])
    expect(r.instantes).toEqual([1, 2, 3])
    expect(r.elos).toBe(3)
    expect(r.maximoPossivel).toBe(3)
    expect(r.saturou).toBe(true)
  })

  it('não encadeia confrontos do mesmo instante', () => {
    const r = caminhoTemporalMaisLongo([t('A', 'B', 1), t('B', 'C', 1)])
    expect(r.elos).toBe(1)
  })

  it('permite repetir participante (é um passeio no tempo)', () => {
    const r = caminhoTemporalMaisLongo([t('A', 'B', 1), t('B', 'A', 2), t('A', 'B', 3)])
    expect(r.caminhoIds).toEqual(['A', 'B', 'A', 'B'])
    expect(r.participantesDistintos).toBe(2)
  })

  it('não satura quando a cadeia quebra', () => {
    const r = caminhoTemporalMaisLongo([t('A', 'B', 1), t('C', 'D', 2)])
    expect(r.elos).toBe(1)
    expect(r.saturou).toBe(false)
  })
})
