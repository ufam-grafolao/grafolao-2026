import { useState, useRef, useEffect } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { GrafoCanvas, type GrafoCanvasHandle } from '@/components/grafo-confrontos/grafo-canvas'
import { DetalheParticipante, ListaTop } from '@/components/grafo-confrontos/painel-participante'
import { BuscaParticipante } from '@/components/grafo-confrontos/busca-participante'
import { SecaoConectividade } from '@/components/grafo-confrontos/secao-conectividade'
import { SecaoCaminhoMaisLongo, SecaoCaminhoTemporal } from '@/components/grafo-confrontos/secao-caminhos'
import { PainelGrafo } from '@/components/grafo/painel-grafo'
import { GradeMetricas } from '@/components/grafo/cartao-metrica'
import { ControleSegmentado } from '@/components/grafo/controle-segmentado'
import { GavetaDetalhes } from '@/components/grafo/gaveta-detalhes'
import { LimiteDeErroGrafo, PainelCarregando, PainelVazio } from '@/components/grafo/estados-grafo'
import { movimentoReduzido } from '@/lib/grafo-visual'
import { useIsMobile } from '@/hooks/use-mobile'
import { useGrafoConfrontos, useConectividadeConfrontos } from '@/hooks/use-grafo-confrontos'
import type { NoGrafo } from '@/types/grafo-confrontos'

const ALTURA_PAINEL = 'h-[27rem] sm:h-[clamp(26rem,66vh,42rem)]'

export default function GrafoConfrontosPage() {
  const [minPalpites, setMinPalpites] = useState(10)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[60ch]">
          <h1 className="text-5xl leading-[0.95] sm:text-6xl">Grafo de Confrontos</h1>
          <p className="mt-2 text-muted-foreground">
            Cada seta liga quem levou a melhor no saldo de confrontos diretos a quem ficou atrás.
          </p>
        </div>
        <ControleSegmentado
          rotulo="Recorte do grafo"
          valor={minPalpites}
          onChange={setMinPalpites}
          opcoes={[
            { valor: 10, rotulo: 'Núcleo ativo', detalhe: '10 palpites ou mais' },
            { valor: 0, rotulo: 'Grafo completo', detalhe: 'todos os participantes' },
          ]}
        />
      </header>

      {/* Uma falha da API aparece aqui dentro; cabeçalho e navegação continuam na tela */}
      <LimiteDeErroGrafo key={minPalpites} titulo="Não foi possível carregar o grafo">
        <ConteudoGrafo minPalpites={minPalpites} onVerCompleto={() => setMinPalpites(0)} />
      </LimiteDeErroGrafo>
    </div>
  )
}

