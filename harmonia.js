/* ============================================================
   HARMONIA.JS — as regras musicais do Ajudante do Músico
   ------------------------------------------------------------
   ESTE É O ARQUIVO PARA VOCÊ MEXER.
   Ele não tem nada de tela, botão ou desenho: só música.

   Como ler:
   - Tudo é escrito em GRAUS (I, II, V...) e não em nomes de
     acorde. Por isso funciona em qualquer tom automaticamente.
   - "peso" = quão comum é esse caminho no samba/pagode.
     Peso maior => círculo maior na tela.
     Você pode mudar qualquer peso livremente.
   - "confirmar: true" marca uma regra que eu NÃO tenho certeza
     se é prática corrente no estilo. Aparece avisado na tela.
     Me diga se está certo ou errado e eu ajusto.
   ============================================================ */

const Harmonia = (function () {

  /* ---------- 1. As notas ---------- */
  // Usamos sustenidos como padrão. Os bemóis equivalentes ficam
  // guardados para escrever o nome certo em cada tom.
  const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  const EQUIVALENTES = {
    'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb'
  };

  // Tons que se escrevem com bemol por convenção.
  const TONS_COM_BEMOL = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'];

  /* O tom usa bemol? Conferimos pela escrita COM BEMOL da tônica.
     Antes conferíamos pela escrita com sustenido (D#), que nunca
     achava 'Eb' na lista: 7 dos 24 tons (Bb, Eb, Ab, Db, Gb maiores;
     Bbm, Ebm menores) saíam com sustenido errado — Mib maior
     mostrava A#7 e G# em vez de Bb7 e Ab. Bug latente que só
     apareceu quando o seletor de tom passou a ser editável. */
  function tomUsaBemol(tonica, modo) {
    const nome = nomeDaNota(tonica, true);
    return TONS_COM_BEMOL.includes(modo === 'menor' ? nome + 'm' : nome);
  }

  /* ---------- 2. Os tipos de acorde ---------- */
  // intervalos = distância em semitons a partir da fundamental.
  // Isso é teoria fixa, não opinião: não precisa mexer.
  /* A ORDEM DESTA LISTA É A ORDEM DO MENU "TIPO" NA TELA.
     O primeiro (maior simples) é o padrão: aparece só como "C".

     sufixo   -> como o site escreve o acorde
     aliases  -> outras formas de escrever que o site entende ao digitar
     intervalos -> semitons a partir da fundamental (teoria fixa)
     samba    -> true nos tipos mais usados no samba/pagode (só informativo) */
  const TIPOS = {
    'maj':   { sufixo: '',       intervalos: [0, 4, 7],        nome: 'maior (simples)', samba: true,
               aliases: ['M', 'maj', 'major', 'maior'] },
    'm':     { sufixo: 'm',      intervalos: [0, 3, 7],        nome: 'menor (simples)', samba: true,
               aliases: ['min', '-', 'menor'] },
    '7':     { sufixo: '7',      intervalos: [0, 4, 7, 10],    nome: 'com sétima (dominante)', samba: true,
               aliases: ['dom', 'dominante'] },
    'maj7':  { sufixo: '7M',     intervalos: [0, 4, 7, 11],    nome: 'maior com sétima maior', samba: true,
               aliases: ['maj7', 'M7', '7maj', 'Δ', '^', '^7'] },
    'm7':    { sufixo: 'm7',     intervalos: [0, 3, 7, 10],    nome: 'menor com sétima', samba: true,
               aliases: ['min7', '-7', 'm7-', 'menor7'] },
    'm7b5':  { sufixo: 'm7(b5)', intervalos: [0, 3, 6, 10],    nome: 'meio-diminuto', samba: true,
               // 'm7(5-)' é a escrita brasileira usual (sinal DENTRO do
               // parêntese). Tem que ser aceita como as outras.
               aliases: ['m7b5', 'ø', 'ø7', 'm7-5', 'm7(5b)', 'm7(5-)', 'halfdim'] },
    'dim7':  { sufixo: '°7',     intervalos: [0, 3, 6, 9],     nome: 'diminuto com sétima', samba: true,
               // Atenção: '°' sozinho NÃO é apelido de °7. Ele significa a
               // tríade diminuta (C°), que é outro acorde. Não confundir.
               aliases: ['dim7', 'o7', 'º7', 'dim7º'] },
    'dim':   { sufixo: '°',      intervalos: [0, 3, 6],        nome: 'diminuto (tríade)', samba: true,
               aliases: ['dim', 'o', 'º'] },
    '6':     { sufixo: '6',      intervalos: [0, 4, 7, 9],     nome: 'maior com sexta', samba: true,
               aliases: ['maj6', 'M6'] },
    'm6':    { sufixo: 'm6',     intervalos: [0, 3, 7, 9],     nome: 'menor com sexta', samba: true,
               aliases: ['min6', '-6'] },
    'sus4':  { sufixo: 'sus4',   intervalos: [0, 5, 7],        nome: 'suspenso (quarta no lugar da terça)', samba: true,
               aliases: ['sus', '4', 'sus7'] },
    '9':     { sufixo: '9',      intervalos: [0, 4, 7, 10, 14],nome: 'com nona', samba: true,
               aliases: ['dom9', '7(9)', '79'] },
    '7b9':   { sufixo: '7(b9)',  intervalos: [0, 4, 7, 10, 1], nome: 'com sétima e nona menor', samba: true,
               aliases: ['7b9', '7(-9)', '7-9'] },
    '7#9':   { sufixo: '7(#9)',  intervalos: [0, 4, 7, 10, 3], nome: 'com sétima e nona aumentada',
               aliases: ['7#9', '7(+9)'] },
    '7b5':   { sufixo: '7(b5)',  intervalos: [0, 4, 6, 10],    nome: 'com sétima e quinta diminuta',
               aliases: ['7b5', '7-5', '7(5b)'] },
    '7#5':   { sufixo: '7(#5)',  intervalos: [0, 4, 8, 10],    nome: 'com sétima e quinta aumentada',
               aliases: ['7#5', '7+5', '7aug', '7+', 'aug7'] },
    'm9':    { sufixo: 'm9',     intervalos: [0, 3, 7, 10, 14],nome: 'menor com nona',
               aliases: ['min9', '-9'] },
    'm(maj7)':{ sufixo: 'm(7M)', intervalos: [0, 3, 7, 11],    nome: 'menor com sétima maior',
               aliases: ['m7M', 'mmaj7', 'mM7', '-maj7', 'm(7maj)'] },
    '6/9':   { sufixo: '6/9',    intervalos: [0, 4, 7, 9, 14], nome: 'com sexta e nona',
               aliases: ['69', '6(9)', 'add69'] },
    'add9':  { sufixo: 'add9',   intervalos: [0, 4, 7, 14],    nome: 'maior com nona acrescentada',
               aliases: ['add2', '(9)', '2'] },
    'aug':   { sufixo: 'aug',    intervalos: [0, 4, 8],        nome: 'aumentado (tríade)',
               // '+5' e não '#5': em "C#5" o sustenido pertence à nota (C#),
               // então o apelido precisa começar pelo sinal de mais.
               aliases: ['+', '+5', 'aum', '(#5)'] },
    'sus2':  { sufixo: 'sus2',   intervalos: [0, 2, 7],        nome: 'suspenso (segunda no lugar da terça)',
               aliases: ['2sus'] },
    '7sus4': { sufixo: '7sus4',  intervalos: [0, 5, 7, 10],    nome: 'dominante suspenso',
               aliases: ['sus47', '7sus'] },
    '13':    { sufixo: '13',     intervalos: [0, 4, 7, 10, 21],nome: 'com décima terceira',
               aliases: ['7(13)', 'dom13'] }
  };

  /* ---------- 3. O campo harmônico ---------- */
  // Que acorde nasce em cada grau de cada modo.
  // graus = semitons acima da tônica.
  const CAMPO_MAIOR = [
    { grau: 'I',    semitom: 0,  tipo: 'maj7' },
    { grau: 'II',   semitom: 2,  tipo: 'm7' },
    { grau: 'III',  semitom: 4,  tipo: 'm7' },
    { grau: 'IV',   semitom: 5,  tipo: 'maj7' },
    { grau: 'V',    semitom: 7,  tipo: '7' },
    { grau: 'VI',   semitom: 9,  tipo: 'm7' },
    { grau: 'VII',  semitom: 11, tipo: 'm7b5' }
  ];

  const CAMPO_MENOR = [
    { grau: 'I',    semitom: 0,  tipo: 'm7' },
    { grau: 'II',   semitom: 2,  tipo: 'm7b5' },
    { grau: 'III',  semitom: 3,  tipo: 'maj7' },
    { grau: 'IV',   semitom: 5,  tipo: 'm7' },
    { grau: 'V',    semitom: 7,  tipo: 'm7' },
    { grau: 'VI',   semitom: 8,  tipo: 'maj7' },
    { grau: 'VII',  semitom: 10, tipo: '7' }
  ];

  /* ============================================================
     4. AS SUGESTÕES — A PARTE QUE VOCÊ VAI QUERER AJUSTAR
     ------------------------------------------------------------
     Cada linha diz: "estando neste acorde, este outro é uma
     boa continuação, por este motivo, com este peso".

     Campos:
       de      -> grau de onde você está saindo
       para    -> grau para onde vai
       tipo    -> tipo de acorde (veja TIPOS acima)
       funcao  -> nome curto que aparece na bolha
       porque  -> frase curta explicando o movimento
       peso    -> 1 a 10. Maior = círculo maior.
       confirmar (opcional) -> true quando eu não tenho certeza
                              se é prática do samba/pagode.
     ============================================================ */

  /* Campo opcional nas regras: qualidade
     'menor' | 'dominante' | 'maior'
     Sem este campo a regra vale para qualquer tipo naquele grau
     (comportamento antigo). Com ele, a regra so vale quando o acorde
     ATUAL tem essa natureza. Ex.: Em7 e E7 estao os dois no III grau,
     mas pedem continuacoes diferentes.
     A natureza vem de papelDoAcorde(), abaixo. */

  const REGRAS_MAIOR = [
    // --- Do I (a casa) ---
    { de: 'I', para: 'V',   tipo: '7',    peso: 10, funcao: 'Dominante',
      porque: 'O caminho mais batido: a tensão do V pede a volta pra casa.' },
    { de: 'I', para: 'IV',  tipo: 'maj',  peso: 9,  funcao: 'Subdominante',
      porque: 'O IV simples, sem sétima. Som mais aberto, muito usado em samba de roda e pagode.' },
    { de: 'I', para: 'V',   tipo: 'maj',  peso: 6,  funcao: 'Dominante simples',
      porque: 'V sem sétima: menos tensão, cara de partido alto e refrão cantado.' },
    { de: 'I', para: 'VI',  tipo: 'm',    peso: 7,  funcao: 'Relativo menor',
      porque: 'VI menor simples, sem sétima. Mesma função, som mais seco.' },
    { de: 'I', para: 'II',  tipo: 'm',    peso: 6,  funcao: 'Preparação (2-5-1)',
      porque: 'II menor simples arma o 2-5-1 do jeito mais direto.' },
    { de: 'I', para: '#I',  tipo: 'dim7', peso: 6,  funcao: 'Diminuto de passagem',
      porque: 'Sobe meio tom em direção ao II. Clássico cromatismo de samba e choro.' },
    { de: 'I', para: 'III', tipo: '7',    peso: 6,  funcao: 'Dominante secundário',
      porque: 'III com sétima é o dominante do VI: puxa pro relativo menor.' },
    { de: 'I', para: 'VI',  tipo: 'm7',   peso: 9,  funcao: 'Relativo menor',
      porque: 'Mesma família do I, dá aquele balanço triste-sem-sair-do-tom.' },
    { de: 'I', para: 'II',  tipo: 'm7',   peso: 9,  funcao: 'Preparação (2-5-1)',
      porque: 'Começa o II-V-I, a cadência mais usada no samba.' },
    { de: 'I', para: 'IV',  tipo: 'maj7', peso: 8,  funcao: 'Subdominante',
      porque: 'Abre a frase, sensação de sair pra passear.' },
    { de: 'I', para: 'III', tipo: 'm7',   peso: 6,  funcao: 'Mediante',
      porque: 'Descida suave, muito usada em refrão de pagode.' },
    { de: 'I', para: 'II',  tipo: '7',    peso: 7,  funcao: 'Dominante secundário',
      porque: 'Vira dominante do V: prepara uma chegada mais forte.' },
    { de: 'I', para: 'I',   tipo: '7',    peso: 5,  funcao: 'Dominante secundário',
      porque: 'O próprio I com sétima puxa pro IV. Jeito clássico de abrir a segunda parte.' },
    { de: 'I', para: 'VII', tipo: 'm7b5', peso: 4,  funcao: 'Meio-diminuto do tom',
      porque: 'Cor do VII grau, costuma aparecer descendo pro VI.' },
    { de: 'I', para: 'IV',  tipo: 'm7',   peso: 5,  funcao: 'Empréstimo modal',
      porque: 'IV menor emprestado do tom menor. Aquele suspiro de fim de frase.',
      confirmar: true },
    { de: 'I', para: 'bVII',tipo: '7',    peso: 4,  funcao: 'Empréstimo modal',
      porque: 'bVII emprestado do modo mixolídio, cor de samba mais moderno.',
      bemol: true, confirmar: true },
    { de: 'I', para: 'IV',  tipo: 'm',    peso: 5,  funcao: 'Empréstimo modal',
      porque: 'IV menor simples, emprestado do tom menor. Suspiro de fim de frase.',
      confirmar: true },
    { de: 'I', para: 'bVI', tipo: 'maj7', peso: 3,  funcao: 'Empréstimo modal',
      porque: 'bVI maior emprestado do tom menor. Cor mais dramática, menos frequente.',
      bemol: true, confirmar: true },
    { de: 'I', para: 'V',   tipo: 'sus4', peso: 4,  funcao: 'Dominante suspenso',
      porque: 'V com a quarta no lugar da terça: segura a resolução por um instante.' },

    // --- Do II (preparação) ---
    { de: 'II', para: 'V',   tipo: '7',    peso: 10, funcao: 'Dominante (2-5-1)',
      porque: 'Fecha a preparação: II-V é o par mais natural do estilo.' },
    { de: 'II', para: 'V',   tipo: '7b9',  peso: 7,  funcao: 'Dominante alterado',
      porque: 'Mesmo V, com nona menor: mais tempero pra resolver.' },
    { de: 'II', para: 'I',   tipo: 'maj7', peso: 5,  funcao: 'Retorno direto',
      porque: 'Volta pra casa sem passar pelo V.' },
    { de: 'II', para: 'IV',  tipo: 'maj7', peso: 5,  funcao: 'Subdominante',
      porque: 'Dois acordes da mesma função, troca de cor sem tensão.' },
    { de: 'II', para: 'bII', tipo: 'maj7', peso: 4,  funcao: 'Substituto do V',
      porque: 'Substituição por trítono: desce meio tom até o I.',
      confirmar: true },
    { de: 'II', para: 'bII', tipo: '7',    peso: 5,  funcao: 'Substituto do V',
      porque: 'Dominante substituto: fica a meio tom do I e desce resolvendo.' },
    { de: 'II', para: '#II', tipo: 'dim7', peso: 6,  funcao: 'Diminuto de passagem',
      porque: 'Liga o II ao III por meio tom, ou empurra pro V. Cromatismo típico do estilo.' },
    { de: 'II', para: 'V',   tipo: '9',    peso: 6,  funcao: 'Dominante com nona',
      porque: 'Mesmo V, mais colorido com a nona. Muito comum em pagode mais moderno.' },
    { de: 'II', para: 'V',   tipo: 'sus4', peso: 4,  funcao: 'Dominante suspenso',
      porque: 'Segura a chegada no V antes de resolver.' },
    { de: 'II', para: 'I',   tipo: 'maj',  peso: 5,  funcao: 'Retorno direto',
      porque: 'Volta pra casa sem sétima, som mais simples.' },

    // --- Do V (tensão) ---
    { de: 'V', para: 'I',   tipo: 'maj7', peso: 10, funcao: 'Resolução',
      porque: 'A tensão volta pra casa. Cadência principal.' },
    { de: 'V', para: 'I',   tipo: '6',    peso: 7,  funcao: 'Resolução',
      porque: 'Mesma chegada, com sexta: som mais solto, cara de samba.' },
    { de: 'V', para: 'VI',  tipo: 'm7',   peso: 7,  funcao: 'Cadência de engano',
      porque: 'Engana o ouvido: em vez do I, cai no relativo menor.' },
    { de: 'V', para: 'IV',  tipo: 'maj7', peso: 5,  funcao: 'Subdominante',
      porque: 'Recua a tensão em vez de resolver.' },
    { de: 'V', para: 'II',  tipo: 'm7',   peso: 5,  funcao: 'Reinício do 2-5-1',
      porque: 'Volta pra preparação e recomeça o ciclo.' },
    { de: 'V', para: 'III', tipo: '7',    peso: 5,  funcao: 'Dominante secundário',
      porque: 'Vira dominante do VI, alonga a frase antes de resolver.' },
    /* CICLO DE QUARTAS COM DOMINANTES — vale de QUALQUER natureza.
       Antes estas regras so valiam quando o acorde atual ja era
       dominante. Mas a cadeia se entra de triade tambem: os exercicios
       em Fa mostram F -> D7 (I -> VI7) e Dm -> G7 (VIm -> II7).
       Por isso o campo "qualidade" foi retirado daqui. */
    { de: 'V', para: 'I',   tipo: '7',    peso: 6,
      funcao: 'Ciclo de quartas',
      porque: 'O I com setima continua a descida em quarta e puxa pro IV: G7-C7-F.' },
    { de: 'V', para: 'I',   tipo: 'maj',  peso: 8,  funcao: 'Resolução simples',
      porque: 'Volta pra casa no acorde mais simples. Jeito direto de fechar a frase.' },
    { de: 'V', para: '#V',  tipo: 'dim7', peso: 5,  funcao: 'Diminuto de passagem',
      porque: 'Liga o V ao VI subindo meio tom. Cromatismo muito usado no estilo.' },
    { de: 'V', para: 'bVII',tipo: '7',    peso: 4,  funcao: 'Empréstimo modal',
      porque: 'bVII com sétima, cor mixolídia. Caminho menos óbvio depois do V.',
      bemol: true, confirmar: true },

    /* V como DOMINANTE (G7): a tensao pede resolucao no I.
       V como MENOR (Gm7, emprestado): nao tem essa pressa. */
    { de: 'V', para: 'I',   tipo: 'maj7', peso: 10, qualidade: 'dominante',
      funcao: 'Resolução do dominante',
      porque: 'O V com setima e o dominante do tom: a tensao volta pra casa. G7-C.' },
    { de: 'V', para: 'I',   tipo: '6',    peso: 8,  qualidade: 'dominante',
      funcao: 'Resolução com sexta',
      porque: 'Mesma chegada ao I, com sexta: som mais solto, cara de samba.' },
    { de: 'V', para: 'VI',  tipo: 'm7',   peso: 7,  qualidade: 'dominante',
      funcao: 'Cadência de engano',
      porque: 'Engana o ouvido: em vez do I, cai no relativo menor.' },
    { de: 'V', para: 'IV',  tipo: 'm7',   peso: 5,  qualidade: 'menor',
      funcao: 'Movimento de quarta',
      porque: 'V menor pro IV menor: descida suave, sem tensao de dominante.',
      confirmar: true },
    { de: 'V', para: 'I',   tipo: 'maj7', peso: 6,  qualidade: 'menor',
      funcao: 'Retorno',
      porque: 'V menor nao exige resolucao, mas voltar pra casa continua natural.',
      confirmar: true },

    // --- Do VI (relativo menor) ---
    { de: 'VI', para: 'II',  tipo: 'm7',   peso: 9,  funcao: 'Preparação (2-5-1)',
      porque: 'Cai na preparação: VI-II-V-I é o esqueleto de muito samba.' },
    { de: 'VI', para: 'IV',  tipo: 'maj7', peso: 7,  funcao: 'Subdominante',
      porque: 'Movimento de quarta, bem cantável.' },
    { de: 'VI', para: 'V',   tipo: '7',    peso: 7,  funcao: 'Dominante',
      porque: 'Vai direto pra tensão.' },
    { de: 'VI', para: 'III', tipo: '7',    peso: 6,  funcao: 'Dominante secundário',
      porque: 'Dominante do II: cria um 2-5-1 dentro do 2-5-1.' },
    /* CICLO DE QUARTAS COM DOMINANTES: VI7-II7-V7-I (A7-D7-G7-C).
       Um dos esqueletos do samba. Documentado em "Pode Sorrir"
       (Nelson Cavaquinho): A7 - A7/G - D7/A - G7 - C.
       Faltavam os dois elos das pontas; so o II7-V7 existia. */
    { de: 'VI', para: 'II',  tipo: '7',    peso: 8,
      funcao: 'Ciclo de quartas',
      porque: 'Dominante descendo em quarta: A7-D7-G7-C, cadeia muito usada no samba. Vale vindo do VI menor tambem (Dm-G7 em Fa).' },
    /* O VI vira dominante para puxar o II: e o "quadradinho"
       F - D7 - Gm - C7 dos exercicios, e o Am - D7 de "O Meu Lugar".
       Vindo de triade maior ou menor isto nunca aparecia antes. */
    { de: 'I', para: 'VI',  tipo: '7',    peso: 7,
      funcao: 'Ciclo de quartas',
      porque: 'O VI com setima arma a descida em quarta: F-D7-Gm-C7, o quadradinho.' },
    { de: 'III', para: 'VI', tipo: '7',   peso: 6,
      funcao: 'Ciclo de quartas',
      porque: 'O III menor vira caminho de dominantes: Am7-D7-Gm7-C7-F, a volta longa.' },
    { de: 'VI', para: 'I',   tipo: 'maj7', peso: 6,  funcao: 'Retorno',
      porque: 'Volta pra casa pelo caminho curto.' },
    { de: 'VI', para: 'bVII',tipo: 'maj7',peso: 4,  funcao: 'Empréstimo modal',
      porque: 'bVII maior, cor emprestada do modo menor natural.',
      confirmar: true },
    { de: 'VI', para: '#VI', tipo: 'dim7', peso: 5,  funcao: 'Diminuto de passagem',
      porque: 'Liga o VI ao VII por meio tom, ou volta pro V. Cromatismo de samba.' },
    // O VII meio-diminuto é o II do III: VI-VII-III arma um 2-5-1 menor
    // apontando pro relativo maior do IV (Em em Dó). Movimento consolidado
    // de harmonia funcional; a frequência no estilo ainda é a confirmar.
    { de: 'VI', para: 'VII', tipo: 'm7b5', peso: 6,  funcao: 'Preparação (2-5-1 menor)',
      porque: 'O VII meio-diminuto prepara o III: VI-VII-III é um 2-5-1 menor dentro do tom maior.',
      confirmar: true },
    { de: 'VI', para: 'IV',  tipo: 'm',    peso: 5,  funcao: 'Empréstimo modal',
      porque: 'IV menor simples dentro do tom maior: aquele suspiro antes do I.',
      confirmar: true },
    { de: 'VI', para: 'II',  tipo: 'm',    peso: 6,  funcao: 'Preparação simples',
      porque: 'II menor sem sétima, preparação mais seca do 2-5-1.' },
    { de: 'VI', para: 'V',   tipo: 'maj',  peso: 5,  funcao: 'Dominante simples',
      porque: 'V sem sétima depois do relativo menor: tensão mais leve.' },

    // --- Do IV (subdominante) ---
    { de: 'IV', para: 'I',   tipo: 'maj7', peso: 8,  funcao: 'Cadência plagal',
      porque: 'Volta pra casa pelo IV, o "amém" da harmonia.' },
    { de: 'IV', para: 'V',   tipo: '7',    peso: 8,  funcao: 'Dominante',
      porque: 'IV-V-I, subida clássica.' },
    { de: 'IV', para: 'II',  tipo: 'm7',   peso: 6,  funcao: 'Preparação',
      porque: 'Mesma função, troca de cor antes do V.' },
    { de: 'IV', para: 'IV',  tipo: 'm7',   peso: 6,  funcao: 'Empréstimo modal',
      porque: 'O IV vira menor: aquele aperto no peito antes de voltar ao I.',
      confirmar: true },
    { de: 'IV', para: 'VII', tipo: '7',    peso: 5,  funcao: 'Dominante secundário',
      porque: 'Dominante do III, caminho menos obvio.' },
    /* IV -> III7 (F -> E7): desce meio tom e cai no dominante do VI,
       que resolve no relativo menor. F-E7-Am fecha a frase.
       Documentado em "Pode Sorrir" (Nelson Cavaquinho). */
    { de: 'IV', para: 'III', tipo: '7',    peso: 7,  funcao: 'Descida ao dominante do VI',
      porque: 'Desce meio tom do IV pro III com setima, que puxa pro relativo menor: F-E7-Am.' },
    { de: 'IV', para: 'III', tipo: 'm7',   peso: 5,  funcao: 'Descida suave',
      porque: 'Mesma descida de meio tom, mas o III menor nao exige resolucao.' },
    { de: 'IV', para: '#IV', tipo: 'dim7', peso: 6,  funcao: 'Diminuto de passagem',
      porque: 'Liga o IV ao V subindo meio tom. Um dos cromatismos mais usados no samba.' },
    { de: 'IV', para: 'I',   tipo: 'maj',  peso: 7,  funcao: 'Cadência plagal simples',
      porque: 'Volta pra casa pelo IV, nos dois acordes simples. Som de refrão cantado.' },
    { de: 'IV', para: 'V',   tipo: 'maj',  peso: 6,  funcao: 'Dominante simples',
      porque: 'IV-V nos acordes simples, subida direta sem sétimas.' },
    { de: 'IV', para: 'IV',  tipo: 'm',    peso: 5,  funcao: 'Empréstimo modal',
      porque: 'O IV vira menor simples: aperto no peito antes de voltar ao I.',
      confirmar: true },

    // --- Do III ---
    { de: 'III', para: 'VI',  tipo: 'm7',   peso: 9,  funcao: 'Movimento de quarta',
      porque: 'III-VI é o par mais comum depois do III.' },
    { de: 'III', para: 'IV',  tipo: 'maj7', peso: 7,  funcao: 'Subdominante',
      porque: 'Sobe meio tom, ligação suave.' },
    { de: 'III', para: 'II',  tipo: 'm7',   peso: 6,  funcao: 'Preparação',
      porque: 'Desce pro II e arma o 2-5-1.' },
    { de: 'III', para: 'III', tipo: '7',    peso: 6,  funcao: 'Dominante secundário',
      porque: 'III com sétima é o dominante do VI.' },
    { de: 'III', para: '#III', tipo: 'dim7', peso: 5,  funcao: 'Diminuto de passagem',
      porque: 'Liga o III ao IV por meio tom. Cromatismo de ligação suave.' },
    { de: 'III', para: 'VI',  tipo: 'm',    peso: 7,  funcao: 'Movimento de quarta',
      porque: 'III-VI nos acordes simples: par natural, som mais aberto.' },

    /* --- Regras que dependem da NATUREZA do acorde, nao so do grau ---
       Em7 e E7 estao os dois no III grau, mas nao pedem a mesma saida:
       o menor desce suave, o dominante exige resolucao. O campo
       "qualidade" liga cada regra a uma natureza. */

    // III como DOMINANTE (E7): precisa resolver no VI.
    { de: 'III', para: 'VI',  tipo: 'm7',   peso: 10, qualidade: 'dominante',
      funcao: 'Resolução do dominante secundário',
      porque: 'O III com setima e o V7 do VI: a tensao pede o relativo menor. E7-Am.' },
    { de: 'III', para: 'VI',  tipo: 'm6',   peso: 6,  qualidade: 'dominante',
      funcao: 'Resolução com sexta',
      porque: 'Mesma chegada ao VI, com sexta: cor mais solta, cara de samba.',
      confirmar: true },
    { de: 'III', para: 'VI',  tipo: 'm',    peso: 7,  qualidade: 'dominante',
      funcao: 'Resolução simples',
      porque: 'Chegada ao VI sem setima, jeito direto de fechar a frase.' },
    { de: 'III', para: 'II',  tipo: 'm7',   peso: 5,  qualidade: 'dominante',
      funcao: 'Recuo antes de resolver',
      porque: 'Em vez de resolver ja, recua pro II e arma um 2-5-1 maior.' },

    // III como MENOR (Em7): descida suave, sem pressa de resolver.
    { de: 'III', para: 'VI',  tipo: 'm7',   peso: 9,  qualidade: 'menor',
      funcao: 'Movimento de quarta',
      porque: 'III menor pro VI menor: par natural, sem tensao de dominante.' },
    { de: 'III', para: 'IV',  tipo: 'maj7', peso: 8,  qualidade: 'menor',
      funcao: 'Subdominante',
      porque: 'Sobe meio tom do III menor pro IV: ligacao suave, muito cantavel.' },
    { de: 'III', para: 'II',  tipo: 'm7',   peso: 7,  qualidade: 'menor',
      funcao: 'Preparação',
      porque: 'Desce pro II e arma o 2-5-1 de volta pra casa.' },
    { de: 'III', para: 'I',   tipo: 'maj7', peso: 5,  qualidade: 'menor',
      funcao: 'Retorno',
      porque: 'Volta direto pra casa pelo caminho curto.' },

    /* VI -> VII7: o B7 depois do Am. O VII com setima e o V7 do III
       (em Do maior: B7 e o dominante de Em). Entao Am-B7-Em e um
       2-5-1 menor apontando pro III, diferente do Am-Bm7(b5)-Em7.
       Movimento valido de harmonia funcional; a frequencia no
       samba/pagode ainda e a confirmar. */
    /* Peso 7, nao 6: com 6 ele empatava com E7, C7M, Bm7(b5) e Dm,
       e no empate ganha quem foi escrito primeiro no arquivo. Como
       esta regra e a ultima do bloco do VI, o B7 caia em 9o lugar de
       15 e a tela (que mostra 8) escondia ele atras do "Ver mais".
       Voce pediu explicitamente que depois do Am aparecessem os dois,
       Bm7(b5) e B7. Peso 7 e o mesmo de outros movimentos documentados
       em musica real (F-E7). Segue marcado "a confirmar": a frequencia
       no estilo ainda depende do seu ouvido. */
    { de: 'VI', para: 'VII', tipo: '7',    peso: 7,  funcao: 'Dominante do III',
      porque: 'O VII com setima e o V7 do III: Am-B7-Em, um 2-5-1 menor apontando pro Mi. Em "Pode Sorrir" aparece como Am-B7/F#-Bm7(b5).',
      confirmar: true },
    { de: 'VI', para: 'VII', tipo: '7b9',  peso: 4,  funcao: 'Dominante alterado do III',
      porque: 'Mesmo B7, com nona menor: mais tempero pra chegar no Em.',
      confirmar: true },

    // --- Do VII meio-diminuto ---
    /* O VII meio-diminuto tem DUAS saídas naturais, e as duas precisam
       aparecer:
         - como II do III  -> VII-III (Em7), 2-5 menor no relativo;
         - como II do VI   -> VII-V7-I menor (Bm7(b5)-E7-Am), o 2-5-1
           menor mais clássico. Faltava esta segunda. */
    /* Atenção ao grau: em Dó maior o III é Mi e o VI é Lá.
       O dominante do VI (Lá) é o Mi = III grau. Por isso 'para: III'. */
    { de: 'VII', para: 'III', tipo: '7',    peso: 9,  funcao: 'Dominante (2-5-1 menor)',
      porque: 'O VII meio-diminuto prepara o V7 do relativo menor: Bm7(b5)-E7-Am, o 2-5-1 menor mais clássico.' },
    { de: 'VII', para: 'III', tipo: '7b9',  peso: 7,  funcao: 'Dominante alterado',
      porque: 'Mesmo V7 do VI, com nona menor: tempero clássico pra resolver no menor.' },
    { de: 'VII', para: 'III', tipo: 'maj',  peso: 4,  funcao: 'Dominante simples',
      porque: 'V sem sétima: chegada mais seca ao relativo menor.' },
    { de: 'VII', para: 'III', tipo: 'm7',   peso: 8,  funcao: 'Resolução de 2-5',
      porque: 'VII-III é um 2-5 menor dentro do tom maior.' },
    { de: 'VII', para: 'VI',  tipo: 'm7',   peso: 6,  funcao: 'Descida',
      porque: 'Desce meio tom, ligação cromática.' },
    { de: 'VII', para: 'I',   tipo: 'maj7', peso: 5,  funcao: 'Retorno',
      porque: 'Sobe meio tom direto pra casa.' },

    /* ============================================================
       SAIDA DOS DIMINUTOS DE PASSAGEM
       ------------------------------------------------------------
       NAO ha regras de saida de diminuto nesta lista, de proposito.
       Elas ficam dentro de sugerir(), num mecanismo geral que olha a
       NATUREZA do acorde (diminuto) e nao o rotulo do grau.

       Dois motivos, ambos descobertos testando:

       1) Escrever "de:'#I'" contaminava os outros acordes. C#6, C#7,
          C#m e C# tambem caem no grau #I, e recebiam a saida do
          diminuto sem serem diminutos. Foram 1320 casos assim.

       2) Um diminuto pode cair num grau do campo: em Do, Eo7 fica a
          4 semitons = grau III. Uma regra "de:'#III'" nunca dispara,
          porque #III e IV sao a mesma nota e o campo tem prioridade.
          O Eo7 recebia as saidas do III e nunca apontava o Fa.

       O mecanismo geral resolve meio tom acima em qualquer tom, maior
       ou menor, sem lista de excecoes. Procure por "RESOLUCAO DO
       DIMINUTO DE PASSAGEM" mais abaixo neste arquivo.
       ============================================================ */

    /* MESMA NOTA, OUTRA NATUREZA (B7 -> Bm7(b5)).
       O dominante "amolece": a terça maior desce meio tom e o acorde
       vira meio-diminuto, sem sair do lugar. Tempero caracteristico do
       samba de Nelson Cavaquinho. Documentado em "Pode Sorrir":
       Am - B7/F# - Bm7(5-). Harmonicamente valido; a frequencia no
       estilo em geral ainda e a confirmar. */
    { de: 'VII', para: 'VII', tipo: 'm7b5', peso: 6,  qualidade: 'dominante',
      funcao: 'Mesma nota, vira meio-diminuto',
      porque: 'A terca maior desce meio tom e o dominante amolece: B7 vira Bm7(b5) sem mudar de nota.',
      confirmar: true },
    /* E o caminho de volta: o meio-diminuto endurece e vira dominante. */
    { de: 'VII', para: 'VII', tipo: '7',    peso: 4,  qualidade: 'menor',
      funcao: 'Mesma nota, vira dominante',
      porque: 'A terca sobe meio tom e o meio-diminuto ganha tensao de dominante.',
      confirmar: true },
    /* VIIm7(b5) -> VI7 (Bm7(b5) -> A7): desce um tom e emenda no ciclo
       de quartas A7-D7-G7-C. Documentado em "Pode Sorrir". */
    { de: 'VII', para: 'VI',  tipo: '7',    peso: 6,  qualidade: 'menor',
      funcao: 'Descida ao ciclo de quartas',
      porque: 'Desce um tom e vira dominante, emendando na cadeia A7-D7-G7-C.',
      confirmar: true },

    /* ============================================================
       MESMA NOTA, OUTRA NATUREZA — nos graus do campo
       ------------------------------------------------------------
       O acorde fica na mesma fundamental e so muda de cor: a terca
       desce meio tom (dominante amolece pra menor) ou sobe (menor
       endurece pra dominante). Nao ha deslocamento de baixo.

       Documentado em "O Meu Lugar" (Arlindo Cruz): D7 -> Dm.
       Harmonicamente valido; a frequencia no estilo e a confirmar,
       por isso vai marcado.
       ============================================================ */
    { de: 'II', para: 'II', tipo: 'm7', peso: 5, qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'A terca desce meio tom e o dominante volta a ser o II menor do tom: D7-Dm.',
      confirmar: true },
    { de: 'II', para: 'II', tipo: 'm', peso: 4, qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'Mesma cor mais seca, sem setima: D7-Dm.',
      confirmar: true },
    { de: 'VI', para: 'VI', tipo: 'm7', peso: 5, qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'O VI dominante amolece e volta a ser o relativo menor: A7-Am7.',
      confirmar: true },
    { de: 'VI', para: 'VI', tipo: 'm', peso: 4, qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'Mesma chegada ao relativo menor, sem setima: A7-Am.',
      confirmar: true },
    { de: 'II', para: 'II', tipo: '7', peso: 5, qualidade: 'menor',
      funcao: 'Mesma nota, vira dominante',
      porque: 'A terca sobe meio tom e o II menor ganha tensao de dominante: Dm-D7.',
      confirmar: true },
    { de: 'VI', para: 'VI', tipo: '7', peso: 5, qualidade: 'menor',
      funcao: 'Mesma nota, vira dominante',
      porque: 'O relativo menor endurece e puxa pro II: Am-A7-Dm.',
      confirmar: true }
  ];

  const REGRAS_MENOR = [
    { de: 'I', para: 'IV',  tipo: 'm7',   peso: 9,  funcao: 'Subdominante',
      porque: 'Menor pro IV menor, base do samba em tom menor.' },
    { de: 'I', para: 'V',   tipo: '7',    peso: 9,  funcao: 'Dominante (harmônica)',
      porque: 'V com sétima vem da menor harmônica: puxa forte pro I.' },
    { de: 'I', para: 'V',   tipo: 'm7',   peso: 7,  funcao: 'Dominante menor',
      porque: 'V menor, da escala natural. Som mais aberto, sem tanta pressa.' },
    { de: 'I', para: 'VII', tipo: '7',    peso: 7,  funcao: 'Dominante do III',
      porque: 'VII7 prepara a ida pro relativo maior.' },
    { de: 'I', para: 'VI',  tipo: 'maj7', peso: 7,  funcao: 'Submediante',
      porque: 'Cor mais clara dentro do tom menor.' },
    { de: 'I', para: 'III', tipo: 'maj7', peso: 7,  funcao: 'Relativo maior',
      porque: 'Abre pro relativo maior, respiro na frase.' },
    { de: 'I', para: 'II',  tipo: 'm7b5', peso: 7,  funcao: 'Preparação (2-5-1)',
      porque: 'Meio-diminuto arma o 2-5-1 menor.' },
    { de: 'I', para: 'I',   tipo: 'm6',   peso: 5,  funcao: 'Cor do I',
      porque: 'I menor com sexta, sabor de choro e samba antigo.',
      confirmar: true },

    { de: 'II', para: 'V',   tipo: '7',    peso: 10, funcao: 'Dominante (2-5-1)',
      porque: 'Fecha a preparação menor.' },
    { de: 'II', para: 'V',   tipo: '7b9',  peso: 8,  funcao: 'Dominante alterado',
      porque: 'Nona menor combina com o clima do tom menor.' },
    { de: 'II', para: 'I',   tipo: 'm7',   peso: 5,  funcao: 'Retorno direto',
      porque: 'Volta sem passar pelo V.' },

    { de: 'V', para: 'I',   tipo: 'm7',   peso: 10, funcao: 'Resolução',
      porque: 'Tensão resolvida em casa.' },
    { de: 'V', para: 'I',   tipo: 'm6',   peso: 7,  funcao: 'Resolução',
      porque: 'Chegada com sexta, cor de samba.',
      confirmar: true },
    { de: 'V', para: 'VI',  tipo: 'maj7', peso: 6,  funcao: 'Cadência de engano',
      porque: 'Engana o ouvido caindo no VI.' },
    { de: 'V', para: 'IV',  tipo: 'm7',   peso: 6,  funcao: 'Subdominante',
      porque: 'Recua a tensão.' },

    { de: 'IV', para: 'I',   tipo: 'm7',   peso: 8,  funcao: 'Cadência plagal',
      porque: 'Volta pra casa pelo IV.' },
    { de: 'IV', para: 'V',   tipo: '7',    peso: 8,  funcao: 'Dominante',
      porque: 'IV-V-I menor, subida clássica.' },
    { de: 'IV', para: 'VII', tipo: '7',    peso: 6,  funcao: 'Dominante do III',
      porque: 'Prepara a ida pro relativo maior.' },
    { de: 'IV', para: 'II',  tipo: 'm7b5', peso: 6,  funcao: 'Preparação',
      porque: 'Arma o 2-5-1 menor.' },

    { de: 'III', para: 'VI',  tipo: 'maj7', peso: 8,  funcao: 'Movimento de quarta',
      porque: 'III-VI, par natural do relativo maior.' },
    { de: 'III', para: 'IV',  tipo: 'm7',   peso: 7,  funcao: 'Subdominante',
      porque: 'Volta pro lado menor da casa.' },
    { de: 'III', para: 'VII', tipo: '7',    peso: 6,  funcao: 'Dominante do III',
      porque: 'Cria um 2-5-1 apontando de volta pro III.' },

    { de: 'VI', para: 'II',  tipo: 'm7b5', peso: 8,  funcao: 'Preparação (2-5-1)',
      porque: 'VI-II-V-I menor, esqueleto de muito samba triste.' },
    { de: 'VI', para: 'V',   tipo: '7',    peso: 7,  funcao: 'Dominante',
      porque: 'Vai direto pra tensão.' },
    { de: 'VI', para: 'IV',  tipo: 'm7',   peso: 6,  funcao: 'Subdominante',
      porque: 'Mesma função, outra cor.' },

    { de: 'VII', para: 'III', tipo: 'maj7', peso: 9,  funcao: 'Resolução',
      porque: 'VII7 resolve no relativo maior.' },
    { de: 'VII', para: 'I',   tipo: 'm7',   peso: 6,  funcao: 'Retorno',
      porque: 'Sobe um tom direto pra casa.' },

    /* ============================================================
       CALIBRAÇÃO NO TOM REAL DAS MÚSICAS (Lá menor)
       ------------------------------------------------------------
       Até aqui as músicas de referência foram calibradas com o tom
       em Dó maior. Mas "Pode Sorrir" e "O Meu Lugar" são em LÁ MENOR:
       resolvem no Am e usam E7 como dominante. Em Dó maior o Am
       aparecia como VI e o E7 como III7 — a leitura pelo relativo
       maior, não a função real.

       Com o tom certo os graus ficam corretos (Am=I, E7=V,
       Bm7(b5)=II, F=VI, C=III, G7=VII, D7=IV), mas o conjunto menor
       tinha 27 regras contra 100 do maior: faltavam os mesmos
       mecanismos que já tínhamos construído do outro lado.
       Abaixo eles vêm portados, escritos em graus do MENOR.
       ============================================================ */

    /* --- RESOLUÇÕES SIMPLES ---------------------------------------
       O campo harmônico escreve tudo com sétima (Am7, C7M, F7M);
       a cifra do dia a dia escreve a tríade (Am, C, F). Sem a versão
       simples, E7-Am aparecia só como E7-Am7: mesma função, outra
       roupa, e o movimento da música não casava. */
    { de: 'V', para: 'I',   tipo: 'm',    peso: 8,  funcao: 'Resolução simples',
      porque: 'Volta pra casa no acorde mais simples: E7-Am, a cadência que fecha a frase.' },
    { de: 'VII', para: 'III', tipo: 'maj', peso: 8, funcao: 'Resolução simples',
      porque: 'VII7 resolve no relativo maior sem sétima: G7-C.' },
    { de: 'III', para: 'VI', tipo: 'maj', peso: 7,  funcao: 'Resolução simples',
      porque: 'III-VI no acorde simples: C-F.' },
    { de: 'IV', para: 'I',   tipo: 'm',   peso: 7,  funcao: 'Cadência plagal simples',
      porque: 'Volta pra casa pelo IV menor simples: Dm-Am.' },
    { de: 'II', para: 'I',   tipo: 'm',   peso: 5,  funcao: 'Retorno simples',
      porque: 'Volta direto sem passar pelo V: Bm7(b5)-Am.' },
    { de: 'VI', para: 'V',   tipo: 'maj', peso: 5,  funcao: 'Dominante simples',
      porque: 'V sem sétima, chegada mais seca: F-E.' },

    /* --- CICLO DE QUARTAS COM DOMINANTES --------------------------
       A7-D7-G7-C é I7-IV7-VII7-III7 no menor — a MESMA cadeia que
       em Dó maior aparecia como VI7-II7-V7-I7. Documentada em "Pode
       Sorrir" (A7 - A7/G - D7/A - G7 - C) e em "O Meu Lugar" (Am-D7).
       Vale de qualquer natureza: entra-se de tríade também. */
    { de: 'I', para: 'IV',  tipo: '7',    peso: 8,  funcao: 'Ciclo de quartas',
      porque: 'O IV com sétima arma a descida em quarta: A7-D7-G7-C. Também é o IV maior emprestado, muito usado no samba em tom menor.' },
    { de: 'IV', para: 'VII', tipo: '7',   peso: 8,  qualidade: 'dominante',
      funcao: 'Ciclo de quartas',
      porque: 'Dominante descendo em quarta: D7-G7, elo do meio da cadeia A7-D7-G7-C.' },
    { de: 'VII', para: 'III', tipo: '7',  peso: 6,  funcao: 'Ciclo de quartas',
      porque: 'O III com sétima continua a descida e puxa pro VI: G7-C7-F.' },
    { de: 'III', para: 'VI', tipo: '7',   peso: 6,  funcao: 'Ciclo de quartas',
      porque: 'Mais um elo da descida em quarta: C7-F7.' },

    /* --- DOMINANTE SECUNDÁRIO -------------------------------------
       Am-B7: o II com sétima é o V7 do V (B7 é dominante de E).
       Era exatamente a pergunta "por que depois do Am não tem B7?";
       no tom real da música este é o caminho. */
    { de: 'I', para: 'II',  tipo: '7',    peso: 7,  funcao: 'Dominante do V',
      porque: 'O II com sétima é o dominante do V: Am-B7-E7, alonga a chegada na tensão.' },
    { de: 'I', para: 'II',  tipo: '7b9',  peso: 5,  funcao: 'Dominante alterado do V',
      porque: 'Mesmo B7 com nona menor, mais tempero pra chegar no E7.',
      confirmar: true },
    { de: 'III', para: 'II', tipo: 'm7b5', peso: 6, funcao: 'Preparação (2-5-1)',
      porque: 'Do relativo maior cai na preparação: C-Bm7(b5)-E7-Am. Documentado em "O Meu Lugar".' },

    /* --- MESMA NOTA, OUTRA NATUREZA -------------------------------
       O acorde fica parado e só a cor muda. Em "Pode Sorrir":
       B7 vira Bm7(b5) sem sair do lugar. Em "O Meu Lugar": D7-Dm.
       Harmonicamente válido; a frequência no estilo é a confirmar. */
    { de: 'II', para: 'II', tipo: 'm7b5', peso: 6,  qualidade: 'dominante',
      funcao: 'Mesma nota, vira meio-diminuto',
      porque: 'A terça maior desce meio tom e o dominante amolece: B7 vira Bm7(b5) sem mudar de nota.',
      confirmar: true },
    { de: 'II', para: 'II', tipo: '7',    peso: 4,  qualidade: 'menor',
      funcao: 'Mesma nota, vira dominante',
      porque: 'A terça sobe meio tom e o meio-diminuto ganha tensão de dominante.',
      confirmar: true },
    { de: 'II', para: 'I',  tipo: '7',    peso: 6,  qualidade: 'menor',
      funcao: 'Descida ao ciclo de quartas',
      porque: 'Desce um tom e o I vira dominante, emendando na cadeia A7-D7-G7-C. Documentado em "Pode Sorrir": Bm7(b5)-A7.',
      confirmar: true },
    { de: 'IV', para: 'IV', tipo: 'm7',   peso: 5,  qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'A terça desce meio tom e o IV volta a ser menor: D7-Dm7.',
      confirmar: true },
    { de: 'IV', para: 'IV', tipo: 'm',    peso: 5,  qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'Mesma cor mais seca, sem sétima: D7-Dm. Documentado em "O Meu Lugar".',
      confirmar: true },
    { de: 'I', para: 'I',   tipo: '7',    peso: 5,  qualidade: 'menor',
      funcao: 'Mesma nota, vira dominante',
      porque: 'A tônica menor endurece e puxa pro IV: Am-A7-Dm.',
      confirmar: true },
    { de: 'I', para: 'I',   tipo: 'm7',   peso: 4,  qualidade: 'dominante',
      funcao: 'Mesma nota, vira menor',
      porque: 'O I dominante amolece e volta a ser a casa menor: A7-Am7.',
      confirmar: true },

    /* --- EMPRÉSTIMO MODAL NO MENOR --------------------------------
       Do maior paralelo (Lá maior) vêm o IV maior e a tônica maior.
       O IV com sétima (D7) já entrou pelo ciclo de quartas acima;
       aqui ficam a tríade maior e a terça de picardia. */
    { de: 'I', para: 'IV',  tipo: 'maj',  peso: 5,  funcao: 'Empréstimo modal',
      porque: 'O IV maior vem do tom maior paralelo: aquele alento no meio da frase menor.',
      confirmar: true },
    { de: 'V', para: 'I',   tipo: 'maj',  peso: 4,  funcao: 'Terça de picardia',
      porque: 'Resolve na tônica MAIOR: a frase menor termina com um sorriso. Recurso antigo, usado no choro e no samba.',
      confirmar: true }
  ];

  /* ---------- 5. Graus fora do campo (empréstimos e secundários) ---------- */
  // Quando a regra aponta um grau que não existe no campo básico,
  // a distância em semitons vem daqui.
  /* Graus cromáticos: usados nos diminutos de passagem (#I, #II...)
     e nos empréstimos modais (bII, bVI, bVII...). */
  const GRAUS_EXTRA = {
    '#I': 1, 'bII': 1,
    '#II': 3, 'bIII': 3,
    '#III': 5,
    '#IV': 6, 'bV': 6,
    '#V': 8, 'bVI': 8,
    '#VI': 10, 'bVII': 10,
    '#VII': 1
  };

  /* ---------- 6. Funções de cálculo ---------- */

  /* Escritas teoricas que a teoria pede mas a lista de 12 nao tem:
     a terca maior de Do# e Mi# (nao Fa), a setima maior de Do# e Si#
     (nao Do), a setima de Reb e Dob (nao Si). O nomeDoBaixo produz
     essas escritas; o parser precisa aceita-las para que tudo que o
     painel oferece possa ser digitado e voltar igual. */
  const NOTAS_TEORICAS = { 'B#': 0, 'E#': 5, 'Cb': 11, 'Fb': 4 };

  function indiceDaNota(nome) {
    const limpo = nome.trim();
    if (limpo in NOTAS_TEORICAS) return NOTAS_TEORICAS[limpo];
    const i = NOTAS.indexOf(limpo);
    if (i >= 0) return i;
    for (const [sust, bem] of Object.entries(EQUIVALENTES)) {
      if (bem === limpo) return NOTAS.indexOf(sust);
    }
    return -1;
  }

  function nomeDaNota(indice, usarBemol) {
    const n = NOTAS[((indice % 12) + 12) % 12];
    if (usarBemol && EQUIVALENTES[n]) return EQUIVALENTES[n];
    return n;
  }

  /* ---------- Ler um acorde DIGITADO ---------- */
  /*
     Aceita C, Am, G7, F#m7(b5), Bb, Dó, Sol7, Cm7...
     Devolve sempre um objeto:
       { ok: true,  nome, raiz, tipo, indice, notas }
       { ok: false, motivo: "frase simples explicando o problema" }

     Importante: nunca "adivinha". Se o tipo não é conhecido,
     avisa em vez de trocar por outro acorde silenciosamente.
  */

  // Nomes em português, para quem preferir digitar Dó em vez de C.
  const NOTAS_PT = {
    'dó': 'C', 'do': 'C', 'ré': 'D', 're': 'D', 'mi': 'E',
    'fá': 'F', 'fa': 'F', 'sol': 'G', 'lá': 'A', 'la': 'A', 'si': 'B'
  };

  function normalizarRaiz(pedaço) {
    let t = pedaço.trim();
    if (!t) return null;

    // Tenta o nome em português primeiro (Dó#, Réb, Sol...).
    const minusculo = t.toLowerCase();
    for (const nome of Object.keys(NOTAS_PT).sort((a, b) => b.length - a.length)) {
      if (minusculo.startsWith(nome)) {
        const resto = t.slice(nome.length);
        const base = NOTAS_PT[nome];
        if (resto === '' || resto === '#' || resto === 'b' || resto === '♯' || resto === '♭') {
          return base + resto.replace('♯', '#').replace('♭', 'b');
        }
      }
    }

    // Letra A-G, com sustenido ou bemol.
    const m = t.match(/^([A-Ga-g])([#b♯♭]?)$/);
    if (!m) return null;
    return m[1].toUpperCase() + m[2].replace('♯', '#').replace('♭', 'b');
  }

  // Procura o tipo pelo sufixo ou por qualquer apelido conhecido.
  function acharTipo(sufixo) {
    const s = sufixo.trim();
    if (s === '') return 'maj';                 // "C" sozinho = maior simples
    for (const [chave, def] of Object.entries(TIPOS)) {
      if (def.sufixo === s) return chave;
    }
    for (const [chave, def] of Object.entries(TIPOS)) {
      if ((def.aliases || []).some(a => a === s)) return chave;
    }
    // Última tentativa: ignora espaços e caixa, mas só em apelidos
    // sem ambiguidade de maiúscula (M = maior, m = menor).
    const semEspaco = s.replace(/\s+/g, '');
    for (const [chave, def] of Object.entries(TIPOS)) {
      if (def.sufixo === semEspaco) return chave;
      if ((def.aliases || []).some(a => a === semEspaco)) return chave;
    }
    return null;
  }

  function analisarAcorde(texto) {
    const bruto = String(texto == null ? '' : texto).trim();
    if (!bruto) {
      return { ok: false, motivo: 'Digite um acorde. Exemplos: C, Am, G7, F#m7(b5), Bb.' };
    }

    /* Baixo trocado (B7/F#): o acorde continua sendo B7, mas a nota
       mais grave que soa tem que ser o Fa#. A cifra de samba usa muito
       isso (linha de baixo descendente). "Pode Sorrir" usa B7/F#,
       A7/G e D7/A.
       Atencao: 6/9 NAO e inversao, e um tipo de acorde. Por isso so
       tratamos como baixo trocado quando o texto depois da primeira
       letra nao e um tipo conhecido. */
    /* Ultima barra, nao a primeira: o tipo 6/9 tem barra no proprio
       nome, entao C6/9/E precisa separar no ULTIMO '/' (acorde C6/9,
       baixo E). Com a primeira, o baixo virava "9/E" e era recusado. */
    /* O tipo comeca depois da RAIZ (letra + acidente). Em D#6/9 a
       raiz e 'D#' (2 caracteres), entao o tipo e '6/9'. Olhar so
       bruto.slice(1) deixaria '#6/9', que nao e reconhecido como tipo,
       e o '/9' viraria baixo por engano — recusando D#6/9 e Bb6/9. */
    const mRaiz = bruto.match(/^([A-Ga-g][#b]?)/);
    const aposRaiz = mRaiz ? bruto.slice(mRaiz[1].length) : bruto.slice(1);
    const barra = bruto.lastIndexOf('/');
    if (barra > 0 && !acharTipo(aposRaiz)) {
      const antes = bruto.slice(0, barra);
      const depois = bruto.slice(barra + 1).trim();
      /* So uma barra de baixo por acorde. C6/9/E vale (6/9 e tipo);
         C/E/G nao vale: duas barras de baixo nao existem. */
      const mRaizAntes = antes.match(/^([A-Ga-g][#b]?)/);
      const aposRaizAntes = mRaizAntes ? antes.slice(mRaizAntes[1].length) : antes.slice(1);
      if (antes.indexOf('/') >= 0 && !acharTipo(aposRaizAntes)) {
        return { ok: false,
          motivo: 'Use uma barra só: o acorde antes, a nota do baixo depois. Exemplo: B7/F#.' };
      }
      const rAcorde = analisarAcorde(antes);
      if (!rAcorde.ok) return rAcorde;
      const raizBaixo = normalizarRaiz(depois);
      const indiceBaixo = raizBaixo === null ? -1 : indiceDaNota(raizBaixo);
      if (indiceBaixo < 0) {
        return { ok: false,
          motivo: 'Entendi o acorde ' + rAcorde.nome + ', mas nao entendi o baixo "' + depois +
                  '". Depois da barra vai so a nota, por exemplo ' + rAcorde.nome + '/E.' };
      }
      /* BAIXO DE PASSAGEM (A7/F)
         ---------------------------------------------------------
         Quando a nota depois da barra NAO pertence ao acorde, isto
         nao e erro: e linha de baixo caminhando. O A7 desce La-Sol-
         Fa-Mi e o Fa soa no baixo enquanto o cavaco continua no A7.
         Quem faz o Fa e o violao ou o baixo; o desenho do cavaco
         mostra o A7 e avisa que o baixo esta fora.

         Antes o site recusava. Agora aceita e marca baixoDePassagem,
         para a tela explicar em vez de fingir que o Fa esta soando
         no desenho. Pedido explicito do usuario. */
      const foraDoAcorde = !rAcorde.notas.includes(indiceBaixo);
      return {
        ok: true,
        /* A escrita do baixo segue o INTERVALO quando a nota pertence
           ao acorde (C7/Bb, nao C7/A#). Baixo de passagem nao tem grau
           definido: mantem a escrita simples que foi digitada. */
        nome: rAcorde.nome + '/' + (foraDoAcorde
          ? raizBaixo
          : nomeDoBaixo(rAcorde.indice, rAcorde.tipo, indiceBaixo, rAcorde.raiz.includes('b'))),
        raiz: rAcorde.raiz, tipo: rAcorde.tipo, indice: rAcorde.indice,
        notas: rAcorde.notas,
        baixo: indiceBaixo,
        baixoDePassagem: foraDoAcorde
      };
    }

    /* Separa a fundamental do resto.
       Ordem das tentativas (da mais específica para a menos):
         1. nome em português com acidente  (Dó#, Réb)
         2. letra com acidente              (C#, Bb)
         3. nome em português               (Sol, Fá)
         4. letra sozinha                   (C, G)
       Isso evita ler "Bb" como "B" + tipo "b", e evita ler "Am" como
       a nota "A" seguida de "m" quando na verdade era "Am" inteiro. */
    let raiz = null, resto = null;

    const NOMES_ORDENADOS = Object.keys(NOTAS_PT).sort((a, b) => b.length - a.length);
    const minusculo = bruto.toLowerCase();

    // 1 e 3: nomes em português, com ou sem acidente.
    for (const nome of NOMES_ORDENADOS) {
      if (!minusculo.startsWith(nome)) continue;
      const depois = bruto.slice(nome.length);
      const acid = depois.match(/^[#b♯♭]/);
      const simbolo = acid ? acid[0].replace('♯', '#').replace('♭', 'b') : '';
      const restoTentado = depois.slice(simbolo ? 1 : 0);
      /* So vale como nome portugues se o que sobra e um tipo
         conhecido (ou nada). "Fadd9" comeca com "fa" (Fa), mas o
         resto "dd9" nao e tipo: ai e a letra F + add9, nao Fa+dd9.
         Sem esta checagem Fadd9 e Faug eram recusados. O mesmo
         valia para Faug ("fa"+"ug"). */
      if (restoTentado !== '' && !acharTipo(restoTentado)) continue;
      raiz = NOTAS_PT[nome] + simbolo;
      resto = restoTentado;
      break;
    }

    // 2: letra com acidente (C#, Bb, F#...).
    if (raiz === null) {
      const m = bruto.match(/^([A-Ga-g])([#b♯♭])(.*)$/);
      if (m) {
        raiz = m[1].toUpperCase() + m[2].replace('♯', '#').replace('♭', 'b');
        resto = m[3];
      }
    }

    // 4: letra sozinha.
    if (raiz === null) {
      const m = bruto.match(/^([A-Ga-g])(.*)$/);
      if (m) {
        raiz = m[1].toUpperCase();
        resto = m[2];
      }
    }

    if (raiz === null) {
      return { ok: false,
        motivo: 'Não entendi a nota no começo de "' + bruto + '". Use A B C D E F G ' +
                '(com # ou b) ou os nomes Dó Ré Mi Fá Sol Lá Si.' };
    }

    const indice = indiceDaNota(raiz);
    if (indice < 0) {
      return { ok: false, motivo: 'A nota "' + raiz + '" não existe. Confira a letra e o acidente.' };
    }

    const tipo = acharTipo(resto);
    if (!tipo) {
      return { ok: false,
        motivo: 'Entendi a nota ' + raiz + ', mas não conheço o final "' + resto.trim() + '". ' +
                'Tipos que eu sei: maior (só a letra), m, 7, 7M, m7, m7(b5), °7, °, 6, m6, ' +
                'sus4, 9, 7(b9), m9, 6/9, add9, aug.' };
    }

    return {
      ok: true,
      nome: montarNome(indice, tipo, raiz.includes('b')),
      raiz, tipo, indice,
      notas: notasDoAcorde(indice, tipo)
    };
  }

  function montarNome(indice, tipo, usarBemol) {
    return nomeDaNota(indice, usarBemol) + TIPOS[tipo].sufixo;
  }

  function notasDoAcorde(indice, tipo) {
    return TIPOS[tipo].intervalos.map(i => (((indice + i) % 12) + 12) % 12);
  }

  function semitonsDoGrau(grau, campo) {
    const doCampo = campo.find(g => g.grau === grau);
    if (doCampo) return doCampo.semitom;
    if (GRAUS_EXTRA[grau] !== undefined) return GRAUS_EXTRA[grau];
    return null;
  }

  /* ---------- A roupa simples de um tipo de acorde ---------- */
  /*
     O campo harmonico escreve tudo com setima (Dm7, C7M). As cifras
     do dia a dia escrevem a triade (Dm, C). Esta tabela diz qual e a
     versao simples de cada tipo, para oferecermos as duas roupas.
     Se o tipo nao esta aqui, devolve null: nao inventamos simplificacao.
  */
  const TIPO_SIMPLES = {
    'm7': 'm', 'maj7': 'maj', 'm7b5': 'dim', 'm6': 'm',
    '7': 'maj', '9': 'maj', '13': 'maj', 'm9': 'm'
  };
  function simplificarTipo(tipo) {
    return TIPO_SIMPLES[tipo] || null;
  }

  /* ---------- 7. Em que grau do tom estamos? ---------- */
  /*
     Devolve o nome do grau ('I', 'II', '#IV', 'bVII'...) ou null.
     Serve tanto para achar as regras quanto para escrever o grau
     de um acorde escolhido à mão.
  */
  function grauDoAcorde(tonica, modo, indice) {
    const campo = modo === 'menor' ? CAMPO_MENOR : CAMPO_MAIOR;
    const distancia = (((indice - tonica) % 12) + 12) % 12;
    for (const g of campo) {
      if (g.semitom === distancia) return g.grau;
    }
    for (const [g, s] of Object.entries(GRAUS_EXTRA)) {
      if (s === distancia) return g;
    }
    return null;
  }

  /* ============================================================
     VARIAÇÕES DE TIPO — "E, E7, E7(9)..."
     ------------------------------------------------------------
     A bolha sugere um acorde; aqui estão os outros tipos que
     cabem na MESMA fundamental e continuam fazendo sentido
     depois do acorde anterior.

     Está escrito em GRAUS (como as regras), então vale nos 24 tons.
       papel -> o que o acorde faz na frase
       de    -> grau do acorde ANTERIOR (ou '*' = qualquer um)
       tipos -> do mais simples ao mais temperado

     Só entram tipos que mantêm a função: num dominante você pode
     pôr sétima, nona, nona menor... mas não trocar por menor,
     porque isso mudaria a função do acorde na frase.
     ============================================================ */
  const VARIANTES_DE_TIPO = [
    { papel: 'tônica maior', de: '*',
      tipos: ['maj', 'maj7', '6', '6/9', 'add9', '9'] },
    { papel: 'dominante', de: '*',
      tipos: ['maj', '7', '9', '7b9', '7#9', '13', 'sus4', '7sus4', '7b5', '7#5'] },
    { papel: 'menor', de: '*',
      tipos: ['m', 'm7', 'm6', 'm9', 'm(maj7)'] },
    { papel: 'subdominante maior', de: '*',
      tipos: ['maj', 'maj7', '6', '6/9', 'add9'] },
    { papel: 'meio-diminuto', de: '*',
      tipos: ['m7b5', 'dim7'] }
  ];

  /* Que papel este acorde cumpre, olhando o campo harmônico e o
     tipo dele. Devolve o texto do papel ou null. */
  function papelDoAcorde(tonica, modo, indice, tipo) {
    const grau = grauDoAcorde(tonica, modo, indice);
    const def = TIPOS[tipo];
    if (!def) return null;
    const temTercaMenor = def.intervalos.includes(3);
    const temTercaMaior = def.intervalos.includes(4);
    const temSetimaMenor = def.intervalos.includes(10);

    if (tipo === 'm7b5' || tipo === 'dim7') return 'meio-diminuto';
    if (temTercaMenor) return 'menor';
    // Terça maior + sétima menor = dominante, seja qual for o grau.
    if (temTercaMaior && temSetimaMenor) return 'dominante';
    if (grau === 'I') return 'tônica maior';
    if (grau === 'V') return 'dominante';
    if (grau === 'IV') return 'subdominante maior';
    if (temTercaMaior) return 'tônica maior';
    return null;
  }

  /* Lista de tipos possíveis para esta fundamental neste lugar da
     frase. O tipo atual vem primeiro, marcado, para você saber
     onde está. Devolve [{tipo, nome, rotulo, atual}]. */
  function variacoesDeTipo(tonica, modo, indice, tipo) {
    const papel = papelDoAcorde(tonica, modo, indice, tipo);
    const regra = VARIANTES_DE_TIPO.find(v => v.papel === papel);
    // Sem papel claro: oferece só o próprio tipo, sem inventar.
    const lista = regra ? regra.tipos.slice() : [tipo];
    if (!lista.includes(tipo)) lista.unshift(tipo);

    const usarBemol = tomUsaBemol(tonica, modo);
    return lista.filter(t => TIPOS[t]).map(t => ({
      tipo: t,
      nome: montarNome(indice, t, usarBemol),
      rotulo: TIPOS[t].nome,
      atual: t === tipo
    }));
  }

  /* ---------- Os três níveis dos círculos ---------- */
  /*
     PESO >= 8  -> muito provável (círculo grande, cor forte)
     PESO 5..7  -> provável       (círculo médio, cor média)
     PESO <= 4  -> menos comum    (círculo pequeno, cor clara)
     Estes cortes valem para os dois modos. Se quiser mudar onde
     um caminho se encaixa, mexa no peso dele lá nas REGRAS.
  */
  function nivelDoPeso(peso) {
    if (peso >= 8) return 'alto';
    if (peso >= 5) return 'medio';
    return 'baixo';
  }

  /* ---------- 8. A função principal: sugerir próximos acordes ---------- */
  /*
     Entrada:  { tonica: 0..11, modo: 'maior'|'menor', atual: {indice, tipo} }
     Saída:    lista ordenada por peso, cada item com
               nome, grau, funcao, porque, peso, nivel, confirmar,
               indice, tipo, notas

     Funciona mesmo quando o acorde atual está fora do campo
     harmônico: nesse caso usamos as regras do grau cromático
     correspondente e, se não houver nenhuma, caímos nas regras
     gerais de continuação (abaixo).
  */

  /* Regras de emergência: valem a partir de QUALQUER acorde,
     inclusive os que não têm regra própria. São movimentos
     consolidados de harmonia funcional, não invenção de estilo:
     o dominante do acorde atual e o acorde uma quarta acima. */
  function continuacoesGerais(tonica, modo, atual, usarBemol) {
    const saida = [];
    const alvoDominante = (atual.indice + 7) % 12;   // V do acorde atual
    const alvoQuarta    = (atual.indice + 5) % 12;   // IV do acorde atual
    const alvoRelativo  = (atual.indice + 9) % 12;   // VI do acorde atual

    saida.push({
      indice: alvoDominante, tipo: '7', peso: 7,
      grau: grauDoAcorde(tonica, modo, alvoDominante) || '—',
      funcao: 'Dominante deste acorde',
      porque: 'Prepara a volta para ' + montarNome(atual.indice, atual.tipo, usarBemol) +
              '. Vale mesmo fora do campo harmônico.'
    });
    saida.push({
      indice: alvoQuarta, tipo: 'maj', peso: 5,
      grau: grauDoAcorde(tonica, modo, alvoQuarta) || '—',
      funcao: 'Movimento de quarta',
      porque: 'Subir uma quarta é o movimento mais natural da harmonia funcional.'
    });
    saida.push({
      indice: alvoRelativo, tipo: 'm', peso: 4,
      grau: grauDoAcorde(tonica, modo, alvoRelativo) || '—',
      funcao: 'Relativo menor',
      porque: 'Mesma família de notas, muda a cor sem sair muito do lugar.'
    });
    saida.push({
      indice: tonica, tipo: modo === 'menor' ? 'm' : 'maj', peso: 6,
      grau: 'I',
      funcao: 'Volta pra casa',
      porque: 'Retorno direto à tônica do tom, seja qual for o acorde anterior.'
    });
    return saida;
  }

  function sugerir(tonica, modo, atual) {
    const campo = modo === 'menor' ? CAMPO_MENOR : CAMPO_MAIOR;
    const regras = modo === 'menor' ? REGRAS_MENOR : REGRAS_MAIOR;
    const usarBemol = tomUsaBemol(tonica, modo);

    const grauAtual = grauDoAcorde(tonica, modo, atual.indice);

    const saida = [];
    const vistos = new Set();

    /* Como escrever a nota deste acorde.
       O grau manda na escrita: se a bolha diz bVII, o nome tem que
       ser Bb e não A#, senão o grau e o nome se contradizem na tela.
       O campo "bemol" da regra continua valendo para os casos em que
       o tom é de sustenido mas o empréstimo se lê com bemol. */
    function escritaDoGrau(grau, bemolDaRegra) {
      if (typeof grau === 'string') {
        if (grau.startsWith('b')) return true;
        if (grau.startsWith('#')) return false;
      }
      return bemolDaRegra ? true : usarBemol;
    }

    /* Quando duas regras apontam o MESMO acorde, vale a de peso maior.
       Antes valia a primeira que aparecesse no arquivo, o que fazia uma
       regra geral (peso 9) tapar uma regra mais especifica e mais forte
       (peso 10) so por estar escrita acima. Agora a mais forte ganha,
       levando junto a explicacao dela. */
    function acrescentar(indice, tipo, grau, funcao, porque, peso, confirmar, bemol) {
      const nome = montarNome(indice, tipo, escritaDoGrau(grau, bemol));
      if (vistos.has(nome)) {
        const ja = saida.find(x => x.nome === nome);
        if (!ja || peso <= ja.peso) return;
        ja.grau = grau; ja.funcao = funcao; ja.porque = porque;
        ja.peso = peso; ja.nivel = nivelDoPeso(peso);
        ja.confirmar = !!confirmar;
        return;
      }
      vistos.add(nome);
      saida.push({
        nome, indice, tipo, grau,
        funcao, porque, peso,
        nivel: nivelDoPeso(peso),
        confirmar: !!confirmar,
        notas: notasDoAcorde(indice, tipo)
      });
    }

    /* A natureza do acorde atual (menor, dominante, maior...).
       Serve para as regras que trazem o campo "qualidade": Em7 e E7
       estao no mesmo grau, mas nao pedem a mesma continuacao. */
    const papelAtual = papelDoAcorde(tonica, modo, atual.indice, atual.tipo);
    function qualidadeBate(qualidade) {
      if (!qualidade) return true;              // regra antiga: vale sempre
      if (qualidade === 'menor')     return papelAtual === 'menor' || papelAtual === 'meio-diminuto';
      if (qualidade === 'dominante') return papelAtual === 'dominante';
      /* Diminuto de verdade (o7), nao o meio-diminuto. Serve para as
         regras de resolucao do diminuto de passagem, que precisam valer
         so quando o acorde atual E um diminuto. */
      if (qualidade === 'diminuto')  return atual.tipo === 'dim7' || atual.tipo === 'dim';
      if (qualidade === 'maior')     return papelAtual === 'tônica maior' ||
                                           papelAtual === 'subdominante maior';
      return true;
    }

    /* Quantas regras proprias realmente dispararam.
       Importa distinguir "tem regra" de "tem tres sugestoes": um
       diminuto de passagem tem duas saidas certas (Dm7 e Dm) e nao
       precisa de socorro nenhum. */
    let regrasPropriasDispararam = 0;

    if (grauAtual) {
      for (const r of regras) {
        if (r.de !== grauAtual) continue;
        if (!qualidadeBate(r.qualidade)) continue;
        const sem = semitonsDoGrau(r.para, campo);
        if (sem === null) continue;
        acrescentar((tonica + sem) % 12, r.tipo, r.para,
                    r.funcao, r.porque, r.peso, r.confirmar, r.bemol);
        regrasPropriasDispararam++;
      }
    }

    /* ============================================================
       RESOLUCAO DO DIMINUTO DE PASSAGEM (mecanismo geral)
       ------------------------------------------------------------
       Um diminuto de passagem sobe MEIO TOM e resolve. Isso vale
       sempre, nao importa em que grau ele caiu.

       Por que aqui e nao como regra da lista: as regras sao escritas
       por grau, e um diminuto pode cair num grau do campo. Em Do,
       Eo7 fica a 4 semitons = grau III (nao "#III", que e a mesma
       nota que IV). Entao uma regra "de:'#III'" nunca dispara, e
       Eo7 recebia as saidas do III (Am7, F7M) sem nunca apontar o F.
       Aqui olhamos a NATUREZA do acorde, nao o rotulo do grau.

       O tipo do alvo vem do campo harmonico quando a nota esta nele
       (D -> Dm7), mais a versao simples que a cifra costuma escrever
       (Dm). Assim serve nos 24 tons sem lista de excecoes.
       ============================================================ */
    if (atual.tipo === 'dim7' || atual.tipo === 'dim') {
      const alvo = (atual.indice + 1) % 12;
      const noCampo = campo.find(g => (tonica + g.semitom) % 12 === alvo);
      const grauAlvo = grauDoAcorde(tonica, modo, alvo) || 'cromático';
      const nomeDiminuto = montarNome(atual.indice, atual.tipo, usarBemol);
      function porqueDaChegada(tipoAlvo) {
        return 'O diminuto de passagem sobe meio tom e resolve: ' +
          nomeDiminuto + '-' + montarNome(alvo, tipoAlvo, usarBemol) +
          '. E para isso que ele existe.';
      }

      /* Peso 11 e 10: acima de qualquer regra generica (maximo 10).
         O diminuto de passagem existe PARA subir meio tom; essa e a
         resposta principal, nao uma opcao entre outras. Com peso 9
         o Eo7 mostrava Am7 na frente do F7M, que e a resolucao dele. */
      if (noCampo) {
        // A nota esta no campo: usa a roupa do campo (D -> Dm7) e
        // tambem a simples (Dm), que e o que a cifra costuma escrever.
        acrescentar(alvo, noCampo.tipo, grauAlvo, 'Resolução do diminuto',
                    porqueDaChegada(noCampo.tipo), 11, false);
        regrasPropriasDispararam++;
        const tipoSimples = simplificarTipo(noCampo.tipo);
        if (tipoSimples && tipoSimples !== noCampo.tipo) {
          acrescentar(alvo, tipoSimples, grauAlvo, 'Resolução do diminuto',
                      'Mesma chegada meio tom acima, no acorde simples.',
                      10, false);
          regrasPropriasDispararam++;
        }
      } else {
        /* A nota NAO esta no campo (comum no tom menor). Aqui nao
           inventamos setima maior: um Co7 resolvendo em C#7M nao e
           linguagem de samba, e saida de passagem cai em triade.
           Oferecemos as duas cores da triade e deixamos voce escolher
           de ouvido; a maior vem primeiro por ser a mais comum. */
        acrescentar(alvo, 'maj', grauAlvo, 'Resolução do diminuto',
                    porqueDaChegada('maj'), 11, false);
        acrescentar(alvo, 'm', grauAlvo, 'Resolução do diminuto',
                    'Mesma subida de meio tom, chegando no acorde menor. ' +
                    'A nota esta fora do campo: escolha de ouvido.',
                    10, true);
        regrasPropriasDispararam += 2;
      }
    }

    /* Socorro generico: so entra quando NENHUMA regra propria disparou
       (acorde fora do campo), ou quando as regras deram uma unica saida.
       Antes bastava ter menos de 3 sugestoes, e isso estragava acordes
       que ja tinham resposta certa: depois de C#o7 apareciam G#7, F# e
       A#m, que nao fazem sentido nenhum ali. Quem tem regra propria
       suficiente nao recebe enxerto. */
    if (regrasPropriasDispararam === 0 || saida.length < 2) {
      for (const c of continuacoesGerais(tonica, modo, atual, usarBemol)) {
        acrescentar(c.indice, c.tipo, c.grau, c.funcao, c.porque, c.peso, false);
      }
    }

    saida.sort((a, b) => b.peso - a.peso);
    return saida;
  }

  /* ============================================================
     MESMA NOTA, OUTRO BAIXO — "ficar no acorde e andar com o baixo"
     ------------------------------------------------------------
     Pedido do usuario: no Odeon (Ernesto Nazareth) a harmonia anda
     mudando UMA nota por vez, e as vezes o acorde fica parado so
     preenchendo o tempo enquanto o baixo caminha. Tambem serve para
     compor: A7 - A7/C# - A7/E - A7/G antes de ir pro proximo acorde.

     Isto NAO vem de regra de harmonia funcional: nao estamos dizendo
     que A7/G e "mais provavel" que Dm7 no samba. Estamos oferecendo o
     mesmo acorde com outra nota no baixo, que e uma escolha de
     conducao de vozes, nao um caminho harmonico novo.

     Por isso esta funcao e SEPARADA de sugerir(): as bolhas de
     inversao aparecem num grupo proprio na tela, sem competir com as
     sugestoes de harmonia nem inflar os pesos.

     Os baixos vem das posicoes tocaveis de verdade (Cavaco), entao
     nunca oferecemos um baixo que a mao nao alcanca.
     ============================================================ */
  /* ============================================================
     NOME DO BAIXO — a escrita segue o INTERVALO, nao o acidente
     ------------------------------------------------------------
     A setima menor do C7 e Sib, nao La#. Escrever C7/A# contradiz
     a teoria: a setima de Do e Si, rebaixada = Sib. O mesmo vale
     para a terca menor (Mib, nao Re#), a quinta diminuta (Solb) e
     a quinta aumentada (Sol#).

     Antes usavamos nomeDaNota(baixo, usarBemol), que so olha o
     acidente do nome do acorde: C7 nao tem bemol, entao a setima
     saia A#. Agora calculamos a LETRA pelo grau do intervalo (terca
     = 2 letras acima, quinta = 4, setima = 6...) e o acidente que
     falta para chegar na altura. E a mesma ideia do escritaDoGrau
     das sugestoes, aplicada ao baixo.

     Quando a conta exigiria duplo acidente (ex.: a setima diminuta
     do Do dim7 = Sibb), mantemos a escrita simples enharmonica, que
     e como se escreve na pratica. Baixos de passagem (nota fora do
     acorde) nao passam por aqui: nao tem grau definido.
     ============================================================ */
  const LETRAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const SEMITONS_DA_LETRA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function nomeDoBaixo(indice, tipo, baixo, usarBemol) {
    const d = (((baixo - indice) % 12) + 12) % 12;
    if (d === 0) return nomeDaNota(indice, usarBemol);
    const iv = (TIPOS[tipo] && TIPOS[tipo].intervalos) || [];
    // Quantas letras acima da fundamental fica este intervalo.
    // O 3 pode ser terca menor OU nona aumentada (#9): se o acorde
    // ja tem terca maior (4), o 3 e a #9 (1 letra), nao a terca.
    let passos;
    if (d === 3) passos = iv.includes(4) ? 1 : 2;
    else if (d === 4) passos = 2;
    else if (d === 1 || d === 2) passos = 1;
    else if (d === 5) passos = 3;
    else if (d === 6 || d === 7 || d === 8) passos = 4;
    else if (d === 9) passos = (tipo === 'dim7') ? 6 : 5;
    else if (d === 10 || d === 11) passos = 6;
    else return nomeDaNota(baixo, usarBemol);
    const letraRaiz = nomeDaNota(indice, usarBemol)[0];
    const iLetra = LETRAS.indexOf(letraRaiz);
    if (iLetra < 0) return nomeDaNota(baixo, usarBemol);
    const letraAlvo = LETRAS[(iLetra + passos) % 7];
    const natural = SEMITONS_DA_LETRA[letraAlvo];
    const alvo = (indice + d) % 12;
    const dif = (((alvo - natural) % 12) + 12) % 12;
    if (dif === 0) return letraAlvo;
    if (dif === 1) return letraAlvo + '#';
    if (dif === 11) return letraAlvo + 'b';
    // Precisaria de duplo acidente: mantem a escrita simples.
    return nomeDaNota(baixo, usarBemol);
  }

  function mesmosAcordeOutroBaixo(indice, tipo, usarBemol) {
    const nomeBase = montarNome(indice, tipo, usarBemol);
    const notas = notasDoAcorde(indice, tipo);
    const posicoes = (typeof Cavaco !== 'undefined')
      ? Cavaco.posicoes(indice, tipo) : [];

    // Que baixos existem de fato, e quantas posicoes cada um tem.
    const porBaixo = new Map();
    for (const p of posicoes) {
      const b = p.notas.find(n => n !== null);
      if (b === undefined || b === null) continue;
      if (!porBaixo.has(b)) porBaixo.set(b, []);
      porBaixo.get(b).push(p);
    }

    const NOMES_DO_GRAU = {
      0: 'fundamental', 3: 'terça menor', 4: 'terça', 6: 'quinta diminuta',
      7: 'quinta', 8: 'quinta aumentada', 9: 'sexta', 10: 'sétima',
      11: 'sétima maior', 2: 'nona', 5: 'quarta', 14: 'nona'
    };

    const saida = [];
    for (const [baixo, lista] of porBaixo) {
      const distancia = (((baixo - indice) % 12) + 12) % 12;
      const papel = NOMES_DO_GRAU[distancia] || 'nota do acorde';
      const ehFundamental = baixo === indice;
      // Prefere a posicao completa mais facil daquele baixo.
      const completa = lista.find(p => !p.semFundamental);
      const escolhida = completa || lista[0];
      /* Com a fundamental no baixo o nome e so o acorde: escreve-se
         A7, nao A7/A. A barra so aparece quando o baixo e OUTRA nota.
         Sem isto a bolha de repetir mostraria "A7/A", que ninguem
         escreve numa cifra. */
      saida.push({
        nome: ehFundamental ? nomeBase : nomeBase + '/' + nomeDoBaixo(indice, tipo, baixo, usarBemol),
        nomeBase, indice, tipo, baixo,
        grau: null,
        funcao: ehFundamental ? 'Mesmo acorde, posição fundamental'
                              : 'Mesmo acorde, baixo na ' + papel,
        porque: ehFundamental
          ? 'O mesmo ' + nomeBase + ' com a fundamental no baixo. Serve para repetir o acorde e preencher o tempo.'
          : 'O mesmo ' + nomeBase + ', só o baixo muda para ' + nomeDoBaixo(indice, tipo, baixo, usarBemol) +
            ' (' + papel + '). O acorde não muda de função: é condução de baixo, como no Odeon.',
        ehFundamental,
        posicao: escolhida,
        quantasPosicoes: lista.length,
        notas
      });
    }

    // Fundamental primeiro, depois terça, quinta, sétima — a ordem
    // em que o baixo costuma caminhar ao subir.
    saida.sort((a, b) => {
      if (a.ehFundamental !== b.ehFundamental) return a.ehFundamental ? -1 : 1;
      const da = (((a.baixo - indice) % 12) + 12) % 12;
      const db = (((b.baixo - indice) % 12) + 12) % 12;
      return da - db;
    });
    return saida;
  }

  /* ============================================================
     NOME DA FORMA — o nome carrega a alteracao de baixo
     ------------------------------------------------------------
     Pedido do usuario: o cartao da sequencia tem que dizer A7/C#,
     A7/E, A7/G quando a forma escolhida tem outra nota no baixo,
     igualzinho a faixa "ficar neste acorde". Seis A7 repetidos com
     o mesmo texto "A7" nao deixam ver o que mudou.

     Regras:
       - baixo = fundamental -> nome so o acorde (A7, nunca A7/A);
       - baixo = outra nota do acorde -> A7/E etc.;
       - forma SEM fundamental -> tambem leva barra (A7/E no 2-0-2-2):
         o baixo Mi soa de verdade, e o nome precisa mostrar essa
         alteracao. A ausencia da fundamental nao some: o aviso "sem
         fundamental" e as casas do cartao a declaram.
     ============================================================ */
  function nomeDaForma(indice, tipo, posicao, usarBemol) {
    const base = montarNome(indice, tipo, usarBemol);
    if (!posicao) return { nome: base };
    const grave = posicao.notas.find(n => n !== null);
    if (grave === undefined || grave === null || grave === indice) {
      return { nome: base };
    }
    return {
      nome: base + '/' + nomeDoBaixo(indice, tipo, grave, usarBemol),
      baixo: grave,
      baixoDePassagem: !notasDoAcorde(indice, tipo).includes(grave)
    };
  }

  /* ============================================================
     FORMA PARA REPETIR — o repetido ja nasce com nome alterado
     ------------------------------------------------------------
     Antes o repetido copiava o nome do original e so trocava as
     casas: como as primeiras formas tem todas a fundamental no
     baixo, seis repeticoes viravam seis cartoes "A7". Agora o
     repetido percorre PRIMEIRO os baixos da faixa (A7, A7/C#,
     A7/E, A7/G), para o nome mostrar a alteracao; quando os nomes
     acabam, continua com formas ainda nao usadas daqueles mesmos
     baixos, e o nome vem de nomeDaForma.

     usados: lista de {nome, casas} dos passos deste mesmo acorde.
     Devolve {nome, baixo, baixoDePassagem, casas} do novo passo.
     ============================================================ */
  function formaParaRepetir(indice, tipo, usados, usarBemol) {
    const listaUsados = usados || [];
    const nomesUsados = new Set(listaUsados.map(u => u.nome));
    const casasUsadas = new Set(listaUsados
      .filter(u => u.casas && u.casas.length)
      .map(u => u.casas.join(',')));

    const opcoes = mesmosAcordeOutroBaixo(indice, tipo, usarBemol);
    const todas = (typeof Cavaco !== 'undefined')
      ? Cavaco.posicoes(indice, tipo) : [];

    /* Candidatos: para cada baixo da faixa, todas as formas daquele
       baixo. Baixos alterados primeiro, para o nome continuar
       mostrando a alteracao mesmo depois que a faixa se esgota. */
    const ordem = opcoes.filter(o => !o.ehFundamental)
      .concat(opcoes.filter(o => o.ehFundamental));
    const candidatos = [];
    for (const o of ordem) {
      for (const p of todas.filter(x => x.notas.find(n => n !== null) === o.baixo)) {
        const info = nomeDaForma(indice, tipo, p, usarBemol);
        candidatos.push({
          nome: info.nome, baixo: info.baixo,
          baixoDePassagem: info.baixoDePassagem,
          casas: p.casas.slice()
        });
      }
    }

    // 1) nome ainda nao usado E forma ainda nao usada;
    // 2) so forma ainda nao usada (o nome pode repetir, as casas nao);
    // 3) qualquer uma, se o acorde so tem uma forma.
    return candidatos.find(c =>
             !nomesUsados.has(c.nome) && !casasUsadas.has(c.casas.join(',')))
        || candidatos.find(c => !casasUsadas.has(c.casas.join(',')))
        || candidatos[0]
        || { nome: montarNome(indice, tipo, usarBemol) };
  }

  /* ---------- 8. Lista de acordes disponíveis num tom ---------- */
  function acordesDoTom(tonica, modo) {
    const campo = modo === 'menor' ? CAMPO_MENOR : CAMPO_MAIOR;
    const usarBemol = tomUsaBemol(tonica, modo);
    return campo.map(g => {
      const indice = (tonica + g.semitom) % 12;
      return {
        nome: montarNome(indice, g.tipo, usarBemol),
        indice, tipo: g.tipo, grau: g.grau,
        notas: notasDoAcorde(indice, g.tipo)
      };
    });
  }

  /* ---------- 9. Tons possíveis de uma sequência ("Não sei o tom") ----------
     Recebe [{indice, tipo}] e devolve os 24 tons ordenados por
     encaixe. Para cada acorde:
       - raiz diatônica + qualidade do campo (ou a versão simples dela,
         ou dominante no V do menor) = 3 pontos;
       - raiz diatônica com outra qualidade = 1 ponto (empréstimo /
         dominante secundário: comum no samba, NÃO exclui o tom);
       - raiz fora do tom = exclui o tom.
     Bônus: tônica do tom +2, IV/V do maior +1 — um Dó maior sozinho
     é mais provável como I de Dó do que como IV de Sol. Se todos os
     tons forem excluídos (música cromática), devolve todos ordenados
     em vez de deixar o usuário sem nada. */
  function tonsPossiveis(acordes) {
    const lista = [];
    for (let tonica = 0; tonica < 12; tonica++) {
      for (const modo of ['maior', 'menor']) {
        const campo = modo === 'menor' ? CAMPO_MENOR : CAMPO_MAIOR;
        let pontos = 0, fora = 0;
        for (const a of acordes) {
          const dist = (((a.indice - tonica) % 12) + 12) % 12;
          const g = campo.find(x => x.semitom === dist);
          if (!g) { fora++; continue; }
          const simples = TIPO_SIMPLES[g.tipo];
          const domMenor = modo === 'menor' && g.grau === 'V' &&
            ['7', '9', '7b9', '7#9', '13'].includes(a.tipo);
          if (a.tipo === g.tipo || simples === a.tipo || domMenor) pontos += 3;
          else pontos += 1;
          if (g.grau === 'I') pontos += 2;
          else if (modo === 'maior' && (g.grau === 'IV' || g.grau === 'V')) pontos += 1;
        }
        lista.push({ tonica, modo, pontos, fora });
      }
    }
    const semFora = lista.filter(k => k.fora === 0);
    const base = semFora.length ? semFora : lista;
    base.sort((x, y) => (y.pontos - x.pontos) ||
      (x.modo === y.modo ? 0 : (x.modo === 'maior' ? -1 : 1)));
    return base;
  }

  /* ---------- Notas para o menu da tela ---------- */
  // As 12 notas, cada uma com as duas escritas quando existem.
  // Assim você escolhe C# ou Db, como preferir ler.
  function listaDeNotas() {
    return NOTAS.map((n, i) => ({
      indice: i,
      sustenido: n,
      bemol: EQUIVALENTES[n] || null
    }));
  }

  /* ---------- Lista de tipos para o menu da tela ---------- */
  /*
     ATENÇÃO: em JavaScript, as chaves que parecem número ('6', '7',
     '9', '13') são reordenadas para o começo pelo próprio idioma.
     Por isso guardamos a ordem desejada numa lista separada.
     Se acrescentar um tipo novo, coloque o nome dele aqui também,
     na posição em que quer que apareça no menu.
  */
  const ORDEM_TIPOS = [
    'maj', 'm', '7', 'maj7', 'm7', 'm7b5', 'dim7', 'dim',
    '6', 'm6', 'sus4', '9', '7b9', '7#9', '7b5', '7#5',
    'm9', 'm(maj7)', '6/9', 'add9', 'aug', 'sus2', '7sus4', '13'
  ];

  function listaDeTipos() {
    // Usa a ordem acima; qualquer tipo esquecido entra no fim,
    // para nunca desaparecer do menu.
    const ordenados = ORDEM_TIPOS.filter(c => TIPOS[c]);
    for (const c of Object.keys(TIPOS)) {
      if (!ordenados.includes(c)) ordenados.push(c);
    }
    return ordenados.map(chave => {
      const def = TIPOS[chave];
      return {
        chave,
        sufixo: def.sufixo,
        rotulo: def.sufixo === '' ? 'maior (só a letra)' : def.sufixo,
        nome: def.nome,
        samba: !!def.samba
      };
    });
  }

  return {
    NOTAS, EQUIVALENTES, TIPOS, TONS_COM_BEMOL, NOTAS_PT,
    CAMPO_MAIOR, CAMPO_MENOR, REGRAS_MAIOR, REGRAS_MENOR, GRAUS_EXTRA,
    indiceDaNota, nomeDaNota, analisarAcorde, montarNome,
    notasDoAcorde, sugerir, acordesDoTom,
    grauDoAcorde, nivelDoPeso, listaDeTipos, listaDeNotas,
    VARIANTES_DE_TIPO, papelDoAcorde, variacoesDeTipo,
    mesmosAcordeOutroBaixo, nomeDaForma, formaParaRepetir, tomUsaBemol, nomeDoBaixo,
    tonsPossiveis
  };
})();
