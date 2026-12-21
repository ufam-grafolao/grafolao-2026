import { describe, expect, it } from 'vitest'
import {
  construirGrafoSimilaridade,
  pesosNormalizados,
  quaseCliqueMaxima,
} from '../../src/modules/panelinhas/panelinhas.algoritmos.js'

// Mudanças pedidas pela orientadora em 26/11/2026: piso do limiar (tira o pico falso
// das primeiras rodadas), peso normalizado (tira o viés de quem palpitou mais) e
// quase-cliques (k-plex: cada membro pode não estar ligado a até `faltas` outros).
const acerto = (usuarioId: string, jogoId: string) => ({ usuarioId, jogoId, status: 'ACERTO_VENCEDOR' })
const erro = (usuarioId: string, jogoId: string) => ({ usuarioId, jogoId, status: 'ERRO' })
const aresta = (a: string, b: string) => ({ a, b })

/** Todas as arestas entre `ids`, menos as de `sem`. */
function completoMenos(ids: string[], sem: [string, string][] = []) {
  const fora = new Set(sem.map(([a, b]) => [a, b].sort().join('|')))
  const arestas = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (!fora.has([ids[i], ids[j]].sort().join('|'))) arestas.push(aresta(ids[i], ids[j]))
    }
  }
  return arestas
}

describe('Piso do limiar (peso por contagem)', () => {
  // Um único jogo em que user1, user2 e user3 acertaram: todos os pesos valem 1,
  // o percentil dá 1 e, sem piso, os três viram uma panela. É o caso do Matchday 3.
  const palpites = [acerto('user1', 'j1'), acerto('user2', 'j1'), acerto('user3', 'j1')]
  const ids = ['user1', 'user2', 'user3']

  it('sem piso, um acerto em comum já liga o par', () => {
    const g = construirGrafoSimilaridade(ids, palpites, 90)
    expect(g.limiar).toBe(1)
    expect(g.arestas).toHaveLength(3)
  })

  it('com piso 3, o limiar sobe e o par não se liga', () => {
    const g = construirGrafoSimilaridade(ids, palpites, 90, { limiarMinimo: 3 })
    expect(g.limiarPercentil).toBe(1)
    expect(g.limiar).toBe(3)
    expect(g.arestas).toHaveLength(0)
  })

  it('o piso não altera nada quando o percentil já é maior', () => {
    const muitos = ['j1', 'j2', 'j3', 'j4'].flatMap(j => [acerto('user1', j), acerto('user2', j)])
    const g = construirGrafoSimilaridade(['user1', 'user2'], muitos, 90, { limiarMinimo: 3 })
    expect(g.limiar).toBe(4)
    expect(g.arestas).toEqual([{ a: 'user1', b: 'user2', peso: 4 }])
  })
})

