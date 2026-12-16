/* ======================================================================
   PSAL — criação automática dos formulários no Google Forms

   COMO USAR (2 minutos):
   1. Abra https://script.google.com no Chrome/Edge logado na conta Google
      que vai ser dona dos formulários.
   2. Clique em "Novo projeto".
   3. Apague todo o código padrão e cole este arquivo inteiro.
   4. Clique em "Executar" (botão ▶). Na primeira vez o Google pede
      autorização: "Revisar permissões" -> escolha a conta -> "Avançado"
      -> "Acessar o projeto (não seguro)" -> "Permitir".
   5. Abra o "Registro de execução" (Ctrl + Enter). Os links de edição e
      de resposta dos dois formulários aparecem lá.
      Eles também ficam em forms.google.com e na pasta "Formulários
      salvos" do seu Google Drive.

   O script cria:
   - Candidatura à Arbitragem — PSAL (22 perguntas)
   - Candidatura à Staff — PSAL (21 perguntas)

   Para criar só um deles, comente a linha correspondente no final.
   ====================================================================== */

function criarFormulariosPsal() {
  const arbitragem = construirFormulario_(
    'Candidatura à Arbitragem — PSAL',
    'Formulário de recrutamento de árbitros da PSAL (Professional South America League), liga de MPS no Roblox. O árbitro apita as partidas, garante que as regras sejam cumpridas e envia o relatório do jogo (placar, gols, assistências, cartões e destaques). Responda com sinceridade e atenção: candidaturas incompletas ou com brincadeiras serão desconsideradas. A análise é feita pela administração e o contato é feito pelo Discord informado. Ao enviar, você autoriza o uso das respostas apenas para avaliação da candidatura.',
    'Candidatura enviada. Obrigado pelo interesse em apitar pela PSAL. Vamos analisar com calma; se avançar, entraremos em contato pelo Discord informado, possivelmente com um teste prático de apito. Fique de olho no servidor e nas mensagens diretas.',
    SECOES_ARBITRAGEM,
  );

  const staff = construirFormulario_(
    'Candidatura à Staff — PSAL',
    'Formulário de recrutamento da equipe de staff da PSAL (Professional South America League), liga de MPS no Roblox. Responda com sinceridade e atenção: candidaturas incompletas ou com brincadeiras serão desconsideradas. A análise é feita pela administração e o contato é feito pelo Discord informado. Ao enviar, você autoriza o uso das respostas apenas para avaliação da candidatura.',
    'Candidatura enviada. Obrigado pelo interesse em fazer parte da staff da PSAL. Vamos analisar com calma; se avançar, entraremos em contato pelo Discord informado. Fique de olho no servidor e nas mensagens diretas.',
    SECOES_STAFF,
  );

  Logger.log('ARBITRAGEM — editar:    ' + arbitragem.getEditUrl());
  Logger.log('ARBITRAGEM — responder: ' + arbitragem.getPublishedUrl());
  Logger.log('STAFF — editar:         ' + staff.getEditUrl());
  Logger.log('STAFF — responder:      ' + staff.getPublishedUrl());
}

/* ----------------------------- montador ------------------------------- */

function construirFormulario_(titulo, descricao, confirmacao, secoes) {
  const form = FormApp.create(titulo);
  form.setDescription(descricao);
  form.setCollectEmail(true);
  form.setProgressBar(true);
  form.setConfirmationMessage(confirmacao);

  // Métodos opcionais: se o Google não aceitar, o formulário é criado do mesmo jeito.
  try { form.setLimitOneResponsePerUser(true); } catch (e) { Logger.log('aviso: ' + e.message); }
  try { form.setShowLinkToRespondAgain(false); } catch (e) { Logger.log('aviso: ' + e.message); }

  secoes.forEach(function (secao) {
    form.addPageBreakItem().setTitle(secao.titulo);

    secao.perguntas.forEach(function (q) {
      let item;

      if (q.tipo === 'curta') {
        item = form.addTextItem();
      } else if (q.tipo === 'paragrafo') {
        item = form.addParagraphTextItem();
      } else if (q.tipo === 'multipla') {
        item = form.addMultipleChoiceItem().setChoiceValues(q.opcoes);
      } else if (q.tipo === 'caixas') {
        item = form.addCheckboxItem().setChoiceValues(q.opcoes);
      } else if (q.tipo === 'lista') {
        item = form.addListItem().setChoiceValues(q.opcoes);
      } else {
        throw new Error('Tipo desconhecido: ' + q.tipo);
      }

      item.setTitle(q.titulo);
      if (q.descricao) item.setHelpText(q.descricao);
      if (q.obrigatoria) item.setRequired(true);
      if (q.outro) item.showOtherOption(true);
    });
  });

  return form;
}

