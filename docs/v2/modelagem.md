# Modelo implementado

O MongoDB guarda usuários em uma coleção e o registro acadêmico em outra. Uma versão no registro acadêmico evita que solicitações simultâneas sobrescrevam a última vaga ou ultrapassem as cotas. O protótipo usa um documento acadêmico para confirmar matrícula e atualização da cobrança na mesma gravação. Essa estrutura foi escolhida para o volume do laboratório.

```mermaid
classDiagram
class Usuario {
  String id
  String nome
  String senha
  Perfil perfil
}
class Perfil {
  <<enumeration>>
  SECRETARIA
  PROFESSOR
  ALUNO
}
class RegistroAcademico {
  String id
  Long versao
}
class Curso {
  String id
  String nome
  int creditos
}
class Disciplina {
  String id
  String curso
  String nome
  String professor
}
class Semestre {
  String id
  Instant inicio
  Instant fim
  boolean encerrado
  aberto(Instant agora) boolean
}
class Oferta {
  String disciplina
  Situacao situacao
}
class Matricula {
  String aluno
  String disciplina
  Tipo tipo
}
class Cobranca {
  String aluno
  Instant atualizadaEm
}
class Matriculas {
  salvarUsuario(Cadastro cadastro)
  salvarCurso(Curso curso)
  salvarDisciplina(Disciplina disciplina)
  salvarSemestre(Calendario calendario)
  encerrar(String id)
  encerrarPeriodosVencidos()
  matricular(String id, Pedido pedido, Principal principal)
  cancelar(String id, String disciplina, Principal principal)
  turmas(String id, Principal principal)
}
Usuario --> Perfil
RegistroAcademico "1" *-- "*" Curso
RegistroAcademico "1" *-- "*" Disciplina
RegistroAcademico "1" *-- "*" Semestre
Curso "1" <-- "*" Disciplina
Usuario "1" <-- "*" Disciplina : professor
Semestre "1" *-- "*" Oferta
Semestre "1" *-- "*" Matricula
Semestre "1" *-- "*" Cobranca
Oferta "*" --> "1" Disciplina
Matricula "*" --> "1" Disciplina
Matricula "*" --> "1" Usuario : aluno
Cobranca "*" --> "1" Usuario : aluno
Cobranca "1" *-- "*" Matricula : retrato
Matriculas ..> RegistroAcademico
Matriculas ..> Usuario
```

## Arquitetura

```mermaid
flowchart LR
    UX["React + Vite"] -->|HTTP e sessão| SEC["Spring Security"]
    SEC --> API["API Spring MVC e regras de matrícula"]
    API --> DB[("MongoDB Atlas")]
    API --> COB["Simulador de cobrança"]
    COB --> DB
```

A sessão autentica a identidade e o Spring Security restringe cada grupo de rotas ao perfil correspondente. As mutações acadêmicas gravam o registro com verificação de versão. Um agendamento verifica os períodos vencidos a cada 30 segundos. O simulador recebe as alterações dentro da aplicação e armazena o retrato de cobrança no próprio semestre.
