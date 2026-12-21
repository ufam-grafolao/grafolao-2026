# Grafo de Confrontos: conectividade, ciclos (Johnson) e caminho mais longo

Fonte: `data/*.csv` (exportação de produção de 2026-08-14). Gerado por `analise/confrontos-conectividade.ts` em 2026-12-10.

- Grafo da API (base B de `confrontos-ausencia.md`): 104 jogos encerrados, com a regra da ausência. Os ids são pseudônimos.
- Rodadas com jogo encerrado: 23. Horários de jogo distintos: 92.
- Orçamentos: Johnson 30 s; caminho mais longo 10 s.

## Completo: |V| = 198, |E| = 16.433, densidade 42,13%

Pares com saldo ≠ 0 (aresta em algum sentido): 84,26%. Com 100% o grafo seria um torneio.

### Conectividade

κ dirigido: calculado na maior componente fortemente conexa (137 participantes), porque o grafo inteiro não é fortemente conexo (κ = 0 trivialmente). κ não dirigido: no grafo inteiro.

| Métrica | Dirigido (padrão) | Não dirigido (comparação) |
|---|---|---|
| Componentes | 62 fortemente conexas (maior: 137; 61 de 1 vértice) | 3 conexas (maior: 196) |
| κ (conectividade por vértices) | 1 | 0 |
| Grau mínimo (limite superior de κ) | 1 (menor grau de entrada ou saída) | 0 |
| Corte mínimo | user15 | — |
| Par separado pelo corte | user57 deixa de alcançar user121 | — |
| Pontos de articulação | (não se aplica) | nenhum |
| Tempo | 55 ms | 10 ms |

Fora da maior componente: **acima** (vencem o grupo principal no saldo, sem cadeia de volta): user1, user46. **Abaixo**: 57 participantes. **Sem relação**: user197, user198.

Posição no ranking de pontos (dentro do recorte): acima → 1, 3; abaixo → 57 participantes, mediana 160.

### Ciclos elementares (Johnson), ≥ 4 participantes

- Ciclos enumerados: 25.359.540 em 30.0 s. Completou: **não**.
- Maior ciclo achado: 91 participantes.
- Por tamanho: 43: 1; 50: 1; 51: 1; 64: 2; 65: 12; 66: 61; 67: 206; 68: 579; 69: 1.559; 70: 4.262; 71: 11.058; 72: 25.507; ….

### Caminho mais longo (sem tempo)

| Algoritmo | Tamanho (participantes) | Limite superior (PD no grafo condensado) | Ótimo provado | Tempo |
|---|---|---|---|---|
| Busca atual (backtracking, ordem por id) | 47 | — | não | 10.0 s |
| Inserção + backtracking, com limite superior | 138 | 142 | não | 10001 ms |

### Caminho temporal mais longo (programação dinâmica)

| Critério de tempo | Elos | Máximo possível | Saturou | Participantes distintos na corrente |
|---|---|---|---|---|
| por jogo (horário de início) | 91 | 91 | **sim** | 40 (terminam a ≤ 1 elo do máximo: 189 de 196) |
| por rodada | 23 | 23 | **sim** | 15 (terminam a ≤ 1 elo do máximo: 189 de 196) |

### Evolução por rodada (grafo acumulado, dirigido)

| Até a rodada | \|E\| | Componentes f. conexas | Maior | κ da maior | Corte mínimo | Acima / abaixo |
|---|---|---|---|---|---|---|
| Matchday 1 | 9 | 5 | 1 | 0 | — | 4 / 0 |
| Matchday 2 | 121 | 19 | 1 | 0 | — | 12 / 0 |
| Matchday 3 | 2.554 | 67 | 18 | 1 | user47 | 15 / 51 |
| Matchday 4 | 3.221 | 62 | 35 | 1 | user5 | 1 / 60 |
| Matchday 5 | 4.202 | 90 | 15 | 1 | user29 | 16 / 76 |
| Matchday 6 | 5.355 | 56 | 64 | 1 | user6 | 0 / 55 |
| Matchday 7 | 6.824 | 78 | 56 | 1 | user125 | 1 / 76 |
| Matchday 8 | 7.802 | 82 | 61 | 1 | user125 | 3 / 78 |
| Matchday 9 | 11.543 | 52 | 117 | 1 | user125 | 0 / 51 |
| Matchday 10 | 12.725 | 55 | 120 | 1 | user15 | 3 / 51 |
| Matchday 11 | 12.924 | 52 | 124 | 1 | user1 | 0 / 51 |
| Matchday 12 | 13.333 | 53 | 125 | 1 | user12 | 1 / 51 |
| Matchday 13 | 13.376 | 53 | 125 | 1 | user1 | 1 / 51 |
| Matchday 14 | 14.374 | 55 | 130 | 1 | user1 | 2 / 52 |
| Matchday 15 | 14.642 | 54 | 69 | 1 | user123 | 64 / 52 |
| Matchday 16 | 14.679 | 55 | 131 | 1 | user36 | 2 / 52 |
| Matchday 17 | 14.697 | 56 | 68 | 1 | user123 | 65 / 52 |
| Round of 32 | 15.335 | 58 | 133 | 1 | user157 | 2 / 55 |
| Round of 16 | 16.195 | 58 | 137 | 1 | user15 | 1 / 56 |
| Quarter-final | 16.215 | 61 | 134 | 1 | user15 | 4 / 56 |
| Semi-final | 16.423 | 60 | 137 | 1 | user15 | 2 / 57 |
| Match for third place | 16.433 | 60 | 137 | 1 | user15 | 2 / 57 |
| Final | 16.433 | 60 | 137 | 1 | user15 | 2 / 57 |

