import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const rotulos = { SECRETARIA: 'Secretaria', ALUNO: 'Aluno', PROFESSOR: 'Professor',
  PREVISTA: 'Prevista', ATIVA: 'Ativa', CANCELADA: 'Cancelada',
  OBRIGATORIA: 'Obrigatória', OPTATIVA: 'Optativa' }

async function chamada(url, method = 'GET', body) {
  const headers = {}
  if (method !== 'GET') {
    const csrf = await fetch('/api/csrf')
    if (!csrf.ok) throw new Error('Falha ao iniciar a operação.')
    const token = await csrf.json()
    headers[token.headerName] = token.token
    if (body && !(body instanceof URLSearchParams)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
  }
  const resposta = await fetch('/api' + url, { method, body, headers })
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => ({}))
    throw Object.assign(new Error(erro.mensagem ?? ({
      401: 'Usuário ou senha inválidos, ou sessão expirada.',
      403: 'Acesso negado. Entre novamente se a sessão expirou.'
    }[resposta.status] || 'Falha ao acessar o sistema.')), { status: resposta.status })
  }
  return resposta.headers.get('content-type')?.includes('application/json') ? resposta.json() : null
}

function Campo({ nome, titulo, tipo = 'text', opcional, ...props }) {
  return <label>{titulo}<input name={nome} type={tipo} required={!opcional} {...props} /></label>
}

function Escolha({ nome, titulo, opcoes, valor, mudar }) {
  return <label>{titulo}<select name={nome} required value={valor} onChange={mudar}>
    <option value="">Selecione</option>
    {opcoes.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
  </select></label>
}

function Formulario({ titulo, children, enviar, botao = 'Salvar' }) {
  return <form className="card" onSubmit={event => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    enviar(Object.fromEntries(data), data)
  }}>
    <h2>{titulo}</h2>{children}<button>{botao}</button>
  </form>
}

