# TCE-RJ Auditor · Ciências Contábeis — Controle de Estudos & Radar

Aplicativo web desenvolvido para apoiar a preparação para o concurso do **Tribunal de Contas do Estado do Rio de Janeiro (TCE-RJ)** no cargo de **Auditor de Controle Externo — Especialidade Ciências Contábeis**.

## Funcionalidades

- **Sincronização na Nuvem com Login Google**: entre com sua conta Google para sincronizar horas de estudo, metas semanais, marcações do Edital Verticalizado, notícias salvas e notas entre computador e celular em tempo real.
- **Cronômetro & Pomodoro Persistente**: alterne entre Cronômetro Livre, Pomodoro 50/10 ou 25/5. O tempo continua correndo mesmo ao navegar entre abas, com registro automático de horas líquidas, modalidade (*Teoria, Questões, Revisão, Lei Seca, Discursiva/Peça Técnica*) e acerto em questões.
- **Registro Manual Rápido**: adicione sessões feitas offline (PDF, livros ou simulados) com data retroativa e anotações.
- **Grade Completa & Edital Verticalizado (14 disciplinas)**: pré-carregada com **Conhecimentos Específicos** (Contabilidade Pública/MCASP, Contabilidade Geral/CPCs, AFO/LRF/Lei RJ 287/79, Análise das Demonstrações, Custos, Licitações Lei 14.133/21, Discursiva e Peça Técnica) e **Conhecimentos Básicos** (Controle Externo/Legislação TCE-RJ, Auditoria Governamental/NBASP, Análise de Dados, Direito Administrativo, Direito Constitucional, Português e Administração Pública).
- **Estatísticas & Constância**: gráfico diário de horas contra sua meta, divisão Específicos vs. Básicos, heatmap de constância das últimas 12 semanas, histórico filtrável e backup completo (exportação/importação JSON).
- **Radar TCE-RJ (Notícias)**: painel com situação atual do certame (orçamento 2027 aprovado, 40 vagas totais / 10 para Ciências Contábeis, remuneração atualizada e linha do tempo de etapas), feed curado com atualização ao vivo via `/api/news` (RSS Google News), favoritos, notas pessoais e atalhos oficiais.

## Como executar localmente

Requisitos: Node.js 22+.

```bash
npm install
npm run dev
```

Para gerar o build e rodar o servidor Node.js de produção:

```bash
npm run build
npm start
```

## Estrutura do Projeto

```text
├── index.html
├── server.js                   # Servidor Express (static dist + proxy RSS /api/news)
├── firestore.rules             # Regras de segurança por usuário (ownerId)
├── firebase-blueprint.json     # Modelo de dados das coleções
├── firebase-applet-config.json # Configuração do app Web e banco Firestore
├── public/
│   └── favicon.svg
└── src/
    ├── main.js                 # Shell, navegação, Login Google e tema claro/escuro
    ├── firebase.js             # Inicialização Firebase Auth + Firestore e tratamento de erros
    ├── components/
    │   ├── timer.js            # Painel principal, cronômetro/Pomodoro e registro manual
    │   ├── subjects.js         # Disciplinas, metas semanais e Edital Verticalizado
    │   ├── analytics.js        # Gráficos SVG, heatmap 12 semanas, histórico e backup JSON
    │   └── news.js             # Radar TCE-RJ, linha do tempo, RSS ao vivo e notas
    ├── data/
    │   ├── syllabus.js         # Edital verticalizado TCE-RJ Ciências Contábeis
    │   └── news.js             # Status oficial, links úteis, notícias curadas e fetcher RSS
    ├── state/
    │   ├── store.js            # Store sincronizado com Firestore + login sob demanda
    │   └── timerEngine.js      # Motor do cronômetro desacoplado do DOM
    ├── styles/
    │   ├── tokens.css          # Tokens de design (claro e escuro)
    │   └── main.css            # Estilos responsivos em Vanilla CSS
    └── utils/
        └── format.js           # Formatação pt-BR e sanitização HTML
```