describe('Peso normalizado', () => {
  it('divide os acertos em comum pelos jogos que os dois palpitaram', () => {
    // user1 e user2 palpitaram 4 jogos juntos e acertaram 2 juntos: 2/4 = 0,5.
    const palpites = [
      acerto('user1', 'j1'), acerto('user2', 'j1'),
      acerto('user1', 'j2'), acerto('user2', 'j2'),
      acerto('user1', 'j3'), erro('user2', 'j3'),
      erro('user1', 'j4'), erro('user2', 'j4'),
    ]
    expect(pesosNormalizados(palpites, {}, 1)).toEqual(new Map([['user1|user2', 0.5]]))
  })

  it('não favorece quem palpitou mais', () => {
    // user1 e user2 palpitaram 10 jogos juntos e acertaram todos (contagem 10, taxa 1).
    // user3 e user4 palpitaram 3 jogos juntos e acertaram todos (contagem 3, taxa 1).
    const dez = Array.from({ length: 10 }, (_, i) => `j${i}`)
    const palpites = [
      ...dez.flatMap(j => [acerto('user1', j), acerto('user2', j)]),
      ...dez.slice(0, 3).flatMap(j => [acerto('user3', j), acerto('user4', j)]),
    ]
    const pesos = pesosNormalizados(palpites, {}, 1)
    expect(pesos.get('user1|user2')).toBe(1)
    expect(pesos.get('user3|user4')).toBe(1)
  })

  it('ignora pares com poucos jogos palpitados em comum', () => {
    const palpites = [acerto('user1', 'j1'), acerto('user2', 'j1')]
    expect(pesosNormalizados(palpites, {}, 2).size).toBe(0)
    expect(pesosNormalizados(palpites, {}, 1).get('user1|user2')).toBe(1)
  })

  it('o jogo excluído como "óbvio" sai também do denominador', () => {
    // j1: os 2 acertam (100% > 80%, sai). j2: user1 acerta e user2 erra (50%, fica).
    const palpites = [acerto('user1', 'j1'), acerto('user2', 'j1'), acerto('user1', 'j2'), erro('user2', 'j2'),
      acerto('user1', 'j3'), acerto('user2', 'j3'), erro('user3', 'j3')]
    // Sem filtro: 2 acertos em comum (j1, j3) em 3 jogos.
    expect(pesosNormalizados(palpites, {}, 1).get('user1|user2')).toBeCloseTo(2 / 3)
    // Com filtro de 80%: j1 sai; sobra 1 acerto em comum (j3) em 2 jogos (j2, j3).
    expect(pesosNormalizados(palpites, { excluirAcimaDe: 0.8 }, 1).get('user1|user2')).toBe(0.5)
  })

  it('construirGrafoSimilaridade usa o peso normalizado e não aplica o piso', () => {
    const palpites = [acerto('user1', 'j1'), acerto('user2', 'j1')]
    const g = construirGrafoSimilaridade(['user1', 'user2'], palpites, 90, {
      peso: 'normalizado', limiarMinimo: 3, minJogosEmComum: 1,
    })
    expect(g.peso).toBe('normalizado')
    expect(g.limiar).toBe(1)
    expect(g.arestas).toEqual([{ a: 'user1', b: 'user2', peso: 1 }])
  })
})

describe('Quase-clique máxima (k-plex)', () => {
  it('com 0 faltas é a clique máxima', () => {
    const ids = ['user1', 'user2', 'user3', 'user4']
    const r = quaseCliqueMaxima(ids, completoMenos(ids, [['user1', 'user4']]), 0)
    expect(r.membros).toHaveLength(3)
    expect(r.ligacoesFaltando).toBe(0)
    expect(r.completou).toBe(true)
  })

  it('com 1 falta, um K5 sem uma aresta vira um grupo só', () => {
    // As cliques maximais são {1,2,3,4} e {2,3,4,5}: duas "panelas" quase iguais.
    // Com 1 falta por pessoa, os 5 formam uma quase-clique.
    const ids = ['user1', 'user2', 'user3', 'user4', 'user5']
    const r = quaseCliqueMaxima(ids, completoMenos(ids, [['user1', 'user5']]), 1)
    expect(r.membros).toEqual(ids)
    expect(r.ligacoesFaltando).toBe(1)
  })

  it('não aceita alguém com mais faltas que o permitido', () => {
    // user1 não conhece user4 nem user5: com 1 falta, não entra junto dos dois.
    const ids = ['user1', 'user2', 'user3', 'user4', 'user5']
    const r = quaseCliqueMaxima(ids, completoMenos(ids, [['user1', 'user4'], ['user1', 'user5']]), 1)
    expect(r.membros).toHaveLength(4)
    for (const v of r.membros) {
      const faltas = r.membros.filter(u => u !== v && [['user1', 'user4'], ['user1', 'user5']]
        .some(([a, b]) => (a === u && b === v) || (a === v && b === u))).length
      expect(faltas).toBeLessThanOrEqual(1)
    }
  })

  it('o ciclo de 5 é um 3-plex de 5 (cada um não conhece 2)', () => {
    const ids = ['user1', 'user2', 'user3', 'user4', 'user5']
    const ciclo = [aresta('user1', 'user2'), aresta('user2', 'user3'), aresta('user3', 'user4'),
      aresta('user4', 'user5'), aresta('user5', 'user1')]
    expect(quaseCliqueMaxima(ids, ciclo, 1).membros).toHaveLength(3)
    expect(quaseCliqueMaxima(ids, ciclo, 2).membros).toHaveLength(5)
  })

  it('sem ligações não há quase-clique (dois isolados não são panela)', () => {
    expect(quaseCliqueMaxima(['user1', 'user2', 'user3'], [], 1).membros).toEqual([])
  })

  it('grafo vazio devolve grupo vazio', () => {
    expect(quaseCliqueMaxima([], [], 1)).toMatchObject({ membros: [], ligacoesFaltando: 0, completou: true })
  })
})