function Secretaria({ ocupada, executar }) {
  const [dados, setDados] = useState(null)
  const atualizar = async () => setDados(await chamada('/secretaria'))
  useEffect(() => { executar(atualizar) }, [])
  if (!dados) return null
  const { cursos, disciplinas, usuarios, semestres } = dados
  const opcoes = itens => itens.map(i => [i.id, i.nome])
  const salvar = (rota, corpo) => executar(async () => {
    await chamada('/secretaria/' + rota, 'PUT', corpo)
    await atualizar()
  }, 'Alterações salvas.')

  return <>
    <h1>Gestão acadêmica</h1>
    <p>Use o mesmo identificador para atualizar um cadastro existente.</p>
    <fieldset disabled={ocupada} className="grade">
      <Formulario titulo="Alunos e professores" enviar={v => salvar('usuarios', v)}>
        <Campo nome="id" titulo="Usuário" />
        <Campo nome="nome" titulo="Nome completo" />
        <Escolha nome="perfil" titulo="Perfil" opcoes={Object.entries(rotulos).filter(([id]) => ['ALUNO', 'PROFESSOR'].includes(id))} />
        <Campo nome="senha" titulo="Senha (obrigatória ao criar)" tipo="password" minLength={8} maxLength={72} opcional autoComplete="new-password" />
        {usuarios.filter(u => u.perfil !== 'SECRETARIA').map(u => <small key={u.id}>{u.nome} · {u.id} · {rotulos[u.perfil]}</small>)}
      </Formulario>
      <Formulario titulo="Cursos" enviar={v => salvar('cursos', { ...v, creditos: Number(v.creditos) })}>
        <Campo nome="id" titulo="Identificador" />
        <Campo nome="nome" titulo="Nome do curso" />
        <Campo nome="creditos" titulo="Créditos" tipo="number" min="1" />
        {cursos.map(c => <small key={c.id}>{c.nome} · {c.id} · {c.creditos} créditos</small>)}
      </Formulario>
      <Formulario titulo="Disciplinas" enviar={v => salvar('disciplinas', v)}>
        <Campo nome="id" titulo="Identificador" />
        <Campo nome="nome" titulo="Nome da disciplina" />
        <Escolha nome="curso" titulo="Curso" opcoes={opcoes(cursos)} />
        <Escolha nome="professor" titulo="Professor" opcoes={opcoes(usuarios.filter(u => u.perfil === 'PROFESSOR'))} />
        {disciplinas.map(d => <small key={d.id}>{d.nome} · {d.id}</small>)}
      </Formulario>
      <Formulario titulo="Oferta semestral" enviar={(v, f) => salvar('semestres', {
        id: v.id, inicio: new Date(v.inicio).toISOString(), fim: new Date(v.fim).toISOString(),
        disciplinas: f.getAll('disciplina')
      })}>
        <Campo nome="id" titulo="Semestre (ex. 2027-1)" />
        <Campo nome="inicio" titulo="Início das matrículas" tipo="datetime-local" />
        <Campo nome="fim" titulo="Fim das matrículas" tipo="datetime-local" />
        <fieldset className="checks"><legend>Disciplinas ofertadas</legend>
          {disciplinas.length === 0 && <p>Cadastre uma disciplina primeiro.</p>}
          {disciplinas.map(d => <label key={d.id}><input type="checkbox" value={d.id} name="disciplina" />{d.nome}</label>)}
        </fieldset>
      </Formulario>
    </fieldset>
    <h2>Semestres cadastrados</h2>
    {semestres.length === 0 && <p>Nenhum semestre cadastrado.</p>}
    <div className="grade">{semestres.map(s => <article className="card" key={s.id}>
      <h3>{s.id} · {s.encerrado ? 'Encerrado' : 'Planejado'}</h3>
      <p>{new Date(s.inicio).toLocaleString()} a {new Date(s.fim).toLocaleString()}</p>
      <ul>{s.ofertas.map(o => <li key={o.disciplina}>
        {disciplinas.find(d => d.id === o.disciplina)?.nome} · {rotulos[o.situacao]}
      </li>)}</ul>
      {!s.encerrado && <button disabled={ocupada || new Date(s.fim) > new Date()} onClick={() => executar(async () => {
        await chamada('/secretaria/semestres/' + s.id + '/encerrar', 'POST')
        await atualizar()
      }, 'Semestre encerrado.')}>Encerrar período</button>}
      <details><summary>Simulador de cobrança ({s.cobrancas.length})</summary>
        {s.cobrancas.map(c => <p key={c.aluno}>{c.aluno} · {c.disciplinas.length} disciplina(s) · {new Date(c.atualizadaEm).toLocaleString()}</p>)}
      </details>
    </article>)}</div>
  </>
}

