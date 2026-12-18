import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import { supabase } from '../../../lib/supabaseClient'
import { POSICOES } from '../../../lib/posicoes'
import Loading from '../../../components/Loading'

const campoBase =
  'px-3.5 py-2.5 rounded-lg border border-border-strong text-sm focus:outline-none focus:ring-2 focus:ring-campo/30 focus:border-campo'
const rotuloBase = 'flex flex-col gap-1.5 text-xs font-semibold text-ink/60'

function AlunoForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const editando = Boolean(id)

  const [nome, setNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [email, setEmail] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [posicao, setPosicao] = useState('')
  const [peso, setPeso] = useState('')
  const [altura, setAltura] = useState('')
  const [telefone, setTelefone] = useState('')
  const [diaVencimento, setDiaVencimento] = useState('')
  const [diaVencimentoOriginal, setDiaVencimentoOriginal] = useState('')
  const [valorMensalidade, setValorMensalidade] = useState('')
  const [mensalidadeBloqueada, setMensalidadeBloqueada] = useState(false)
  const [pesoBloqueado, setPesoBloqueado] = useState(false)
  const [carregando, setCarregando] = useState(editando)

  useEffect(() => {
    if (editando) {
      carregarAluno()
    }
  }, [id])

  async function carregarAluno() {
    const { data, error } = await supabase.from('aluno').select('*').eq('id', id).single()
    if (error) {
      alert('Erro ao carregar aluno: ' + error.message)
      return
    }
    setNome(data.nome || '')
    setCpf(data.cpf || '')
    setEmail(data.email || '')
    setNascimento(data.nascimento || '')
    setPosicao(data.posicao || '')
    setPeso(data.peso || '')
    setPesoBloqueado(Boolean(data.peso))
    setAltura(data.altura || '')
    setTelefone(data.telefone || '')
    setDiaVencimento(data.dia_vencimento || '')
    setDiaVencimentoOriginal(data.dia_vencimento || '')
    setValorMensalidade(data.valor_mensalidade || '')
    setMensalidadeBloqueada(Boolean(data.mensalidade_bloqueada))
    setCarregando(false)
  }

  async function atualizarVencimentoExistentes(alunoId, novoDia) {
    const { data: pendentes, error: erroBusca } = await supabase
      .from('mensalidade')
      .select('id, data_vencimento')
      .eq('aluno_id', alunoId)
      .neq('status', 'pago')

    if (erroBusca || !pendentes || pendentes.length === 0) return

    const confirmar = window.confirm(
      `Atualizar o dia de vencimento também em ${pendentes.length} mensalidade${pendentes.length > 1 ? 's' : ''} pendente${pendentes.length > 1 ? 's' : ''} já gerada${pendentes.length > 1 ? 's' : ''}, para o dia ${novoDia}?`
    )
    if (!confirmar) return

    let falhas = 0
    for (const m of pendentes) {
      const [ano, mes] = m.data_vencimento.split('-')
      const ultimoDia = new Date(Number(ano), Number(mes), 0).getDate()
      const diaAjustado = Math.min(novoDia, ultimoDia)
      const novaData = `${ano}-${mes}-${String(diaAjustado).padStart(2, '0')}`
      if (novaData === m.data_vencimento) continue
      const { error } = await supabase.from('mensalidade').update({ data_vencimento: novaData }).eq('id', m.id)
      if (error) falhas++
    }
    if (falhas > 0) alert(`${falhas} mensalidade(s) não puderam ser atualizadas. Confira o vencimento na tela de Mensalidades.`)
  }

  async function salvar(e) {
    e.preventDefault()

    let alturaNumero = null
    if (altura) {
      const alturaNormalizada = String(altura).trim().replace(',', '.')
      if (!/^[1-2](\.\d{1,2})?$/.test(alturaNormalizada)) {
        alert('Altura inválida. Use o formato em metros, ex: 1.90 ou 1,90.')
        return
      }
      alturaNumero = Number(alturaNormalizada)
    }

    const emailLimpo = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo)) {
      alert('E-mail inválido. Informe o e-mail Google (Gmail) que o aluno usa para entrar no app.')
      return
    }

    const dados = {
      nome,
      cpf,
      email: emailLimpo,
      nascimento: nascimento || null,
      posicao,
      altura: alturaNumero,
      telefone,
    }

    if (!pesoBloqueado) dados.peso = peso ? Number(peso) : null

    if (!mensalidadeBloqueada) {
      dados.dia_vencimento = diaVencimento ? Number(diaVencimento) : null
      dados.valor_mensalidade = valorMensalidade ? Number(valorMensalidade) : null
    }

    let error
    let alunoId = id
    if (editando) {
      ; ({ error } = await supabase.from('aluno').update(dados).eq('id', id))
    } else {
      const { data: criado, error: erroInsert } = await supabase.from('aluno').insert({ ...dados, ativo: true }).select('id').single()
      error = erroInsert
      alunoId = criado?.id
    }

    if (error) {
      if (error.code === '23505') {
        alert(
          error.message.includes('email')
            ? 'Já existe um aluno cadastrado com esse e-mail.'
            : 'Já existe um aluno cadastrado com esse CPF.'
        )
      } else if (error.code === '22003') {
        alert('Peso ou altura fora do intervalo permitido. Confira se a altura está em metros (ex: 1.90) e o peso em kg.')
      } else {
        alert('Erro ao salvar aluno: ' + error.message)
      }
      return
    }

    if (!pesoBloqueado && dados.peso) {
      const { error: erroPeso } = await supabase.from('peso_historico').insert({ aluno_id: alunoId, peso: dados.peso })
      if (erroPeso) alert('Aluno salvo, mas não foi possível registrar o peso no histórico: ' + erroPeso.message)
    }

    if (editando && !mensalidadeBloqueada && dados.dia_vencimento && Number(diaVencimentoOriginal) !== dados.dia_vencimento) {
      await atualizarVencimentoExistentes(id, dados.dia_vencimento)
    }

    navigate('/alunos')
  }

  if (carregando) return <Loading />

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link to="/alunos" className="p-2 rounded-lg hover:bg-hover text-ink/60">
            <ArrowLeft size={18} />
          </Link>
          <h2 className="text-2xl font-bold text-campo-dark">
            {editando ? 'Editar Aluno' : 'Cadastrar Novo Aluno'}
          </h2>
        </div>
        <button
          onClick={salvar}
          className="flex items-center gap-2 bg-campo text-white text-sm font-semibold px-4 py-2.5 rounded-lg hover:bg-campo-dark transition-colors"
        >
          <Save size={16} />
          Salvar
        </button>
      </div>

      <form onSubmit={salvar} className="bg-surface rounded-2xl shadow-sm border border-border p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className={rotuloBase}>
          Nome
          <input className={campoBase} type="text" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <label className={rotuloBase}>
          CPF
          <input className={campoBase} type="text" value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="Somente números" required />
        </label>
        <label className={rotuloBase}>
          E-mail Google (Gmail)
          <input className={campoBase} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="aluno@gmail.com" required />
          <span className="text-[10px] font-normal text-ink/50 normal-case">O aluno entra no app com este e-mail.</span>
        </label>
        <label className={rotuloBase}>
          Nascimento
          <input className={campoBase} type="date" value={nascimento} onChange={(e) => setNascimento(e.target.value)} />
        </label>
        <label className={rotuloBase}>
          Posição
          <select className={campoBase} value={posicao} onChange={(e) => setPosicao(e.target.value)}>
            <option value="">Selecione a posição</option>
            {POSICOES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className={rotuloBase}>
          Peso (kg)
          <input
            className={`${campoBase} disabled:opacity-50 disabled:cursor-not-allowed`}
            type="number"
            step="0.1"
            value={peso}
            onChange={(e) => setPeso(e.target.value)}
            disabled={pesoBloqueado}
          />
          {pesoBloqueado && (
            <span className="text-[10px] font-normal text-ink/50 normal-case">Para alterar, registre um novo peso na tela do aluno.</span>
          )}
        </label>
        <label className={rotuloBase}>
          Altura (m)
          <input className={campoBase} type="number" step="0.01" value={altura} onChange={(e) => setAltura(e.target.value)} />
        </label>
        <label className={rotuloBase}>
          WhatsApp
          <input className={campoBase} type="text" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="5591999999999" required />
        </label>
        <label className={rotuloBase}>
          Vencimento (dia)
          <input
            className={`${campoBase} disabled:opacity-50 disabled:cursor-not-allowed`}
            type="number"
            min="1"
            max="28"
            value={diaVencimento}
            onChange={(e) => setDiaVencimento(e.target.value)}
            disabled={mensalidadeBloqueada}
            required
          />
          {mensalidadeBloqueada && (
            <span className="text-[10px] font-normal text-ink/50 normal-case">Bloqueado por contrato</span>
          )}
        </label>
        <label className={rotuloBase}>
          Valor
          <input
            className={`${campoBase} disabled:opacity-50 disabled:cursor-not-allowed`}
            type="number"
            step="0.01"
            value={valorMensalidade}
            onChange={(e) => setValorMensalidade(e.target.value)}
            disabled={mensalidadeBloqueada}
            required
          />
          {mensalidadeBloqueada && (
            <span className="text-[10px] font-normal text-ink/50 normal-case">Bloqueado por contrato</span>
          )}
        </label>
      </form>
    </div>
  )
}

export default AlunoForm