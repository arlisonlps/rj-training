import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { Wallet, Scale, Copy, Check, AlertTriangle } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { PIX_CHAVE, PIX_NOME, PIX_BANCO } from '../../lib/pix'
import { valorAPagar, statusDaMensalidade, pagamentoAntecipado } from '../../domain/mensalidade'

function selo(status) {
  if (status === 'pago') return 'bg-sucesso-light text-sucesso'
  if (status === 'atrasado') return 'bg-brick-light text-brick'
  return 'bg-amber-light text-amber'
}

function primeiroNome(nome) {
  return nome?.split(' ')[0] || ''
}

function AlunoHome() {
  const [aluno, setAluno] = useState(null)
  const [mensalidade, setMensalidade] = useState(null)
  const [historicoPesoRecente, setHistoricoPesoRecente] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [pixCopiado, setPixCopiado] = useState(false)
  const [pixBotaoRef] = useAutoAnimate()

  useEffect(() => {
    carregar()
  }, [])

  async function carregar() {
    const { data: userData } = await supabase.auth.getUser()
    const { data: perfil } = await supabase
      .from('perfil_usuario')
      .select('aluno_id')
      .eq('user_id', userData.user.id)
      .single()

    if (perfil?.aluno_id) {
      const { data: alunoData } = await supabase
        .from('aluno')
        .select('*')
        .eq('id', perfil.aluno_id)
        .single()
      setAluno(alunoData)

      const hoje = new Date()
      const mesReferencia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-01`
      const { data: mensalidadeData } = await supabase
        .from('mensalidade')
        .select('*, aluno(mensalidade_bloqueada)')
        .eq('aluno_id', perfil.aluno_id)
        .eq('mes_referencia', mesReferencia)
        .maybeSingle()
      setMensalidade(mensalidadeData)

      const { data: pesoData } = await supabase
        .from('peso_historico')
        .select('*')
        .eq('aluno_id', perfil.aluno_id)
        .order('registrado_em', { ascending: false })
        .limit(2)
      setHistoricoPesoRecente(pesoData || [])
    }

    setCarregando(false)
  }

  async function copiarPix() {
    try {
      await navigator.clipboard.writeText(PIX_CHAVE)
      setPixCopiado(true)
      setTimeout(() => setPixCopiado(false), 2000)
    } catch {
      alert(`Chave PIX: ${PIX_CHAVE}`)
    }
  }

  if (carregando) return null

  const [ultimoPeso, pesoAnterior] = historicoPesoRecente
  const variacaoPeso = ultimoPeso && pesoAnterior ? ultimoPeso.peso - pesoAnterior.peso : null
  const statusMensalidade = mensalidade ? statusDaMensalidade(mensalidade) : null

  return (
    <div>
      <h2 className="text-2xl font-bold text-campo-dark mb-2">Olá, {aluno ? primeiroNome(aluno.nome) : '...'}!</h2>
      <p className="text-ink/70 mb-6">Bem-vindo ao seu painel do RJ Training.</p>

      {statusMensalidade === 'atrasado' && (
        <Link to="/mensalidade">
          <div className="flex items-center gap-3 bg-brick text-white rounded-2xl px-5 py-5 mb-4 shadow-sm hover:brightness-95 active:scale-[0.99] transition-all cursor-pointer">
            <AlertTriangle size={28} className="shrink-0" />
            <div>
              <div className="text-base font-bold">Sua mensalidade está atrasada!</div>
              <div className="text-sm opacity-90">Toque aqui para regularizar o pagamento.</div>
            </div>
          </div>
        </Link>
      )}

      {statusMensalidade === 'vencendo' && (
        <div className="flex flex-wrap gap-2 mb-4">
          <Link to="/mensalidade">
            <div className="flex items-center gap-1.5 bg-amber-light text-amber text-xs font-semibold rounded-full pl-2.5 pr-3 py-1.5 hover:brightness-95 active:scale-[0.97] transition-all cursor-pointer">
              <AlertTriangle size={14} className="shrink-0" />
              Mensalidade vence em breve
            </div>
          </Link>
        </div>
      )}

      <div className={`grid grid-cols-1 gap-4 mb-4 ${statusMensalidade === 'atrasado' ? '' : 'sm:grid-cols-2'}`}>
        {statusMensalidade !== 'atrasado' && (
          <Link to="/mensalidade">
            <div className="bg-surface border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition-all active:scale-[0.98] cursor-pointer h-full">
              <div className="flex items-center gap-2 mb-3 text-campo">
                <Wallet size={18} />
                <span className="text-xs font-semibold uppercase tracking-wide">Mensalidade do mês</span>
              </div>
              {mensalidade ? (
                <>
                  <div className="text-lg font-bold mb-1">R$ {valorAPagar(mensalidade, statusMensalidade)}</div>
                  {statusMensalidade === 'atrasado' && (
                    <p className="text-[11px] text-brick font-medium mb-1">Inclui juro por atraso</p>
                  )}
                  {statusMensalidade !== 'pago' && pagamentoAntecipado(mensalidade) && (
                    <p className="text-[11px] text-campo-dark font-medium mb-1">Desconto por pagamento antecipado</p>
                  )}
                  <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded transition-all duration-300 ${selo(statusMensalidade)}`}>
                    {statusMensalidade.toUpperCase()}
                  </span>
                  {statusMensalidade !== 'pago' && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          copiarPix()
                        }}
                        className="mt-3 w-full flex items-center justify-center gap-1.5 bg-campo text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-campo-dark active:scale-95 transition-all"
                      >
                        <span ref={pixBotaoRef} className="flex items-center gap-1.5">
                          {pixCopiado ? <Check size={14} key="check" /> : <Copy size={14} key="copy" />}
                          <span key={pixCopiado ? 'copiado' : 'copiar'}>
                            {pixCopiado ? 'Chave copiada!' : `Copiar PIX (${PIX_BANCO})`}
                          </span>
                        </span>
                      </button>
                      <p className="text-[10px] text-ink/40 mt-1.5">Recebedor: {PIX_NOME}</p>
                    </>
                  )}
                </>
              ) : (
                <p className="text-sm text-ink/50">Nenhuma mensalidade gerada ainda.</p>
              )}
            </div>
          </Link>
        )}

        <Link to="/peso">
          <div className="bg-surface border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition-all active:scale-[0.98] cursor-pointer h-full">
            <div className="flex items-center gap-2 mb-2 text-campo">
              <Scale size={18} />
              <span className="text-xs font-semibold uppercase tracking-wide">Meu peso</span>
            </div>
            {ultimoPeso ? (
              <div>
                <div className="text-2xl font-bold text-campo-dark">{ultimoPeso.peso} kg</div>
                {variacaoPeso !== null && (
                  <div className={`text-xs font-semibold mt-1 ${variacaoPeso < 0 ? 'text-campo-dark' : variacaoPeso > 0 ? 'text-brick' : 'text-ink/50'}`}>
                    {variacaoPeso === 0
                      ? 'Sem variação desde o último registro'
                      : `${variacaoPeso > 0 ? '+' : ''}${variacaoPeso.toFixed(1)} kg desde o último registro`}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink/50">Nenhum registro ainda. Fale com o professor para registrar seu peso.</p>
            )}
          </div>
        </Link>
      </div>
    </div>
  )
}

export default AlunoHome