function AreaAcademica({ perfil, ocupada, executar }) {
  const aluno = perfil === 'ALUNO'
  const rota = aluno ? '/aluno/' : '/professor/'
  const [semestres, setSemestres] = useState([])
  const [id, setId] = useState('')
  const [painel, setPainel] = useState(null)
  useEffect(() => { executar(async () => {
    const lista = await chamada('/semestres')
    setSemestres(lista)
    const inicial = lista[0]
    if (inicial) {
      setId(inicial)
      setPainel(await chamada(rota + inicial))
    }
  }) }, [])
  const alterar = (metodo, disciplina, tipo) => executar(async () => {
    const base = rota + id + '/matriculas'
    if (metodo === 'POST') await chamada(base, metodo, { disciplina, tipo })
    else await chamada(base + '/' + disciplina, metodo)
    setPainel(await chamada(rota + id))
  }, metodo === 'POST' ? 'Matrícula registrada.' : 'Matrícula cancelada.')

  return <>
    <h1>{aluno ? 'Minhas matrículas' : 'Minhas turmas'}</h1>
    {semestres.length === 0 ? <p>Nenhum semestre disponível.</p> :
      <fieldset disabled={ocupada}><Escolha nome="semestre" titulo="Semestre" valor={id}
        opcoes={semestres.map(s => [s, s])} mudar={e => {
          const proximo = e.target.value
          setId(proximo)
          setPainel(null)
          if (proximo) executar(async () => setPainel(await chamada(rota + proximo)))
        }} /></fieldset>}
    {painel && aluno && <>
      <p><strong>{painel.aberto ? 'Matrículas abertas' : 'Matrículas fechadas'}</strong></p>
      <p>{painel.matriculas.filter(m => m.tipo === 'OBRIGATORIA').length}/4 obrigatórias · {painel.matriculas.filter(m => m.tipo === 'OPTATIVA').length}/2 optativas</p>
      <div className="grade">{painel.ofertas.map(({ disciplina, situacao, ocupadas }) => {
        const inscricao = painel.matriculas.find(m => m.disciplina === disciplina.id)
        return <article className="card" key={disciplina.id}>
          <h2>{disciplina.nome}</h2><p>{rotulos[situacao]} · {ocupadas}/60 vagas ocupadas</p>
          {inscricao ? <>
            <p>Matriculado · {rotulos[inscricao.tipo]}</p>
            <button className="secundario" disabled={!painel.aberto || ocupada} onClick={() => alterar('DELETE', disciplina.id)}>Cancelar matrícula</button>
          </> : <div className="acoes">
            <button disabled={!painel.aberto || ocupadas >= 60 || ocupada} onClick={() => alterar('POST', disciplina.id, 'OBRIGATORIA')}>Obrigatória</button>
            <button className="secundario" disabled={!painel.aberto || ocupadas >= 60 || ocupada} onClick={() => alterar('POST', disciplina.id, 'OPTATIVA')}>Optativa</button>
          </div>}
        </article>
      })}</div>
    </>}
    {painel && !aluno && (painel.length === 0 ? <p>Você não tem turmas neste semestre.</p> :
      <div className="grade">{painel.map(t => <article key={t.disciplina.id} className="card">
        <h2>{t.disciplina.nome}</h2><p>{rotulos[t.situacao]} · {t.alunos.length} aluno(s)</p>
        {t.alunos.length ? <ul>{t.alunos.map(a => <li key={a.id}>{a.nome} · {a.id}</li>)}</ul> : <p>Sem matrículas.</p>}
      </article>)}</div>)}
  </>
}

function App() {
  const [pessoa, setPessoa] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [ocupada, setOcupada] = useState(false)
  const [aviso, setAviso] = useState(null)
  async function executar(operacao, sucesso) {
    setOcupada(true)
    setAviso(null)
    try {
      await operacao()
      if (sucesso) setAviso({ texto: sucesso })
    } catch (erro) {
      if (erro.status === 401) setPessoa(null)
      setAviso({ erro: true, texto: erro.message })
    } finally {
      setOcupada(false)
    }
  }
  useEffect(() => {
    chamada('/eu').then(setPessoa).catch(erro => {
      if (erro.status !== 401) setAviso({ erro: true, texto: erro.message })
    }).finally(() => setCarregando(false))
  }, [])
  return <>
    <header><div><strong>Portal de Matrículas</strong>
      {pessoa && <span>{pessoa.nome} · {rotulos[pessoa.perfil]}</span>}</div>
      {pessoa && <button disabled={ocupada} className="secundario" onClick={() => executar(async () => {
        await chamada('/logout', 'POST')
        setPessoa(null)
      })}>Sair</button>}
    </header>
    <main className={pessoa ? '' : 'entrada'}>
      {aviso && <p className={aviso.erro ? 'erro' : 'sucesso'} role={aviso.erro ? 'alert' : 'status'}>{aviso.texto}</p>}
      {carregando ? <p>Carregando…</p> : pessoa ?
        (pessoa.perfil === 'SECRETARIA' ? <Secretaria ocupada={ocupada} executar={executar} /> :
          <AreaAcademica perfil={pessoa.perfil} ocupada={ocupada} executar={executar} />) :
        <fieldset disabled={ocupada}><Formulario titulo="Acesse sua conta" botao="Entrar" enviar={v => executar(async () => {
          await chamada('/login', 'POST', new URLSearchParams(v))
          setPessoa(await chamada('/eu'))
        })}>
          <Campo nome="username" titulo="Usuário" autoComplete="username" />
          <Campo nome="password" titulo="Senha" tipo="password" autoComplete="current-password" />
        </Formulario></fieldset>}
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