## Núcleo ≥10: |V| = 72, |E| = 2.528, densidade 49,45%

Pares com saldo ≠ 0 (aresta em algum sentido): 98,90%. Com 100% o grafo seria um torneio.

### Conectividade

κ dirigido: calculado na maior componente fortemente conexa (61 participantes), porque o grafo inteiro não é fortemente conexo (κ = 0 trivialmente). κ não dirigido: no grafo inteiro.

| Métrica | Dirigido (padrão) | Não dirigido (comparação) |
|---|---|---|
| Componentes | 10 fortemente conexas (maior: 61; 8 de 1 vértice) | 1 conexas (maior: 72) |
| κ (conectividade por vértices) | 1 | 67 |
| Grau mínimo (limite superior de κ) | 1 (menor grau de entrada ou saída) | 67 |
| Corte mínimo | user5 | user1, user10, user104, user106, user11, user111, user112, user113, user117, user118, user119, user12, user121, user124, user125, user126, user128, user13, user134, user135, user136, user14, user144, user145, user146, user148, user155, user156, user157, user16, user162, user165, user168, user17, user176, user177, user183, user184, user2, user21, user26, user28, user29, user3, user35, user36, user38, user4, user40, user43, user46, user5, user52, user54, user61, user64, user68, user75, user76, user77, user8, user83, user89, user9, user90, user91, user99 |
| Par separado pelo corte | user6 deixa de alcançar user121 | user160 e user6 |
| Pontos de articulação | (não se aplica) | nenhum |
| Tempo | 2 ms | 138 ms |

Fora da maior componente: **acima** (vencem o grupo principal no saldo, sem cadeia de volta): user1, user46. **Abaixo**: user10, user21, user38, user64, user68, user90, user104, user106, user118. **Sem relação**: ninguém.

Posição no ranking de pontos (dentro do recorte): acima → 1, 3; abaixo → 61, 63, 66, 67, 68, 69, 70, 71, 72.

### Ciclos elementares (Johnson), ≥ 4 participantes

- Ciclos enumerados: 133.365.919 em 30.0 s. Completou: **não**.
- Maior ciclo achado: 56 participantes.
- Por tamanho: 6: 1; 7: 1; 9: 2; 10: 4; 11: 10; 12: 14; 13: 14; 14: 15; 15: 21; 16: 32; 17: 57; 18: 112; ….

### Caminho mais longo (sem tempo)

| Algoritmo | Tamanho (participantes) | Limite superior (PD no grafo condensado) | Ótimo provado | Tempo |
|---|---|---|---|---|
| Busca atual (backtracking, ordem por id) | 51 | — | não | 10.0 s |
| Inserção + backtracking, com limite superior | 70 | 70 | **sim** | 0 ms |

### Caminho temporal mais longo (programação dinâmica)

| Critério de tempo | Elos | Máximo possível | Saturou | Participantes distintos na corrente |
|---|---|---|---|---|
| por jogo (horário de início) | 90 | 91 | não | 37 (terminam a ≤ 1 elo do máximo: 61 de 72) |
| por rodada | 23 | 23 | **sim** | 15 (terminam a ≤ 1 elo do máximo: 65 de 72) |

### Evolução por rodada (grafo acumulado, dirigido)

| Até a rodada | \|E\| | Componentes f. conexas | Maior | κ da maior | Corte mínimo | Acima / abaixo |
|---|---|---|---|---|---|---|
| Matchday 1 | 9 | 5 | 1 | 0 | — | 4 / 0 |
| Matchday 2 | 74 | 15 | 1 | 0 | — | 12 / 0 |
| Matchday 3 | 454 | 30 | 5 | 1 | user5 | 11 / 18 |
| Matchday 4 | 564 | 32 | 4 | 1 | user1 | 1 / 32 |
| Matchday 5 | 680 | 35 | 4 | 1 | user106 | 3 / 33 |
| Matchday 6 | 931 | 9 | 38 | 1 | user6 | 0 / 8 |
| Matchday 7 | 1.215 | 11 | 42 | 1 | user125 | 0 / 10 |
| Matchday 8 | 1.451 | 11 | 47 | 1 | user125 | 2 / 8 |
| Matchday 9 | 2.011 | 4 | 65 | 1 | user125 | 0 / 3 |
| Matchday 10 | 2.114 | 11 | 51 | 2 | user111, user129 | 3 / 14 |
| Matchday 11 | 2.159 | 5 | 54 | 1 | user1 | 0 / 14 |
| Matchday 12 | 2.293 | 6 | 65 | 1 | user12 | 1 / 4 |
| Matchday 13 | 2.317 | 6 | 65 | 1 | user1 | 1 / 4 |
| Matchday 14 | 2.432 | 8 | 59 | 1 | user1 | 2 / 11 |
| Matchday 15 | 2.476 | 7 | 61 | 1 | user134 | 0 / 11 |
| Matchday 16 | 2.490 | 11 | 53 | 1 | user36 | 2 / 17 |
| Matchday 17 | 2.498 | 13 | 51 | 1 | user176 | 2 / 19 |
| Round of 32 | 2.519 | 17 | 43 | 1 | user157 | 2 / 27 |
| Round of 16 | 2.513 | 9 | 62 | 1 | user176 | 1 / 9 |
| Quarter-final | 2.524 | 12 | 59 | 1 | user157 | 4 / 9 |
| Semi-final | 2.524 | 10 | 61 | 1 | user5 | 2 / 9 |
| Match for third place | 2.529 | 10 | 61 | 1 | user5 | 2 / 9 |
| Final | 2.528 | 10 | 61 | 1 | user5 | 2 / 9 |