/* --------------------------- dados: ARBITRAGEM ------------------------ */

const IDADE = ['Menos de 14 anos', '14 a 15 anos', '16 a 17 anos', '18 a 20 anos', '21 a 24 anos', '25 anos ou mais'];
const DIAS = ['Segunda a sexta (manhã/tarde)', 'Segunda a sexta (noite)', 'Sábado (dia)', 'Sábado (noite)', 'Domingo (dia)', 'Domingo (noite)', 'Horários variáveis'];

const SECOES_ARBITRAGEM = [
  {
    titulo: 'Identificação',
    perguntas: [
      { tipo: 'curta', titulo: 'Nome ou apelido', obrigatoria: true },
      { tipo: 'curta', titulo: 'Usuário do Discord', obrigatoria: true, descricao: 'Como você aparece no Discord (ex.: nome#0000 ou @nome).' },
      { tipo: 'curta', titulo: 'Nick no Roblox', obrigatoria: true, descricao: 'Seu nick exatamente como aparece no Roblox (ex.: NomeDeUsuario). A PSAL é uma liga de MPS (Roblox), então esse nick é obrigatório.' },
      { tipo: 'multipla', titulo: 'Faixa de idade', obrigatoria: true, opcoes: IDADE },
      { tipo: 'curta', titulo: 'Horário em que costuma estar online', obrigatoria: true, descricao: 'Ex.: Brasília (GMT-3), das 19h às 23h; fins de semana à tarde.' },
    ],
  },
  {
    titulo: 'Disponibilidade para apitar',
    perguntas: [
      { tipo: 'multipla', titulo: 'Quantas partidas por semana você consegue apitar?', obrigatoria: true, opcoes: ['1 a 2 partidas', '3 a 5 partidas', '6 a 10 partidas', 'Mais de 10 partidas', 'Depende da semana'] },
      { tipo: 'caixas', titulo: 'Dias e períodos em que você tem mais disponibilidade', obrigatoria: true, opcoes: DIAS },
      { tipo: 'multipla', titulo: 'Com quanto tempo de antecedência você consegue receber a escalação de uma partida?', obrigatoria: true, opcoes: ['Pelo menos 1 dia antes', 'Algumas horas antes', 'Só na hora, se eu estiver online', 'Não tenho disponibilidade para horário marcado'] },
      { tipo: 'multipla', titulo: 'Você tem aparelho e internet estáveis para ficar no MPS e no Discord ao mesmo tempo durante a partida?', obrigatoria: true, opcoes: ['Sim, com folga', 'Sim, mas pode cair de vez em quando', 'Não'] },
    ],
  },
  {
    titulo: 'Experiência e conhecimento',
    perguntas: [
      { tipo: 'multipla', titulo: 'Você já foi árbitro ou organizou partidas em ligas de MPS, Roblox ou outras comunidades?', obrigatoria: true, opcoes: ['Sim', 'Não'] },
      { tipo: 'paragrafo', titulo: 'Conte sobre sua experiência como árbitro', obrigatoria: true, descricao: 'Onde, por quanto tempo e quais jogos apitou. Se nunca foi árbitro, escreva "Não tenho experiência".' },
      { tipo: 'paragrafo', titulo: 'Qual sua experiência com o MPS (Roblox)?', obrigatoria: true, descricao: 'A PSAL é uma liga de MPS (Roblox). Conte há quanto tempo joga MPS, como costuma jogar e se conhece bem o jogo (posições, regras, sinais de bug ou lag).' },
      { tipo: 'multipla', titulo: 'Você sabe como funciona o relatório de uma partida (placar, gols, assistências, cartões, notas e destaques)?', obrigatoria: true, opcoes: ['Sim, já preenchi relatórios', 'Já vi como é, mas nunca preenchi', 'Não conheço'] },
    ],
  },
  {
    titulo: 'Situações de jogo',
    perguntas: [
      { tipo: 'multipla', titulo: 'Você leu as regras da PSAL e as regras de arbitragem?', obrigatoria: true, opcoes: ['Sim, li todas', 'Li por cima', 'Ainda não li'] },
      { tipo: 'paragrafo', titulo: 'Durante uma partida, um jogador reclama de um gol irregular (ex.: impedimento ou bug) e os dois times começam a discutir no chat. Como você age?', obrigatoria: true, descricao: 'Explique o que você faz na hora e o que registra depois.' },
      { tipo: 'paragrafo', titulo: 'Um dos times não aparece no horário marcado para a partida. Qual o procedimento?', obrigatoria: true, descricao: 'Quanto tempo você espera, quem você avisa e como registra a situação.' },
      { tipo: 'paragrafo', titulo: 'A partida trava ou cai no meio por bug ou lag do MPS. O que você faz?', obrigatoria: true },
      { tipo: 'paragrafo', titulo: 'Um manager oferece dinheiro ou vantagem para você "ajeitar" o relatório ou o resultado. O que você faz?', obrigatoria: true },
      { tipo: 'paragrafo', titulo: 'Você é escalado para apitar uma partida de um amigo ou de um time que você torce. O que você faz?', obrigatoria: true },
    ],
  },
  {
    titulo: 'Compromissos e motivação',
    perguntas: [
      {
        tipo: 'caixas',
        titulo: 'Declaro que li e concordo com os compromissos abaixo',
        obrigatoria: true,
        descricao: '- Apitar com imparcialidade, sem favorecer nenhum time.\n- Preencher e enviar o relatório da partida corretamente e sem alterar dados.\n- Cumprir os horários combinados e avisar com antecedência quando não puder apitar.\n- Seguir as regras da PSAL e as decisões da administração.\n- Manter sigilo sobre conversas internas e tratar todos com respeito.\n- Entender que a função é voluntária e não remunerada.\n- Entender que posso ser removido da arbitragem em caso de descumprimento.',
        opcoes: ['Sim, concordo com todos os compromissos'],
      },
      { tipo: 'paragrafo', titulo: 'Por que você quer ser árbitro da PSAL e por que deveríamos escolher você?', obrigatoria: true },
      { tipo: 'paragrafo', titulo: 'Algo mais que queira acrescentar?', obrigatoria: false },
    ],
  },
];