function ConteudoGrafo({ minPalpites, onVerCompleto }: { minPalpites: number; onVerCompleto: () => void }) {
  const [noSelecionado, setNoSelecionado] = useState<NoGrafo | null>(null)
  const canvasRef = useRef<GrafoCanvasHandle>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  const isMobile = useIsMobile()

  const grafoQuery = useGrafoConfrontos(minPalpites)
  const conectividadeQuery = useConectividadeConfrontos(minPalpites)

  const nos = grafoQuery.data?.nos ?? []
  const arestas = grafoQuery.data?.arestas ?? []
  const densidade =
    nos.length > 1 ? ((arestas.length / (nos.length * (nos.length - 1))) * 100).toFixed(1) + '%' : '—'
  const vazio = !grafoQuery.isLoading && nos.length === 0

  const selecionarEFocar = (no: NoGrafo) => {
    setNoSelecionado(no)
    canvasRef.current?.focar(no.id)
  }

  // As listas de conectividade trazem nomes: localiza o nó e rola até o grafo.
  const focarPorNome = (nome: string) => {
    const no = nos.find((n) => n.nome === nome)
    if (!no) return
    selecionarEFocar(no)
    painelRef.current?.scrollIntoView({ block: 'start', behavior: movimentoReduzido() ? 'auto' : 'smooth' })
  }

  // No celular a gaveta ocupa a metade de baixo: traz o painel para o topo para o foco continuar à vista
  useEffect(() => {
    if (isMobile && noSelecionado) {
      painelRef.current?.scrollIntoView({ block: 'start', behavior: movimentoReduzido() ? 'auto' : 'smooth' })
    }
  }, [isMobile, noSelecionado])

  return (
    <div className="flex flex-col gap-6">
      <GradeMetricas
        metricas={[
          { rotulo: 'Participantes', valor: grafoQuery.isLoading ? null : nos.length.toLocaleString('pt-BR'), explicacao: 'Cada pessoa no recorte é um nó.' },
          { rotulo: 'Confrontos', valor: grafoQuery.isLoading ? null : arestas.length.toLocaleString('pt-BR'), explicacao: 'Pares em que alguém tem saldo positivo sobre o outro.' },
          { rotulo: 'Densidade', valor: grafoQuery.isLoading ? null : densidade.replace('.', ','), explicacao: 'Parte das ligações possíveis que existe de fato.' },
          { rotulo: 'Bloco principal', valor: conectividadeQuery.isLoading ? null : (conectividadeQuery.data?.maiorComponente.tamanho.toLocaleString('pt-BR') ?? '—'), explicacao: 'Maior grupo em que todos se vencem em ciclo.' },
        ]}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <BuscaParticipante nos={nos} onEscolher={selecionarEFocar} />
        <p className="hidden text-sm text-muted-foreground md:block">Arraste para mover o grafo e role para aproximar.</p>
      </div>

      <div className="-mt-2 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PainelGrafo ref={painelRef} className={`scroll-mt-2 ${ALTURA_PAINEL}`}>
          {grafoQuery.isLoading ? (
            <PainelCarregando mensagem="Montando o grafo de confrontos…" />
          ) : vazio ? (
            <PainelVazio
              titulo="Nenhum confronto neste recorte"
              descricao="Uma seta aparece quando, nos jogos que os dois palpitaram, um participante fez mais pontos que o outro mais vezes do que o contrário."
              acao={minPalpites > 0 ? { rotulo: 'Ver o grafo completo', onClick: onVerCompleto } : undefined}
            />
          ) : (
            <GrafoCanvas
              ref={canvasRef}
              nos={nos}
              arestas={arestas}
              selecionadoId={noSelecionado?.id ?? null}
              onSelecionarNo={setNoSelecionado}
            />
          )}
        </PainelGrafo>

        <aside aria-label="Participante" className="rounded-xl border border-border bg-card p-5 lg:h-[clamp(26rem,66vh,42rem)] lg:overflow-hidden">
          {grafoQuery.isLoading ? (
            <div className="flex flex-col gap-3" aria-hidden>
              <Skeleton className="h-7 w-48 rounded" />
              <Skeleton className="h-4 w-full rounded" />
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-md" />)}
            </div>
          ) : vazio ? (
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight">Top 5 do PageRank</h2>
              <p className="mt-1 text-sm text-muted-foreground">O ranking aparece assim que houver confrontos no recorte.</p>
            </div>
          ) : noSelecionado && !isMobile ? (
            <DetalheParticipante
              no={noSelecionado}
              nos={nos}
              arestas={arestas}
              onSelecionar={setNoSelecionado}
              onCentralizar={(id) => canvasRef.current?.focar(id)}
            />
          ) : (
            <ListaTop nos={nos} onSelecionar={selecionarEFocar} />
          )}
        </aside>
      </div>

      {/* Celular: detalhes numa gaveta em meia altura, sem cobrir o foco no grafo */}
      <GavetaDetalhes aberta={isMobile && !!noSelecionado} onFechar={() => setNoSelecionado(null)} titulo="Detalhes do participante">
        {noSelecionado && (
          <DetalheParticipante
            no={noSelecionado}
            nos={nos}
            arestas={arestas}
            onSelecionar={(no) => (no ? selecionarEFocar(no) : setNoSelecionado(null))}
            onCentralizar={(id) => canvasRef.current?.focar(id)}
            mostrarFechar={false}
          />
        )}
      </GavetaDetalhes>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4">
          <SecaoCaminhoMaisLongo minPalpites={minPalpites} desabilitado={vazio || grafoQuery.isLoading} />
          <SecaoCaminhoTemporal minPalpites={minPalpites} />
        </div>
        <div className="lg:col-span-2">
          <SecaoConectividade
            dados={conectividadeQuery.data}
            isLoading={conectividadeQuery.isLoading}
            onEscolherNome={focarPorNome}
          />
        </div>
      </div>
    </div>
  )
}
