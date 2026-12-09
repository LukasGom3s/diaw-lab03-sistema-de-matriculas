# <img src="frontend/public/marca.png" width="40" alt=""> Sistema de Matrículas

> [!NOTE]
> Portal acadêmico para planejar as ofertas do semestre, gerenciar matrículas e acompanhar as turmas.

**DIAW · Laboratório 03 · Engenharia de Software · PUC Minas**

---

## 🚧 Status do Projeto

Protótipo acadêmico funcional. Os builds de front-end e back-end passaram, e os fluxos principais foram verificados com MongoDB local.

---

## 📚 Índice

- [Status do Projeto](#-status-do-projeto)
- [Links Úteis](#-links-úteis)
- [Sobre o Projeto](#-sobre-o-projeto)
- [Funcionalidades Principais](#-funcionalidades-principais)
  - [Histórias de usuário](#histórias-de-usuário)
- [Tecnologias Utilizadas](#-tecnologias-utilizadas)
- [Arquitetura](#-arquitetura)
- [Instalação e Execução](#-instalação-e-execução)
- [Deploy](#-deploy)
- [Estrutura de Pastas](#-estrutura-de-pastas)
- [Demonstração](#-demonstração)
- [Testes](#-testes)
- [Documentações utilizadas](#-documentações-utilizadas)
- [Autores](#-autores)
- [Contribuição](#-contribuição)
- [Agradecimentos](#-agradecimentos)

---

## 🔗 Links Úteis

- [Execução local](#-instalação-e-execução)
- [Modelo de classes e arquitetura](docs/v2/modelagem.md)
- [Roteiro de demonstração](#-demonstração)

---

## 📝 Sobre o Projeto

O Sistema de Matrículas foi desenvolvido para o Laboratório 03 da disciplina de Desenvolvimento e Integração de Aplicações Web. A secretaria organiza o currículo do semestre, os alunos escolhem disciplinas dentro do calendário e os professores consultam os inscritos em suas turmas. O protótipo simula a atualização da cobrança quando as inscrições mudam.

---

## ✨ Funcionalidades Principais

- **Secretaria** cadastra e atualiza alunos, professores, cursos com créditos e disciplinas. Escolhe as disciplinas ofertadas e as datas de matrícula de cada semestre.
- **Aluno** consulta a oferta e pode se inscrever em até quatro disciplinas obrigatórias e duas optativas. Pode cancelar as próprias inscrições durante o período.
- **Professor** consulta os inscritos nas turmas das disciplinas sob sua responsabilidade.
- **Sistema** impede duplicidades e matrículas acima de 60 alunos por oferta. O sistema verifica a cada 30 segundos se há prazos vencidos. A secretaria também pode encerrar o período imediatamente após o prazo. O encerramento ativa as ofertas com três ou mais inscritos e cancela as demais, removendo suas inscrições.
- **Cobrança** recebe no simulador um retrato das inscrições do aluno a cada alteração, inclusive quando uma oferta é cancelada. O retrato fica disponível para conferência no painel da secretaria. Cada optativa é tratada como uma inscrição efetiva dentro de sua cota.

### Histórias de usuário

| Perfil | História | Critério de aceitação |
| --- | --- | --- |
| Todos | Como usuário, quero entrar com usuário e senha para acessar minha área. | Credenciais válidas abrem a área do perfil. Credenciais inválidas são rejeitadas. |
| Secretaria | Como integrante da secretaria, quero manter os cadastros para organizar o currículo. | Um curso possui nome e créditos positivos. Cada disciplina referencia um curso e um professor cadastrados. |
| Secretaria | Como integrante da secretaria, quero definir a oferta e o calendário para abrir matrículas no prazo. | O intervalo precisa de início anterior ao fim e ao menos uma disciplina cadastrada. |
| Aluno | Como aluno, quero escolher minhas disciplinas para compor o semestre. | Durante o período, o sistema aceita até quatro obrigatórias e duas optativas, sem duplicar inscrições nem exceder 60 vagas. |
| Aluno | Como aluno, quero cancelar uma matrícula para ajustar minha grade. | Durante o período, o cancelamento remove minha inscrição e libera a vaga. |
| Professor | Como professor, quero consultar os inscritos para preparar minhas aulas. | Vejo apenas turmas associadas ao meu usuário e seus respectivos inscritos. |
| Secretaria | Como integrante da secretaria, quero encerrar o período para confirmar as turmas. | Após o prazo, três inscritos ativam a oferta. Abaixo desse mínimo, a oferta e suas inscrições são canceladas. |
| Cobrança | Como sistema de cobranças, quero receber as inscrições de cada aluno para calcular o semestre. | O simulador registra o conjunto atualizado de inscrições por aluno e semestre, inclusive após cancelamentos. |

---

## 🛠 Tecnologias Utilizadas

### 💻 Front-end

- **Interface** com React 19.1.1, JavaScript e CSS.
- **Build e servidor de desenvolvimento** com Vite 7.1.12.

### 🖥️ Back-end

- **Linguagem e build** com Java 25 e Maven.
- **API REST** com Spring Boot 4.0.10 e Spring MVC.
- **Autenticação** com Spring Security, sessões, BCrypt e proteção CSRF.
- **Persistência** com Spring Data MongoDB e suporte ao MongoDB Atlas.

---

## 🏗 Arquitetura

A interface React acessa a API Spring por meio do proxy do Vite. O Spring Security autentica os usuários e autoriza cada rota conforme o perfil. O registro acadêmico usa controle de versão para impedir que alterações simultâneas sobrescrevam vagas ou ultrapassem cotas. A matrícula e o registro de cobrança simulada são persistidos na mesma gravação.

### Diagramas

| Modelo | Versão inicial | Versão implementada |
| --- | --- | --- |
| Casos de uso | [Diagrama](docs/v1/casos-de-uso.svg) · [fonte PlantUML](docs/v1/casos-de-uso.puml) | [Diagrama](docs/v2/casos-de-uso.svg) · [fonte PlantUML](docs/v2/casos-de-uso.puml) |
| Classes | [Diagrama](docs/v1/classes.svg) · [fonte PlantUML](docs/v1/classes.puml) | [Diagrama de classes e arquitetura](docs/v2/modelagem.md) |

A versão implementada detalha as ofertas por semestre, as cotas de matrícula, o encerramento de períodos e o registro de cobrança.

---

## 🔧 Instalação e Execução

### Pré-requisitos

- JDK 25 e Apache Maven.
- Node.js 22.12 ou superior, com npm.
- MongoDB Atlas ou uma instância local de MongoDB.

### 🔑 Variáveis de Ambiente

| Variável | Uso |
| --- | --- |
| `MONGODB_URI` | URI de conexão com o nome da base no caminho, como `/matriculas`. O padrão local é `mongodb://localhost:27017/matriculas`. |
| `SECRETARIA_PASSWORD` | Senha inicial do usuário `secretaria`, com pelo menos oito caracteres. Usada na criação da conta. |

Para usar o Atlas, crie um usuário de banco com acesso de leitura e escrita à base e autorize o IP da máquina na lista de acesso do cluster.

### 📦 Instalação de Dependências

Em um terminal na raiz do projeto, rode `npm ci` dentro de `frontend`. O Maven baixa as dependências do back-end ao executar o projeto.

### ⚡ Como Executar a Aplicação

#### Terminal 1 · Back-end (Spring Boot)

Em PowerShell, a partir da raiz:

```powershell
$env:MONGODB_URI = Read-Host 'URI do MongoDB Atlas'
$env:SECRETARIA_PASSWORD = Read-Host 'Senha inicial da secretaria' -MaskInput
cd backend
mvn spring-boot:run
```

Para usar o MongoDB local, deixe `MONGODB_URI` sem valor.

#### Terminal 2 · Front-end (React e Vite)

Em outro terminal na raiz:

```powershell
cd frontend
npm run dev
```

Acesse [http://localhost:5173](http://localhost:5173) e entre como `secretaria` com a senha configurada. O proxy do Vite encaminha `/api` ao back-end na porta 8080.

---

## 🚀 Deploy

Dentro de `backend`, `mvn verify` gera o executável `target/matriculas-1.0.0.jar`. Execute-o com `java -jar target/matriculas-1.0.0.jar` e as mesmas variáveis de ambiente da execução local.

Dentro de `frontend`, `npm run build` gera os arquivos estáticos em `dist/`. Em uma hospedagem, configure o servidor web para servir essa pasta e encaminhar `/api` ao Spring Boot no mesmo domínio.

---

## 📂 Estrutura de Pastas

```text
.
├── backend/
│   ├── pom.xml
│   └── src/main/            # API, regras de matrícula e configuração
├── docs/
│   ├── v1/                 # Modelagem inicial
│   └── v2/                 # Modelagem implementada e arquitetura
├── frontend/
│   ├── src/                # Interface React e estilos
│   └── vite.config.js      # Proxy da API
└── README.md
```

---

## 🎥 Demonstração

### 🌐 Aplicação Web

As capturas mostram o portal rodando localmente com dados fictícios.

#### Tela de login

![Página de login do Portal de Matrículas com campos de usuário e senha](docs/capturas/login.png)

#### Área do aluno

![Painel do aluno com disciplinas ofertadas, vagas e matrículas obrigatórias e optativas](docs/capturas/aluno.png)

#### Área do professor

![Painel do professor com suas turmas e os alunos matriculados em cada disciplina](docs/capturas/professor.png)

#### Área da secretaria

![Painel da secretaria com navegação por cadastro, busca de pessoas e formulário](docs/capturas/secretaria.png)

#### Gestão de semestres

![Gestão de semestres com período de matrículas, disciplinas ofertadas e formulário](docs/capturas/semestres.png)

### Roteiro de apresentação

1. Entre como secretaria. Cadastre um curso, um professor, três alunos e duas disciplinas. Associe as duas ao mesmo professor.
2. Crie um semestre com início no passado e fim no futuro. Inclua as duas disciplinas.
3. Entre em cada conta de aluno e matricule os três na primeira disciplina. Matricule apenas um na segunda. Teste cancelar e refazer uma inscrição.
4. Entre como professor e compare os inscritos nas duas turmas.
5. Volte à secretaria, ajuste o fim do mesmo semestre para o passado e encerre o período, se o sistema ainda estiver processando o encerramento. Confira uma oferta ativa, uma cancelada e a atualização na cobrança simulada.
6. Volte ao painel de aluno e confira o bloqueio de novas inscrições e a remoção da matrícula cancelada pelo encerramento.

---

## 🧪 Testes

| Verificação | Resultado |
| --- | --- |
| `mvn verify` no back-end | Build concluído com Java 25. |
| `npm run build` no front-end | Build de produção concluído. |
| Integração da API com MongoDB local | Login válido e inválido, acesso por perfil, cadastro de currículo, cotas, duplicidade, cancelamento, consulta de turmas, encerramento e atualização da cobrança simulada. |

---

## 🔗 Documentações utilizadas

- [React](https://react.dev/reference/react)
- [Vite](https://vite.dev/config/)
- [Spring Boot 4.0](https://docs.spring.io/spring-boot/4.0/)
- [MongoDB Atlas](https://www.mongodb.com/docs/atlas/)

---

## 👥 Autores

| Projeto | GitHub |
| --- | --- |
| Sistema de Matrículas | [LukasGom3s](https://github.com/LukasGom3s) |

---

## 🤝 Contribuição

Colaboradores com acesso ao repositório podem criar uma branch, verificar os builds e abrir um pull request com a descrição da alteração. Atualize os diagramas junto com mudanças nas regras de matrícula ou na arquitetura.

---

## 🙏 Agradecimentos

Ao professor João Paulo Aramuni pelo [modelo de README da disciplina](https://github.com/joaopauloaramuni/desenvolvimento-e-integracao-de-aplicacoes-web/blob/main/TEMPLATES/template_README.md).