/* ----------------------------- dados: STAFF --------------------------- */

const SECOES_STAFF = [
  {
    titulo: 'Identificação',
    perguntas: [
      { tipo: 'curta', titulo: 'Nome ou apelido', obrigatoria: true },
      { tipo: 'curta', titulo: 'Usuário do Discord', obrigatoria: true, descricao: 'Como você aparece no Discord (ex.: nome#0000 ou @nome).' },
      { tipo: 'curta', titulo: 'Nick no Roblox', obrigatoria: true, descricao: 'Seu nick exatamente como aparece no Roblox (ex.: NomeDeUsuario). A PSAL é uma liga de MPS (Roblox), então esse nick é obrigatório.' },
      { tipo: 'multipla', titulo: 'Faixa de idade', obrigatoria: true, opcoes: IDADE },
      { tipo: 'curta', titulo: 'Horário em que costuma estar online', obrigatoria: true, descricao: 'Ex.: Brasília (GMT-3), das 19h às 23h; fins de semana à tarde.' },
    ],
  },
  {
    titulo: 'Cargo e disponibilidade',
    perguntas: [
      { tipo: 'multipla', titulo: 'Qual cargo você pretende?', obrigatoria: true, outro: true, opcoes: ['Moderação (Discord: regras, punições, conflitos)', 'Suporte (atendimento de tickets e dúvidas)', 'Resultados e tabelas (lançar partidas e conferir relatórios)', 'Mídia e divulgação (artes, posts, redes sociais)', 'Organização de eventos e competições', 'Estou aberto a qualquer função'] },
      { tipo: 'multipla', titulo: 'Quantas horas por semana você pode dedicar à staff?', obrigatoria: true, opcoes: ['Menos de 5 horas', '5 a 10 horas', '11 a 20 horas', 'Mais de 20 horas'] },
      { tipo: 'caixas', titulo: 'Dias e períodos em que você tem mais disponibilidade', obrigatoria: true, opcoes: DIAS },
      { tipo: 'multipla', titulo: 'Disponibilidade para atender chamados urgentes (partida com problema, briga no chat) fora do seu horário', obrigatoria: true, opcoes: ['Sim, sempre que estiver online', 'Sim, se for avisado com antecedência', 'Só em casos raros', 'Não'] },
    ],
  },
  {
    titulo: 'Experiência',
    perguntas: [
      { tipo: 'multipla', titulo: 'Você já foi staff ou moderador em algum servidor, liga ou comunidade?', obrigatoria: true, opcoes: ['Sim', 'Não'] },
      { tipo: 'paragrafo', titulo: 'Conte sobre sua experiência anterior', obrigatoria: true, descricao: 'Onde, por quanto tempo e o que você fazia. Se nunca foi staff, escreva "Não tenho experiência".' },
      { tipo: 'paragrafo', titulo: 'Qual sua experiência com o MPS (Roblox) e com ligas de futebol?', obrigatoria: true, descricao: 'A PSAL é uma liga de MPS (Roblox). Conte há quanto tempo você joga MPS, como costuma jogar (posição, estilo) e se já participou ou organizou ligas e campeonatos.' },
      { tipo: 'multipla', titulo: 'Familiaridade com ferramentas de trabalho (Discord, Planilhas, Formulários)', obrigatoria: true, opcoes: ['Sim, com tranquilidade', 'Sim, o básico', 'Pouco', 'Não'] },
    ],
  },
  {
    titulo: 'Situações e regras',
    perguntas: [
      { tipo: 'multipla', titulo: 'Você leu as regras da PSAL e da staff?', obrigatoria: true, opcoes: ['Sim, li todas', 'Li por cima', 'Ainda não li'] },
      { tipo: 'paragrafo', titulo: 'Um jogador abre um ticket dizendo que perdeu a partida por um bug do jogo e pede para anular o resultado. Como você conduz o atendimento?', obrigatoria: true, descricao: 'Explique o que você pergunta, o que verifica e como decide.' },
      { tipo: 'paragrafo', titulo: 'Dois membros começam uma discussão ofensiva no chat geral. Como você age?', obrigatoria: true },
      { tipo: 'paragrafo', titulo: 'Um amigo seu pede para você "dar um jeitinho" em uma punição ou em um resultado. O que você faz?', obrigatoria: true },
      { tipo: 'paragrafo', titulo: 'Um manager oferece dinheiro ou vantagem por um resultado favorável. O que você faz?', obrigatoria: true },
    ],
  },
  {
    titulo: 'Compromissos e motivação',
    perguntas: [
      {
        tipo: 'caixas',
        titulo: 'Declaro que li e concordo com os compromissos abaixo',
        obrigatoria: true,
        descricao: '- Seguir as regras da PSAL e as diretrizes internas da staff.\n- Manter sigilo sobre conversas e decisões internas.\n- Não usar o cargo para benefício próprio ou de amigos.\n- Tratar todos os membros com respeito, mesmo em conflitos.\n- Entender que a vaga é voluntária e não remunerada.\n- Entender que posso ser removido da staff em caso de descumprimento.',
        opcoes: ['Sim, concordo com todos os compromissos'],
      },
      { tipo: 'paragrafo', titulo: 'Por que você quer entrar na staff da PSAL e por que deveríamos escolher você?', obrigatoria: true },
      { tipo: 'paragrafo', titulo: 'Algo mais que queira acrescentar?', obrigatoria: false },
    ],
  },
];
