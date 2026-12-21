/* ============================================================
   APP.JS — o comportamento da tela
   ------------------------------------------------------------
   ETAPA 1: funciona só em Dó maior.
   Aqui não há regra musical: a música vem toda de harmonia.js,
   os desenhos de cavaco.js e o som de som.js.

   Este arquivo só cuida de: mostrar as bolhas, guardar a
   sequência, desenhar o braço e ligar os botões.
   ============================================================ */

(function () {

  /* ---------- Estado: tudo que o site "lembra" agora ---------- */
  const estado = {
    /* Tom inicial: Lá menor — o tom REAL das músicas de referência
       ("Pode Sorrir", "O Meu Lugar"). Antes abria em Dó maior, que é
       o relativo maior: mesmas notas, mas os graus saíam pela outra
       leitura (Am=VI em vez de I). O seletor muda para qualquer tom. */
    tonica: 9,            // 9 = Lá (só um palpite interno inicial)
    modo: 'menor',
    /* "Não sei o tom": padrão ao abrir. O usuário muitas vezes só
       descobriu um acorde, ou está compondo. Os tons possíveis são
       calculados da sequência (Harmonia.tonsPossiveis) e o mais
       provável aparece no topo como "tom provável", sem obrigar
       confirmação. Escolher um tom à mão desliga este modo. */
    tomAuto: true,
    tonsPossiveis: [],
    sequencia: [],        // lista de acordes escolhidos
    selecionado: null,    // índice do passo em edição (o cartão verde)
    /* A forma escolhida agora vive DENTRO de cada passo da sequencia
       (a.casas), nao num mapa por nome de acorde.

       Antes era variacaoEscolhida[nome] = indice. Isso fazia seis A7
       repetidos compartilharem a MESMA chave 'A7': escolher a forma do
       ultimo sobrescrevia a de todos, e os seis cartoes mostravam o
       mesmo desenho. O usuario relatou exatamente isso — "nao consigo
       identificar se estou realmente mudando a forma".

       Guardamos as CASAS (ex.: [7,6,5,5]) e nao o indice na lista,
       porque o indice muda quando o filtro de baixo esta ativo, e ai
       a escolha apontaria para outra posicao. As casas sao a identidade
       da forma: nao mudam com filtro nem com ordem. */
    mostrarVariacoes: false,
    /* MEMORIA DA ULTIMA VERSAO DE CADA ACORDE.
       Pedido do usuario: se ele deixou o Am como Am/E (ou Am7), o
       proximo Am que entrar — pela bolha ou digitando — ja nasce igual,
       sem precisar cacar de novo. Se o ultimo Am era simples, o proximo
       vem simples. A chave e a nota+tipo PEDIDOS (ex.: '9|m' = Am), nao
       o resultado: trocar o baixo/forma de um cartao Am atualiza a
       memoria do Am, e o proximo Am pedido nasce igual.
       Cada passo continua guardando as PROPRIAS casas (a memoria so
       decide como um passo NOVO nasce; nunca reescreve os existentes). */
    memoria: {},
    verTodas: false,      // botão "ver mais"
    /* Quantas bolhas aparecem antes do "ver mais".
       Era 8, mas isso escondia caminhos certos: cada nota ocupa varias
       bolhas com roupas diferentes (Dm7, Dm, Dm6), e as roupas com
       setima tem peso maior, empurrando a simples para tras. A cifra
       escreve justamente a simples. Medindo os exercicios e "Pode
       Sorrir", o movimento mais exigente era C -> C7, na 14a posicao.
       Por isso 14: e o minimo que faz todos aparecerem sem agrupar.
       Se mudar aqui, mude BOLHAS_NA_TELA em testes.html tambem. */
    quantasBolhas: 14,
    tiposAbertos: null,   // qual lista de tipos está aberta agora
    filtroBaixo: null     // filtro "mostrar pelo baixo" nas variações
  };

  /* Nome curto de cada nota do acorde quando ela está no baixo.
     Usado nos botões de filtro da faixa de variações. */
  const NOMES_GRAU_NO_BAIXO = {
    0:'fundamental', 1:'9ª menor', 2:'9ª', 3:'3ª menor', 4:'3ª maior',
    5:'4ª', 6:'5ª dim.', 7:'5ª', 8:'5ª aum.', 9:'6ª / 7ª dim.',
    10:'7ª', 11:'7ª maior', 14:'9ª', 21:'13ª'
  };

  /* Os três níveis dos círculos. Tamanhos bem separados para
     a diferença saltar aos olhos. Mexa aqui se quiser maior/menor. */
  const NIVEIS = {
    alto:  { diametro: 160, fonte: 30, rotulo: 'muito provável' },
    medio: { diametro: 110, fonte: 22, rotulo: 'provável' },
    baixo: { diametro: 75,  fonte: 16, rotulo: 'menos comum' }
  };

  const NOMES_PT = ['Dó','Dó#','Ré','Ré#','Mi','Fá','Fá#','Sol','Sol#','Lá','Lá#','Si'];
  const NOMES_PT_BEMOL = ['Dó','Réb','Ré','Mib','Mi','Fá','Solb','Sol','Láb','Lá','Sib','Si'];
  function nomeNota(n, bemol) {
    const i = ((n % 12) + 12) % 12;
    return (bemol ? NOMES_PT_BEMOL : NOMES_PT)[i];
  }

  /* Nome em portugues da nota COMO ESTA ESCRITA na cifra.
     O rotulo "baixo X" tem que concordar com o nome do cartao:
     C7/Bb nao pode dizer "baixo La#". Por isso convertemos a escrita
     da cifra (Bb -> Sib, E# -> Mi#, Cb -> Dob) em vez de olhar so o
     numero da nota, que nao sabe qual escrita foi usada. */
  function ptDaCifra(cifra) {
    const m = /^([A-G])([#b]?)$/.exec(String(cifra || ''));
    if (!m) return String(cifra || '');
    const base = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
    return base[m[1]] + (m[2] || '');
  }

  /* O baixo deste passo, em portugues, na MESMA escrita do nome.
     Sem baixo trocado, e a fundamental na escrita do acorde. Com
     baixo trocado, lemos a parte depois da barra no proprio nome
     (C7/Bb -> Sib), para o rotulo nunca contradizer a cifra. */
  function nomeBaixoPT(a) {
    if (a.baixo === undefined || a.baixo === null) {
      return nomeNota(a.indice, /^[A-G]b/.test(a.nome));
    }
    return ptDaCifra(String(a.nome).split('/').pop());
  }

  const $ = id => document.getElementById(id);

  /* ============================================================
     DESENHO DO BRAÇO (SVG)
     Mostra 5 casas a partir da região da posição.
     Corda grave (Ré) à esquerda, aguda (Ré) à direita.
     ============================================================ */
  function desenharBraco(posicao, opcoes) {
    const o = opcoes || {};
    const larguraCasa = o.pequeno ? 20 : 30;
    const alturaCasa  = o.pequeno ? 24 : 34;
    const nCasas = 5;
    const margemEsq = o.pequeno ? 22 : 30;
    const margemTopo = o.pequeno ? 22 : 30;
    const largura = margemEsq + larguraCasa * 3 + (o.pequeno ? 14 : 20);
    const altura = margemTopo + alturaCasa * nCasas + (o.pequeno ? 18 : 26);

    const presas = posicao.casas.filter(c => c > 0);
    // Primeira casa mostrada no desenho.
    let inicio = presas.length ? Math.min(...presas) : 1;
    const maxCasa = presas.length ? Math.max(...presas) : 0;
    if (maxCasa - inicio >= nCasas) inicio = maxCasa - nCasas + 1;
    if (inicio < 1) inicio = 1;

    const xCorda = i => margemEsq + i * larguraCasa;
    const yCasa  = c => margemTopo + (c - inicio + 0.5) * alturaCasa;

    let s = '<svg class="braco" width="' + largura + '" height="' + altura +
            '" viewBox="0 0 ' + largura + ' ' + altura + '" role="img" aria-label="' +
            'Desenho: ' + Cavaco.comoTexto(posicao.casas) + '">';

    // Nomes das cordas em cima
    for (let i = 0; i < 4; i++) {
      s += '<text x="' + xCorda(i) + '" y="' + (margemTopo - (o.pequeno ? 8 : 11)) +
           '" font-size="' + (o.pequeno ? 9 : 11) + '" fill="#5d6773" text-anchor="middle">' +
           Cavaco.NOMES_CORDAS[i] + '</text>';
    }

    // Trastes (linhas horizontais)
    for (let c = 0; c <= nCasas; c++) {
      const y = margemTopo + c * alturaCasa;
      const ehNut = (c === 0 && inicio === 1);
      s += '<line x1="' + xCorda(0) + '" y1="' + y + '" x2="' + xCorda(3) + '" y2="' + y +
           '" stroke="' + (ehNut ? '#1b1f24' : '#c3ccd4') +
           '" stroke-width="' + (ehNut ? 4 : 1.5) + '"/>';
    }

    // Cordas (linhas verticais)
    for (let i = 0; i < 4; i++) {
      s += '<line x1="' + xCorda(i) + '" y1="' + margemTopo + '" x2="' + xCorda(i) +
           '" y2="' + (margemTopo + nCasas * alturaCasa) +
           '" stroke="#9aa5ae" stroke-width="' + (1.6 - i * 0.2) + '"/>';
    }

    // Número da casa inicial, quando não é a primeira
    if (inicio > 1) {
      s += '<text x="' + (xCorda(0) - (o.pequeno ? 8 : 11)) + '" y="' + (yCasa(inicio) + 4) +
           '" font-size="' + (o.pequeno ? 9 : 11) + '" fill="#5d6773" text-anchor="end">' +
           inicio + '</text>';
    }

    // As marcas: dedo, corda solta ou abafada
    const raio = o.pequeno ? 6 : 9;
    for (let i = 0; i < 4; i++) {
      const casa = posicao.casas[i];
      const x = xCorda(i);

      if (casa < 0) {
        // abafada: um x acima do nut
        const y = margemTopo - (o.pequeno ? 2 : 3);
        s += '<text x="' + x + '" y="' + y + '" font-size="' + (o.pequeno ? 9 : 12) +
             '" fill="#96201f" text-anchor="middle">×</text>';
      } else if (casa === 0) {
        // solta: círculo vazio acima do nut
        const y = margemTopo - (o.pequeno ? 5 : 7);
        s += '<circle cx="' + x + '" cy="' + y + '" r="' + (o.pequeno ? 3.5 : 5) +
             '" fill="none" stroke="#1f7a4d" stroke-width="1.6"/>';
      } else if (casa >= inicio && casa < inicio + nCasas) {
        const y = yCasa(casa);
        const ehFundamental = posicao.notas[i] !== null &&
          posicao.notas[i] === Harmonia.notasDoAcorde(estado.indiceAtual, estado.tipoAtual)[0];
        s += '<circle cx="' + x + '" cy="' + y + '" r="' + raio +
             '" fill="' + (ehFundamental ? '#1f7a4d' : '#3d4852') + '"/>';
        if (!o.pequeno) {
          s += '<text x="' + x + '" y="' + (y + 3.5) + '" font-size="10" fill="#fff"' +
               ' text-anchor="middle" font-weight="600">' + nomeNota(posicao.notas[i], estado.bemolAtual) + '</text>';
        }
      }
    }

    s += '</svg>';
    return s;
  }

  /* ============================================================
     MONTAR A TELA
     ============================================================ */

  /* Qual passo está selecionado (o cartão verde). Se nada foi
     selecionado ainda, vale o último — que é o comportamento antigo.
     Toda a tela de edição (desenho, posições, inversões, sugestões)
     segue este passo, não necessariamente o último da sequência. */
  function indiceSelecionado() {
    if (!estado.sequencia.length) return null;
    const i = estado.selecionado;
    return (i !== null && i !== undefined && i >= 0 && i < estado.sequencia.length)
      ? i : estado.sequencia.length - 1;
  }

  function acordeAtual() {
    const i = indiceSelecionado();
    return i === null ? null : estado.sequencia[i];
  }

  /* Posições que valem para este acorde.
     Se ele tem baixo trocado (B7/F#), só as posições com aquela nota
     no baixo. Se não existir nenhuma, cai na lista completa (a tela
     avisa). O filtro "mostrar pelo baixo" só vale para o acorde atual,
     que é o único cuja faixa de variações está na tela. */
  function posicoesVisiveis(acorde) {
    const todas = Cavaco.posicoes(acorde.indice, acorde.tipo);
    let lista = todas;
    if (acorde.baixo !== undefined && acorde.baixo !== null) {
      const comBaixo = todas.filter(p => p.notas.find(n => n !== null) === acorde.baixo);
      if (comBaixo.length) lista = comBaixo;
    }
    const atual = acordeAtual();
    if (estado.filtroBaixo !== null && atual && atual.nome === acorde.nome) {
      const filtradas = lista.filter(p =>
        ((p.notas.find(n => n !== null) - acorde.indice + 12) % 12) === estado.filtroBaixo);
      if (filtradas.length) lista = filtradas;
    }
    return lista;
  }

  /* A forma deste passo da sequencia. Cada passo guarda suas propias
     casas, entao dois A7 podem ter desenhos diferentes sem se
     sobrescreverem. Se o passo ainda nao tem forma escolhida, vale a
     primeira da lista (a mais facil com a fundamental no baixo). */
  function posicaoPreferida(acorde) {
    const lista = posicoesVisiveis(acorde);
    if (!lista.length) return null;
    if (acorde.casas) {
      const chave = acorde.casas.join(',');
      const achada = lista.find(p => p.casas.join(',') === chave);
      if (achada) return achada;
      /* A forma guardada pode nao estar na lista filtrada (ex.: o
         usuario filtrou por outro baixo). Procuramos na lista completa
         para nao perder a escolha dele so por causa do filtro. */
      const todas = Cavaco.posicoes(acorde.indice, acorde.tipo);
      const naListaCheia = todas.find(p => p.casas.join(',') === chave);
      if (naListaCheia) return naListaCheia;
    }
    return lista[0];
  }

  /* ---------- Sequência ---------- */
  function pintarSequencia() {
    const alvo = $('sequencia');
    if (!estado.sequencia.length) {
      alvo.innerHTML = '<span class="vazio">Nenhum acorde ainda. Escolha o primeiro acima.</span>';
    } else {
      alvo.innerHTML = estado.sequencia.map((a, i) => {
        const selecionado = i === indiceSelecionado();
        const aberto = estado.tiposAbertos && estado.tiposAbertos.origem === 'sequencia' &&
          estado.tiposAbertos.posicao === i;
        /* O rotulo do cartao precisa DISTINGUIR as formas.
           Seis A7 repetidos com desenhos diferentes tinham todos o
           mesmo texto "A7", e nao havia como saber se a forma tinha
           mudado de verdade. Agora cada cartao mostra nome + baixo +
           casas, que e a identidade da digitacao. */
        const forma = posicaoPreferida(a);
        const detalheForma = forma
          ? '<span class="forma-do-passo" title="Baixo que soa e digitação desta forma">' +
              'baixo ' + nomeBaixoPT(a) +
              ' · ' + Cavaco.comoTexto(forma.casas) +
            '</span>'
          : '';
        return '<div class="passo' + (selecionado ? ' selecionado' : '') + '" data-passo="' + i + '">' +
          '<button class="ouvir-mini" data-ouvir="' + i + '" title="Ouvir">♪</button>' +
          '<span class="nome">' + a.nome + '</span>' +
          detalheForma +
          '<span class="grau">' + (a.grau || '—') + '</span>' +
          '<button class="trocar-tipo" data-tipos-seq="' + i + '"' +
            ' title="Escolher qual baixo deste mesmo acorde: fundamental, terça, quinta, sétima ou passagem">⇄ tipo</button>' +
          /* Repetir este acorde: copia EXATAMENTE igual (mesmo nome,
             baixo e digitacao). Se quiser outro baixo/forma, edite o
             cartao novo depois de repetir. */
          '<button class="repetir-acorde" data-repetir="' + i + '"' +
            ' title="Repetir este acorde exatamente igual (mesmo baixo e digitação)">⟳ repetir</button>' +
          /* Remover: só no cartão selecionado (verde). Ação destrutiva,
             por isso fica no cartão em edição, não em todos. */
          (selecionado
            ? '<button class="remover-passo" data-remover="' + i + '"' +
              ' title="Remover este acorde da sequência">✕ remover</button>'
            : '') +
          (aberto ? painelDeBaixos(a, i) : '') +
          '</div>';
      }).join('');
    }
    $('btnDesfazer').disabled = estado.sequencia.length === 0;
    $('btnLimpar').disabled = estado.sequencia.length === 0;
    $('btnTocarSequencia').disabled = estado.sequencia.length === 0;
  }

  /* ---------- Painel de variações de tipo ----------
     Mesma fundamental, outros tipos que mantêm a função do acorde
     depois do anterior. A lista vem de harmonia.js (VARIANTES_DE_TIPO),
     escrita em graus: vale nos 24 tons.
        origem 'bolha' -> escolher o tipo ANTES de entrar na sequencia.
        No cartao da sequencia o painel e de BAIXOS (painelDeBaixos), nao de tipos. */
  function painelDeTipos(indice, tipo, origem, posicao) {
    const variantes = Harmonia.variacoesDeTipo(estado.tonica, estado.modo, indice, tipo);
    return '<div class="painel-tipos">' +
      '<span class="painel-titulo">Mesma nota, outro tipo:</span>' +
      variantes.map(v =>
        '<button class="opcao-tipo' + (v.atual ? ' atual' : '') + '"' +
        ' data-escolher-tipo="' + v.tipo + '" data-origem="' + origem + '"' +
        ' data-posicao="' + posicao + '" title="' + v.rotulo + '">' +
        v.nome + '</button>').join('') +
      '<button class="fechar-tipos" data-fechar-tipos="1">✕ fechar</button>' +
      '</div>';
  }

  /* ---------- Painel de BAIXOS do cartão da sequência ----------
     Pedido do usuário: ao clicar em "⇄ tipo" num cartão, ele quer
     escolher QUAL C7 é aquele — puro (fundamental), com baixo na
     terça, na quinta, na sétima, ou com baixo de passagem (nota
     fora do acorde, ex.: C7/F#). Outros tipos de acorde (C, C9…)
     NÃO entram aqui: isso mudaria a harmonia, e este painel é
     dedicado ao MESMO acorde com outro baixo.

     A faixa separada "ficar neste acorde, mudar só o baixo" saiu:
     o conteúdo dela vive agora neste painel. A faixa de posições
     ("⇄ outras posições") continua dedicada às formas/shapes.

     Cada opção de baixo dentro do acorde mostra o papel e as casas
     da forma preferida, para você ver o que vai soar antes de
     clicar. Os baixos de passagem vêm numa segunda fila tracejada:
     o cavaco toca o acorde e quem faz o baixo é o violão/baixo. */
  function painelDeBaixos(a, posicao) {
    const bemol = /^[A-G]b/.test(a.nome);
    const base = Harmonia.montarNome(a.indice, a.tipo, bemol);
    const dentro = Harmonia.mesmosAcordeOutroBaixo(a.indice, a.tipo, bemol);
    const notas = Harmonia.notasDoAcorde(a.indice, a.tipo);
    const passagem = [];
    for (let n = 0; n < 12; n++) {
      if (!notas.includes(n)) passagem.push(n);
    }
    const baixoAtual = (a.baixo === undefined || a.baixo === null) ? a.indice : a.baixo;
    return '<div class="painel-tipos painel-baixos">' +
      '<span class="painel-titulo">Qual ' + base + '? Mesmo acorde, outro baixo:</span>' +
      dentro.map(o =>
        '<button class="opcao-tipo opcao-baixo' +
          (o.baixo === baixoAtual && !a.baixoDePassagem ? ' atual' : '') + '"' +
        ' data-escolher-baixo="' + o.baixo + '" data-posicao="' + posicao + '"' +
        ' title="' + o.porque.replace(/"/g, '&quot;') + '">' +
        '<b>' + o.nome + '</b>' +
        '<span class="papel-do-baixo">' +
          (o.ehFundamental ? 'fundamental' : o.funcao.replace('Mesmo acorde, baixo na ', '')) +
          ' · ' + Cavaco.comoTexto(o.posicao.casas) +
        '</span></button>').join('') +
      '<span class="painel-titulo titulo-passagem">Baixo de passagem (nota fora do acorde):</span>' +
      passagem.map(n =>
        '<button class="opcao-tipo opcao-passagem' +
          (a.baixoDePassagem && a.baixo === n ? ' atual' : '') + '"' +
        ' data-baixo-passagem="' + n + '" data-posicao="' + posicao + '"' +
        ' title="O cavaco toca o acorde como no desenho; quem faz este baixo é o violão ou o baixo.">' +
        base + '/' + Harmonia.nomeDaNota(n, bemol) + '</button>').join('') +
      '<button class="fechar-tipos" data-fechar-tipos="1">✕ fechar</button>' +
      '</div>';
  }

  /* "Não sei o tom": junta as sugestões de todos os tons possíveis.
     Cada tom entra com o peso do seu encaixe na sequência; o mesmo
     acorde vindo de dois tons fica com o caminho mais forte, e o
     rótulo diz de qual tom ele veio. */
  function sugestoesDeVariosTons(atual) {
    const cand = estado.tonsPossiveis;
    const max = cand[0].pontos || 1;
    const mapa = new Map();
    for (const c of cand) {
      const fator = c.pontos / max;
      for (const s of Harmonia.sugerir(c.tonica, c.modo, atual)) {
        const peso = s.peso * fator;
        const ja = mapa.get(s.nome);
        if (ja && ja.peso >= peso) continue;
        mapa.set(s.nome, Object.assign({}, s, {
          peso: peso,
          nivel: Harmonia.nivelDoPeso(peso),
          tomOrigem: nomeDoTomDe(c.tonica, c.modo),
          grauNoTom: s.grau
        }));
      }
    }
    return Array.from(mapa.values()).sort((a, b) => b.peso - a.peso);
  }

  /* ---------- Bolhas ---------- */
  function pintarBolhas() {
    const alvo = $('bolhas');
    const atual = acordeAtual();

    if (!atual) {
      alvo.innerHTML = '<p style="color:#5d6773;font-size:14px;margin:0">' +
        'Escolha o primeiro acorde para ver as sugestões.</p>';
      $('explicacao').innerHTML = '';
      return;
    }

    const sugestoes = (estado.tomAuto && estado.tonsPossiveis.length)
      ? sugestoesDeVariosTons(atual)
      : Harmonia.sugerir(estado.tonica, estado.modo, atual);
    if (!sugestoes.length) {
      alvo.innerHTML = '<p style="color:#5d6773;font-size:14px;margin:0">' +
        'Não tenho sugestão a partir de <b>' + atual.nome + '</b> neste tom. ' +
        'Isso pode ser uma lacuna nas regras — me avise.</p>';
      $('explicacao').innerHTML = '';
      return;
    }

    /* Quais bolhas mostrar.
       Primeiro as principais, por peso. Mas garantimos que pelo
       menos uma de cada nível apareça: senão, num acorde com muitos
       caminhos fortes, você nunca veria o círculo pequeno e a
       legenda dos três níveis ficaria sem sentido na tela. */
    let mostrar;
    if (estado.verTodas) {
      mostrar = sugestoes;
    } else {
      mostrar = sugestoes.slice(0, estado.quantasBolhas);
      for (const nivel of ['alto', 'medio', 'baixo']) {
        if (mostrar.some(s => s.nivel === nivel)) continue;
        const primeira = sugestoes.find(s => s.nivel === nivel);
        if (primeira) mostrar.push(primeira);
      }
      // Mantém a ordem por peso depois de acrescentar as que faltavam.
      mostrar.sort((a, b) => b.peso - a.peso);
    }

    alvo.innerHTML = mostrar.map((s, i) => {
      const nivel = NIVEIS[s.nivel] || NIVEIS.baixo;
      const aberto = estado.tiposAbertos && estado.tiposAbertos.origem === 'bolha' &&
        estado.tiposAbertos.posicao === i;
      return '<div class="bolha-envolve">' +
        '<button class="bolha ' + s.nivel + (s.confirmar ? ' confirmar' : '') + '"' +
        ' data-sugestao="' + i + '"' +
        ' style="width:' + nivel.diametro + 'px;height:' + nivel.diametro + 'px"' +
        ' title="' + s.porque.replace(/"/g, '&quot;') + '">' +
        '<span class="acorde" style="font-size:' + nivel.fonte + 'px">' + s.nome + '</span>' +
        '<span class="grau">' + s.grau + '</span>' +
        '</button>' +
        '<span class="bolha-legenda"><strong>' + s.funcao + '</strong>' +
        nivel.rotulo + (s.tomOrigem ? ' · de ' + s.tomOrigem : '') +
        (s.confirmar ? ' · <span class="aviso">a confirmar</span>' : '') +
        '</span>' +
        '<button class="trocar-tipo" data-tipos-bolha="' + i + '"' +
        ' title="Escolher outro tipo desta mesma nota antes de adicionar">⇄ tipo</button>' +
        (aberto ? painelDeTipos(s.indice, s.tipo, 'bolha', i) : '') +
        '</div>';
    }).join('');

    // Guarda para o clique e para o texto de explicação.
    estado.sugestoesAtuais = mostrar;

    // Botão "ver mais" / "ver menos".
    const resto = sugestoes.length - mostrar.length;
    const botao = $('btnVerMais');
    if (estado.verTodas) {
      botao.classList.remove('escondido');
      botao.textContent = '↑ Ver só as principais';
      $('infoResto').textContent = 'Todas as ' + sugestoes.length +
        ' sugestões a partir de ' + atual.nome + '.';
    } else if (resto > 0) {
      botao.classList.remove('escondido');
      botao.textContent = '↓ Ver mais ' + resto + (resto === 1 ? ' sugestão' : ' sugestões');
      $('infoResto').textContent = 'Mostrando ' + mostrar.length + ' de ' +
        sugestoes.length + ' caminhos a partir de ' + atual.nome + '.';
    } else {
      botao.classList.add('escondido');
      $('infoResto').textContent = 'Todas as ' + sugestoes.length +
        ' sugestões a partir de ' + atual.nome + '.';
    }

    $('explicacao').innerHTML = 'Passe o mouse ou toque numa bolha para ler o porquê. ' +
      'Círculo maior = caminho mais comum no estilo. ' +
      '<b>⇄ tipo</b> troca por outro acorde da mesma nota antes de adicionar.';
  }

  function explicar(s) {
    $('explicacao').innerHTML = '<b>' + s.nome + '</b> — ' + s.grau + ' grau, ' +
      s.funcao.toLowerCase() + '. ' + s.porque +
      (s.tomOrigem ? ' Vem do tom <b>' + s.tomOrigem + '</b> (' + s.grauNoTom + ' nesse tom).' : '') +
      (s.confirmar ? ' <b style="color:#a86a12">(Regra a confirmar: me diga se soa certo no samba.)</b>' : '');
  }

  /* ---------- Desenho ---------- */
  function pintarDesenho() {
    const atual = acordeAtual();
    const cartao = $('cartaoDesenho');
    if (!atual) { cartao.classList.add('escondido'); return; }
    cartao.classList.remove('escondido');

    estado.indiceAtual = atual.indice;
    estado.tipoAtual = atual.tipo;
    // Se o nome do acorde foi escrito com bemol, as notas do desenho
    // também aparecem com bemol (Réb em vez de Dó#).
    estado.bemolAtual = /^[A-G]b/.test(atual.nome);

    const posicao = posicaoPreferida(atual);
    const lista = posicoesVisiveis(atual);

    if (!posicao) {
      $('desenhoPrincipal').innerHTML = '<p>Não achei posição tocável para este acorde. Me avise.</p>';
      return;
    }

    /* Que notas escrever no titulo.
       Normalmente as do acorde (La Do# Mi Sol). Mas quando o desenho
       omite alguma — a quinta nos acordes de 5 notas, ou a fundamental
       nas formas do cavaco — escrever a nota que NAO soa enganaria:
       o titulo dizia "La" numa forma em que nenhum La esta soando.
       Nesse caso mostramos as notas que realmente soam, sem repetir,
       na ordem do braco (do grave para o agudo). */
    const notasTeoricas = Harmonia.notasDoAcorde(atual.indice, atual.tipo);
    /* As notas do titulo na escrita do INTERVALO, igual ao nome do
       baixo: C7 mostra Sib (a setima), nao La#. Assim o titulo, o
       nome e o rotulo do baixo contam a mesma historia. */
    const notaPT = n => ptDaCifra(Harmonia.nomeDoBaixo(atual.indice, atual.tipo, n, estado.bemolAtual));
    const notasTexto = posicao.omitidas.length
      ? [...new Set(posicao.notas.filter(n => n !== null))].map(notaPT).join(' · ')
      : notasTeoricas.map(notaPT).join(' · ');

    // Baixo trocado: mostra qual nota está no baixo e avisa se não
    // existe posição tocável com ela (aí vale a posição principal).
    const temBaixoTrocado = atual.baixo !== undefined && atual.baixo !== null;
    /* BAIXO DE PASSAGEM (A7/F): o Fa nao pertence ao A7. O desenho
       mostra o A7 e o Fa fica com o violao ou o baixo — linha
       descendente La-Sol-Fa-Mi. Nao avisamos "nao achei posicao":
       nao e falha, e assim que se toca. Mas a tela TEM que dizer,
       senao pareceria que o Fa esta soando no desenho. */
    const ehPassagem = !!atual.baixoDePassagem;
    const tituloBaixo = temBaixoTrocado
      ? ' <span class="' + (ehPassagem ? 'baixo-passagem' : 'baixo-trocado') + '">baixo em ' +
        nomeBaixoPT(atual) + (ehPassagem ? ' (passagem)' : '') + '</span>'
      : '';
    const todasDoAcorde = Cavaco.posicoes(atual.indice, atual.tipo);
    const existeComBaixo = !temBaixoTrocado || todasDoAcorde.some(p =>
      p.notas.find(n => n !== null) === atual.baixo);
    const avisoBaixo = ehPassagem
      ? '<div class="aviso-sem-fundamental">O baixo em ' +
        nomeBaixoPT(atual) + ' é nota de passagem: não pertence ao ' +
        atual.nome.split('/')[0] + '. O cavaco toca o acorde como no desenho; quem faz o ' +
        nomeBaixoPT(atual) + ' é o violão ou o baixo. ' +
        'É a linha de baixo caminhando (Lá–Sol–Fá–Mi), não um acorde novo.</div>'
      : (temBaixoTrocado && !existeComBaixo)
        ? '<div class="aviso-audio">Não achei posição de ' + atual.nome.split('/')[0] +
          ' com ' + nomeBaixoPT(atual) + ' no baixo. ' +
          'Mostrando a posição principal.</div>'
        : '';

    const idxSel = indiceSelecionado();
    const editando = (idxSel !== null && idxSel !== estado.sequencia.length - 1)
      ? '<div class="editando-passo">Editando o acorde ' + (idxSel + 1) + ' de ' +
        estado.sequencia.length + ' da sequência — as alterações de forma e baixo ' +
        'valem para este cartão.</div>'
      : '';
    $('desenhoPrincipal').innerHTML =
      editando +
      '<div class="desenho-bloco">' +
        '<div class="desenho-titulo">' + atual.nome + tituloBaixo +
          ' <span>' + posicao.regiao + ' — notas: ' + notasTexto + '</span></div>' +
        desenharBraco(posicao) +
        '<div class="desenho-acoes">' +
          '<button class="principal" id="btnOuvir">♪ Ouvir</button>' +
          '<button id="btnVariacoes">⇄ outras posições (' + lista.length + ')</button>' +
          (posicao.omitidas.length
            ? '<span class="nota-omitida">' + posicao.omitidas.join(', ') + ' omitida</span>'
            : '') +
        '</div>' +
        avisoBaixo +
        /* Forma sem a fundamental: avisa o que voce esta ouvindo.
           No samba o baixo fica com o violao ou o surdo, e o cavaco
           toca assim o tempo todo (o A7 na 2a casa: 2-0-2-2). Nao e
           erro, mas quem ouve precisa saber que a fundamental nao
           esta soando aqui. */
        (posicao.semFundamental
          ? '<div class="aviso-sem-fundamental">Esta forma não tem a fundamental (' +
            nomeNota(Harmonia.notasDoAcorde(atual.indice, atual.tipo)[0], estado.bemolAtual) +
            '). Soam a terça e a sétima, que definem o acorde — é assim que o ' +
            'cavaco costuma tocar no samba, com o baixo no violão ou no surdo. ' +
            'O ♪ Ouvir toca exatamente o desenho.</div>'
          : '') +
        '<div id="avisoAudio"></div>' +
      '</div>';

    // Faixa de variações
    const faixa = $('variacoes');
    if (estado.mostrarVariacoes) {
      faixa.classList.remove('escondido');
      /* Qual cartao da faixa esta marcado: o que tem as MESMAS casas
         da forma escolhida para este passo. Antes comparava por indice
         num mapa por nome, e seis A7 ficavam todos marcados juntos. */
      const posicaoAtual = posicaoPreferida(atual);
      const chaveAtual = posicaoAtual ? posicaoAtual.casas.join(',') : null;
      // Botões "mostrar pelo baixo": fundamental, terça, quinta, sétima...
      // Só os baixos que realmente existem em alguma posição tocável.
      const baixosPossiveis = [...new Set(lista.map(p =>
        ((p.notas.find(n => n !== null) - atual.indice + 12) % 12)))];
      const filtroHtml =
        '<div class="filtro-baixo"><span>Mostrar pelo baixo:</span>' +
        '<button data-filtro-baixo="todos" class="' +
          (estado.filtroBaixo === null ? 'ativo' : '') + '">todos</button>' +
        baixosPossiveis.map(d =>
          '<button data-filtro-baixo="' + d + '" class="' +
          (estado.filtroBaixo === d ? 'ativo' : '') + '">' +
          (NOMES_GRAU_NO_BAIXO[d] || d) + '</button>').join('') +
        '</div>';

      faixa.innerHTML =
        '<h3>Todas as posições de ' + atual.nome + ' até a ' + Cavaco.CASA_MAXIMA + 'ª casa</h3>' +
        '<p class="dica">Ordenadas da mais fácil para a mais difícil. Clique numa para usá-la. ' +
        'O círculo verde é a fundamental do acorde. O nome do baixo em cada desenho ' +
        'diz se é posição fundamental ou inversão.</p>' +
        filtroHtml +
        '<div class="lista-variacoes">' +
        lista.map((p, i) => {
          /* Marcado pelo desenho, nao pelo indice: assim o cartao certo
             fica destacado mesmo com filtro de baixo ativo. */
          const ativa = chaveAtual !== null && p.casas.join(',') === chaveAtual;
          const notaBaixo = p.notas.find(n => n !== null);
          /* Tres casos, nao dois: fundamental no baixo, inversao
             (fundamental presente em outra corda) e forma SEM a
             fundamental. Chamar a terceira de "inversao" seria errado:
             numa inversao a fundamental ainda soa, aqui nao. */
          const rotuloBaixo = p.semFundamental ? ' (sem fundamental)' :
            (notaBaixo !== atual.indice ? ' (inversão)' : '');
          return '<div class="variacao' + (ativa ? ' escolhida' : '') +
            (p.semFundamental ? ' sem-fundamental' : '') + '" data-variacao="' + i + '">' +
            desenharBraco(p, { pequeno: true }) +
            '<div class="rotulo">' + p.regiao + '</div>' +
            '<div class="casas">' + Cavaco.comoTexto(p.casas) + '</div>' +
            '<div class="casas baixo-da-posicao' + (rotuloBaixo ? ' inversao' : '') + '">baixo: ' +
              ptDaCifra(Harmonia.nomeDoBaixo(atual.indice, atual.tipo, notaBaixo, estado.bemolAtual)) + rotuloBaixo + '</div>' +
            (p.omitidas.length ? '<div class="casas" style="color:#a86a12">sem ' +
              p.omitidas.join(',') + '</div>' : '') +
            '</div>';
        }).join('') +
        '</div>';
    } else {
      faixa.classList.add('escondido');
      faixa.innerHTML = '';
    }
  }

  function pintarTudo() {
    pintarSequencia();
    pintarBolhas();
    pintarDesenho();
  }

  /* ============================================================
     AÇÕES
     ============================================================ */

  async function ouvirAcorde(acorde) {
    const posicao = posicaoPreferida(acorde);
    if (!posicao) return;
    const r = await Som.ouvir(acorde.nome, posicao.notas);
    const aviso = $('avisoAudio');
    if (!aviso) return;
    if (r.real) {
      aviso.innerHTML = '';
    } else {
      aviso.innerHTML = '<div class="aviso-audio">Som provisório (sintético). ' +
        'Para usar sua gravação, salve o arquivo como <b>' + r.arquivo + '</b> ' +
        'e recarregue a página.</div>';
    }
  }

  /* ============================================================
     ESCOLHA DO ACORDE (nota + tipo, ou digitado)
     Vale para o primeiro acorde e para qualquer próximo.
     ============================================================ */

  // Lê os dois menus e devolve o acorde escolhido.
  function acordeDosMenus() {
    // O valor do menu vem como "1" ou "1-b" (bemol). Precisamos
    // separar o número do sinal antes de converter, senão vira NaN.
    const bruto = String($('selNota').value);
    const indice = parseInt(bruto, 10);
    const tipo = $('selTipo').value;
    const usarBemol = bruto.endsWith('-b');
    return {
      nome: Harmonia.montarNome(indice, tipo, usarBemol),
      indice, tipo,
      grau: Harmonia.grauDoAcorde(estado.tonica, estado.modo, indice) || 'fora'
    };
  }

  function montarMenus() {
    // Menu de notas: as 12, com sustenido e bemol quando existem.
    const notas = Harmonia.listaDeNotas();
    let html = '';
    for (const n of notas) {
      if (n.bemol) {
        // Duas opções para a mesma nota: uma escrita com #, outra com b.
        html += '<option value="' + n.indice + '">' + n.sustenido + '  (' + nomeNota(n.indice) + ')</option>';
        html += '<option value="' + n.indice + '-b">' + n.bemol + '  (' + nomeNota(n.indice) + ')</option>';
      } else {
        html += '<option value="' + n.indice + '">' + n.sustenido + '  (' + nomeNota(n.indice) + ')</option>';
      }
    }
    $('selNota').innerHTML = html;
    $('selNota').value = '0';

    // Menu de tipos: na ordem do harmonia.js, maior simples primeiro.
    $('selTipo').innerHTML = Harmonia.listaDeTipos().map(t =>
      '<option value="' + t.chave + '">' + t.rotulo + ' — ' + t.nome + '</option>').join('');
    $('selTipo').value = 'maj';

    /* Menu de TOM: as 12 notas, editável. Quando a nota tem duas
       escritas mostramos as duas (Dó# / Réb); a escrita que as
       sugestões usam segue a convenção do tom (TONS_COM_BEMOL).
       Antes este menu tinha uma opção só e ficava desabilitado. */
    $('selTom').innerHTML =
      '<option value="auto">Não sei o tom — descobrir pelos acordes</option>' +
      notas.map(n => {
      const rotulo = n.bemol
        ? nomeNota(n.indice) + ' / ' + nomeNota(n.indice, true) +
          '  (' + n.sustenido + '/' + n.bemol + ')'
        : nomeNota(n.indice) + '  (' + n.sustenido + ')';
      return '<option value="' + n.indice + '">' + rotulo + '</option>';
    }).join('');
    $('selTom').value = estado.tomAuto ? 'auto' : String(estado.tonica);
  }

  function atualizarPrevia() {
    const a = acordeDosMenus();
    $('preVisualizacao').textContent = a.nome;
  }

  function avisar(texto, tipo) {
    $('avisoAcorde').innerHTML = texto
      ? '<div class="aviso-acorde ' + tipo + '">' + texto + '</div>'
      : '';
  }

  // Acrescenta um acorde à sequência (ou começa uma, se estiver vazia).
  /* Chave da memoria: a nota+tipo PEDIDOS. '9|m' = La menor, venha ele
     de bolha, de menu ou digitado (Am, La menor, Am7(5-) normalizado...).
     Usar indice+tipo (e nao o texto) faz Am e Am digitado por outro nome
     enharmonico cairem na mesma memoria — sao o mesmo acorde. */
  function chaveDoAcorde(a) {
    return a.indice + '|' + a.tipo;
  }

  /* Guarda a versao ATUAL deste passo como a ultima daquele acorde.
     Chamada ao entrar e sempre que o usuario edita (baixo, forma, repetir). */
  function guardarMemoria(passo) {
    if (!passo) return;
    const chave = passo.chave || chaveDoAcorde(passo);
    estado.memoria[chave] = {
      nome: passo.nome,
      baixo: passo.baixo,
      baixoDePassagem: passo.baixoDePassagem,
      casas: passo.casas ? passo.casas.slice() : undefined
    };
  }

  /* Aviso discreto de que a memoria foi usada, para a pessoa entender
     por que o acorde entrou diferente do nome que ela clicou. */
  function notaLembrado(res) {
    if (!res.lembrado) return '';
    return ' <span class="nota-lembrado">↺ Lembrei da última versão: você tinha deixado o ' +
      res.nomePedido + ' como <b>' + res.passo.nome + '</b>. Clique no cartão se quiser outro.</span>';
  }

  // Acrescenta um acorde à sequência, lembrando a última versão dele.
  function usarAcorde(a) {
    const chave = chaveDoAcorde(a);
    const nomePedido = a.nome;
    let final = a;
    let lembrado = false;
    /* So aplicamos a memoria quando o pedido NAO traz um baixo explicito.
       Digitar "Am/E" e uma escolha clara: manda, e atualiza a memoria.
       Clicar a bolha "Am" (sem baixo) reproduz a ultima versao do Am. */
    const pediuBaixo = a.baixo !== undefined && a.baixo !== null;
    const mem = estado.memoria[chave];
    if (!pediuBaixo && mem) {
      const r = Harmonia.analisarAcorde(mem.nome);
      if (r.ok) {
        final = {
          nome: r.nome, indice: r.indice, tipo: r.tipo,
          baixo: r.baixo, baixoDePassagem: r.baixoDePassagem,
          casas: mem.casas ? mem.casas.slice() : undefined
        };
        lembrado = final.nome !== nomePedido;
      }
    }
    const passo = {
      nome: final.nome, indice: final.indice, tipo: final.tipo,
      grau: Harmonia.grauDoAcorde(estado.tonica, estado.modo, final.indice) || 'fora',
      baixo: final.baixo,
      // Marca de baixo de passagem (A7/F): o Fa nao pertence ao A7.
      baixoDePassagem: final.baixoDePassagem,
      // A forma deste passo, guardada aqui e nao num mapa por nome.
      casas: final.casas ? final.casas.slice() : undefined,
      // De qual acorde-pedido este passo nasceu (para atualizar a memoria).
      chave: chave
    };
    estado.sequencia.push(passo);
    guardarMemoria(passo);
    if (estado.tomAuto) atualizarTomAuto();
    estado.selecionado = estado.sequencia.length - 1;
    estado.mostrarVariacoes = false;
    estado.tiposAbertos = null;
    estado.filtroBaixo = null;
    $('tituloEscolha').textContent = 'Escolher o próximo acorde';
    pintarTudo();
    return { passo: passo, lembrado: lembrado, nomePedido: nomePedido };
  }

  /* SELECIONAR UM PASSO (o cartão verde)
     ---------------------------------------------------------
     Clique em qualquer cartão da sequência move o verde para ele e
     abre a faixa de posições, para editar o baixo/forma. Clicar de
     novo no mesmo cartão alterna a faixa. Só um cartão fica verde. */
  function selecionarPasso(posicao) {
    if (posicao < 0 || posicao >= estado.sequencia.length) return;
    const ja = estado.selecionado === posicao;
    estado.selecionado = posicao;
    estado.tiposAbertos = null;
    estado.filtroBaixo = null;
    estado.mostrarVariacoes = ja ? !estado.mostrarVariacoes : true;
    pintarTudo();
  }

  /* REMOVER UM PASSO da sequência (botão ✕ do cartão selecionado).
     Depois de remover, o verde vai para o cartão vizinho. */
  function removerPasso(posicao) {
    if (posicao < 0 || posicao >= estado.sequencia.length) return;
    const removido = estado.sequencia[posicao];
    estado.sequencia.splice(posicao, 1);
    estado.tiposAbertos = null;
    estado.filtroBaixo = null;
    if (!estado.sequencia.length) {
      estado.selecionado = null;
      estado.mostrarVariacoes = false;
      $('tituloEscolha').textContent = 'Escolher o primeiro acorde';
    } else {
      estado.selecionado = Math.min(posicao, estado.sequencia.length - 1);
    }
    Som.parar();
    if (estado.tomAuto) atualizarTomAuto();
    avisar('<b>' + removido.nome + '</b> removido da sequência.', 'ok');
    pintarTudo();
  }

  /* REPETIR UM ACORDE DA SEQUENCIA
     ---------------------------------------------------------
     Pedido do usuario (revisado): repetir e COPIAR EXATAMENTE IGUAL.
     Se o cartao e Am, o repetido e Am; se e Am/F, o repetido e Am/F,
     com o mesmo baixo e a mesma digitacao. Nada de andar com o baixo
     sozinho — a versao antiga fazia isso e foi revogada.

     Cada passo guarda suas PROPRIAS casas (copia, nao referencia),
     entao editar o repetido depois nao afeta o original, e vice-versa.
     Se quiser outro baixo/forma, e so editar o cartao novo. */
  function repetirAcorde(posicao) {
    const a = estado.sequencia[posicao];
    if (!a) return;
    const novo = {
      nome: a.nome, indice: a.indice, tipo: a.tipo,
      grau: a.grau, baixo: a.baixo,
      baixoDePassagem: a.baixoDePassagem,
      casas: a.casas ? a.casas.slice() : undefined,
      chave: a.chave || chaveDoAcorde(a)
    };

    estado.sequencia.push(novo);
    guardarMemoria(novo);
    if (estado.tomAuto) atualizarTomAuto();
    estado.selecionado = estado.sequencia.length - 1;
    estado.mostrarVariacoes = false;
    estado.tiposAbertos = null;
    estado.filtroBaixo = null;
    $('tituloEscolha').textContent = 'Escolher o próximo acorde';
    pintarTudo();
    avisar('<b>' + a.nome + '</b> repetido — cópia exata' +
           (novo.casas ? ' (' + Cavaco.comoTexto(novo.casas) + ')' : '') +
           '. Mesmo baixo e digitação; edite o cartão novo se quiser outro.', 'ok');
  }

  /* Troca o BAIXO de um cartão da sequência (painel "⇄ tipo").
     O acorde e a função NÃO mudam: só a nota mais grave. Quando o
     baixo é nota do acorde, fixamos também a forma preferida daquele
     baixo, para o desenho mostrar exatamente o que o nome diz.
     Em baixo de passagem (nota fora do acorde) não existe forma com
     aquela nota no baixo: o desenho mostra a forma principal e a
     tela avisa que o baixo fica com o violão/baixo. */
  function trocarBaixoNaSequencia(posicao, baixo, ehPassagem) {
    const a = estado.sequencia[posicao];
    if (!a) return;
    estado.selecionado = posicao;
    const bemol = /^[A-G]b/.test(a.nome);
    const base = Harmonia.montarNome(a.indice, a.tipo, bemol);
    const antigo = a.nome;
    if (ehPassagem) {
      a.baixo = baixo;
      a.baixoDePassagem = true;
      a.nome = base + '/' + Harmonia.nomeDaNota(baixo, bemol);
      delete a.casas;
    } else {
      const o = Harmonia.mesmosAcordeOutroBaixo(a.indice, a.tipo, bemol)
        .find(x => x.baixo === baixo);
      if (!o) return;
      a.casas = o.posicao.casas.slice();
      if (o.ehFundamental) {
        delete a.baixo;
        delete a.baixoDePassagem;
        a.nome = base;
      } else {
        a.baixo = baixo;
        a.baixoDePassagem = false;
        a.nome = o.nome;
      }
    }
    estado.tiposAbertos = null;
    estado.filtroBaixo = null;
    Som.parar();
    avisar('<b>' + antigo + '</b> agora é <b>' + a.nome + '</b> — mesmo acorde, ' +
      (ehPassagem ? 'baixo de passagem (nota fora do acorde).'
        : (a.baixo === undefined ? 'posição fundamental.'
          : 'baixo em ' + nomeBaixoPT(a) + '.')), 'ok');
    guardarMemoria(a);
    pintarTudo();
  }

  /* Abre/fecha o painel de tipos. origem: 'bolha' ou 'sequencia'. */
  function alternarPainelTipos(origem, posicao) {
    const ja = estado.tiposAbertos;
    estado.tiposAbertos = (ja && ja.origem === origem && ja.posicao === posicao)
      ? null
      : { origem, posicao };
    if (origem === 'bolha') { pintarBolhas(); return; }
    // Abrir o painel de tipos de um cartão também o seleciona (verde),
    // para o desenho e as posições mostrarem o acorde em edição.
    estado.selecionado = posicao;
    estado.filtroBaixo = null;
    pintarTudo();
  }

  function adicionarDosMenus() {
    const a = acordeDosMenus();
    const res = usarAcorde(a);
    avisar('<b>' + res.passo.nome + '</b> entrou na sequência.' + notaLembrado(res), 'ok');
  }

  function adicionarDigitado() {
    const texto = $('txtAcorde').value;
    const r = Harmonia.analisarAcorde(texto);
    if (!r.ok) {
      avisar(r.motivo, 'erro');
      return;
    }
    // Mostra nos menus o que foi entendido, para você conferir.
    const bemolDigitado = r.raiz.includes('b');
    $('selNota').value = String(r.indice) + (bemolDigitado ? '-b' : '');
    $('selTipo').value = r.tipo;
    atualizarPrevia();
    // Com baixo trocado, a prévia mostra o nome completo (B7/F#).
    if (r.baixo !== undefined && r.baixo !== null) {
      $('preVisualizacao').textContent = r.nome;
    }
    const res = usarAcorde(r);
    const p = res.passo;
    // A prévia mostra o que REALMENTE entrou (pode ser a versão lembrada).
    $('preVisualizacao').textContent = p.nome;
    const textoBaixo = (p.baixo !== undefined && p.baixo !== null)
      ? ' (baixo em ' + nomeBaixoPT(p) + ')' : '';
    avisar('Entendi <b>' + p.nome + '</b>' + textoBaixo + '. Adicionado à sequência.' + notaLembrado(res), 'ok');
    $('txtAcorde').value = '';
  }

  /* ============================================================
     TOM DA MÚSICA (editável: 12 tons × 2 modos)
     ------------------------------------------------------------
     Antes os menus de tom/modo ficavam desabilitados (Etapa 1, só
     Dó maior). Agora valem os 24 tons: sugestões, graus e variações
     de tipo passam a seguir o tom escolhido.

     Os acordes já na sequência NÃO mudam de nome — só o grau é
     recalculado. A pessoa escolheu aqueles acordes; o tom é o
     contexto de análise, não uma ordem para reescrever a cifra.
     ============================================================ */
  function bemolDoTom() {
    // Mesma função do motor: uma convenção só, em todo o site.
    return Harmonia.tomUsaBemol(estado.tonica, estado.modo);
  }

  function nomeDoTom() {
    return nomeNota(estado.tonica, bemolDoTom()) +
      (estado.modo === 'menor' ? ' menor' : ' maior');
  }

  function nomeDoTomDe(tonica, modo) {
    return nomeNota(tonica, Harmonia.tomUsaBemol(tonica, modo)) +
      (modo === 'menor' ? ' menor' : ' maior');
  }

  /* "Não sei o tom": recalcula os tons possíveis da sequência.
     O mais provável vira o tom interno (graus, desenho, variações),
     mas as sugestões continuam vindo de TODOS os tons possíveis,
     ponderadas pelo encaixe de cada um. Chamada a cada acorde
     novo, removido ou desfeito. */
  function atualizarTomAuto() {
    estado.tonsPossiveis = estado.sequencia.length
      ? Harmonia.tonsPossiveis(estado.sequencia)
      : [];
    if (estado.tonsPossiveis.length) {
      estado.tonica = estado.tonsPossiveis[0].tonica;
      estado.modo = estado.tonsPossiveis[0].modo;
    }
    for (const a of estado.sequencia) {
      a.grau = Harmonia.grauDoAcorde(estado.tonica, estado.modo, a.indice) || 'fora';
    }
    atualizarBadgeTom();
  }

  function atualizarBadgeTom() {
    if (estado.tomAuto) {
      const c = estado.tonsPossiveis[0];
      $('badgeTom').textContent = c
        ? 'Tom provável: ' + nomeDoTomDe(c.tonica, c.modo)
        : 'Não sei o tom';
      return;
    }
    $('badgeTom').textContent = nomeDoTom();
  }

  function mudarTom() {
    if ($('selTom').value === 'auto') {
      estado.tomAuto = true;
      $('selModo').disabled = true;
      estado.tiposAbertos = null;
      atualizarTomAuto();
      pintarTudo();
      pintarBotoesTom();
      avisar('Sem tom definido: as sugestões vêm dos <b>tons possíveis</b> ' +
        'da sua sequência, e o tom provável aparece no topo.', 'ok');
      return;
    }
    estado.tomAuto = false;
    $('selModo').disabled = false;
    estado.tonica = parseInt($('selTom').value, 10);
    estado.modo = $('selModo').value;
    // Recalcula o grau de cada passo no novo tom (o nome fica).
    for (const a of estado.sequencia) {
      a.grau = Harmonia.grauDoAcorde(estado.tonica, estado.modo, a.indice) || 'fora';
    }
    // As variações de tipo dependem do tom: fecha painéis abertos.
    estado.tiposAbertos = null;
    atualizarBadgeTom();
    pintarTudo();
    avisar('Tom da música: <b>' + nomeDoTom() + '</b>. ' +
      'Sugestões e graus agora seguem este tom.', 'ok');
    pintarBotoesTom();
  }

  /* ============================================================
     TOM EM DOIS PASSOS (botões)
     ------------------------------------------------------------
     Passo 1: 8 botões — "Não sei o tom" + as 7 letras. O clicado
     fica verde. Passo 2 (só após escolher uma letra): as variantes
     daquela letra (natural / # / b, quando existem) + Maior/Menor.
     Os seletores antigos (selTom/selModo) continuam no DOM, escondidos:
     os botões os atualizam e disparam 'change', então mudarTom() e
     tudo que já os usava segue funcionando igual. */
  const LETRAS_TOM = [
    { letra: 'C', natural: 0 }, { letra: 'D', natural: 2 }, { letra: 'E', natural: 4 },
    { letra: 'F', natural: 5 }, { letra: 'G', natural: 7 }, { letra: 'A', natural: 9 },
    { letra: 'B', natural: 11 }
  ];
  /* Mapa explicito nota -> letra. A tecla preta entre Do e Re (1)
     pertence a Do (Do#); o Reb aparece como variante da letra Re.
     Sem este mapa fixo, Mi# (5) caia em Mi antes de Fa ser testado. */
  const LETRA_DA_TONICA = ['C','C','D','D','E','F','F','G','G','A','A','B'];
  const TECLAS_PRETAS = [1, 3, 6, 8, 10];
  function letraDaTonica(indice) {
    return LETRA_DA_TONICA[((indice % 12) + 12) % 12];
  }
  function variantesDaLetra(letra) {
    const l = LETRAS_TOM.find(x => x.letra === letra);
    const partes = [];
    const abaixo = (l.natural + 11) % 12;
    if (TECLAS_PRETAS.includes(abaixo)) partes.push({ i: abaixo, tipo: 'bemol' });
    partes.push({ i: l.natural, tipo: 'natural' });
    const acima = (l.natural + 1) % 12;
    if (TECLAS_PRETAS.includes(acima)) partes.push({ i: acima, tipo: 'sustenido' });
    return partes.map(x => {
      const sust = nomeNota(x.i, false);
      const bem = nomeNota(x.i, true);
      let rotulo = sust;
      if (x.tipo === 'bemol') rotulo = bem + '/' + sust;
      else if (x.tipo === 'sustenido' && bem !== sust) rotulo = sust + '/' + bem;
      return { indice: x.i, rotulo };
    });
  }
  function montarBotoesTom() {
    $('tomBotoes').innerHTML =
      '<button type="button" class="btn-tom btn-tom-auto" data-letra="auto">Não sei o tom</button>' +
      LETRAS_TOM.map(l =>
        '<button type="button" class="btn-tom" data-letra="' + l.letra + '">' +
        nomeNota(l.natural, false) + '</button>').join('');
    $('tomBotoes').addEventListener('click', e => {
      const b = e.target.closest('[data-letra]');
      if (!b) return;
      const letra = b.dataset.letra;
      if (letra === 'auto') {
        estado.letraTom = null;
        $('selTom').value = 'auto';
      } else {
        estado.letraTom = letra;
        const nat = LETRAS_TOM.find(x => x.letra === letra).natural;
        $('selTom').value = String(nat);
        // Vindo do "Não sei o tom", entra Maior por padrão; trocando
        // de letra dentro do modo manual, mantém o modo escolhido.
        if (estado.tomAuto) $('selModo').value = 'maior';
      }
      $('selTom').dispatchEvent(new Event('change'));
    });
    $('tomVariantes').addEventListener('click', e => {
      const b = e.target.closest('[data-indice]');
      if (!b) return;
      $('selTom').value = b.dataset.indice;
      $('selTom').dispatchEvent(new Event('change'));
    });
    $('tomPasso2').addEventListener('click', e => {
      const b = e.target.closest('[data-modo]');
      if (!b) return;
      $('selModo').value = b.dataset.modo;
      $('selModo').dispatchEvent(new Event('change'));
    });
    pintarBotoesTom();
  }
  function pintarBotoesTom() {
    const auto = estado.tomAuto;
    let letra = null;
    if (!auto) {
      letra = estado.letraTom;
      if (!letra || !variantesDaLetra(letra).some(v => v.indice === estado.tonica)) {
        letra = letraDaTonica(estado.tonica);
      }
    }
    document.querySelectorAll('#tomBotoes [data-letra]').forEach(b =>
      b.classList.toggle('ativo', auto ? b.dataset.letra === 'auto' : b.dataset.letra === letra));
    if (auto) { $('tomPasso2').classList.add('escondido'); return; }
    $('tomPasso2').classList.remove('escondido');
    $('rotuloQualNota').textContent = 'Qual ' + nomeNota(LETRAS_TOM.find(x => x.letra === letra).natural, false) + '?';
    $('tomVariantes').innerHTML = variantesDaLetra(letra).map(v =>
      '<button type="button" class="btn-tom' + (v.indice === estado.tonica ? ' ativo' : '') +
      '" data-indice="' + v.indice + '">' + v.rotulo + '</button>').join('');
    document.querySelectorAll('#tomPasso2 [data-modo]').forEach(b =>
      b.classList.toggle('ativo', b.dataset.modo === estado.modo));
  }

  /* ============================================================
     LIGAR OS BOTÕES
     ============================================================ */

  /* ============================================================
     TOCAR A SEQUÊNCIA INTEIRA (botão ▶ Tocar sequência)
     ------------------------------------------------------------
     Compasso (métrica) e ritmo (batida) são controles separados; a
     velocidade (BPM) é outro. Cada acorde soa por N compassos. O som
     é o sintetizado do som.js, agora palhetado no tempo do ritmo.
     ============================================================ */
  function montarRitmos() {
    /* TODOS os ritmos aparecem sempre, agrupados pelo compasso nativo.
       Antes a lista era FILTRADA pelo compasso escolhido: em 4/4 so
       apareciam bossa e balada, e o samba "sumia" - foi o que o usuario
       viu. Agora escolher o ritmo ajusta o compasso automaticamente
       (e o compasso continua editavel: o padrao se repete na barra). */
    const grupos = { 2: [], 3: [], 4: [] };
    Object.keys(Som.RITMOS).forEach(k => {
      const r = Som.RITMOS[k];
      (grupos[r.compasso[0]] || grupos[2]).push(
        '<option value="' + k + '">' + r.nome + '</option>');
    });
    const atual = $('selRitmo').value || 'samba';
    $('selRitmo').innerHTML =
      '<optgroup label="2/4 (samba, choro, maxixe...)">' + grupos[2].join('') + '</optgroup>' +
      '<optgroup label="3/4 (valsa)">' + grupos[3].join('') + '</optgroup>' +
      '<optgroup label="4/4">' + grupos[4].join('') + '</optgroup>';
    $('selRitmo').value = Som.RITMOS[atual] ? atual : 'samba';
    atualizarDicaRitmo();
  }

  /* Escolheu o ritmo: o compasso vai para o nativo dele (samba->2/4,
     valsa->3/4, bossa->4/4). O usuario ainda pode mudar o compasso. */
  function aplicarCompassoDoRitmo() {
    const r = Som.RITMOS[$('selRitmo').value];
    if (r) $('selCompasso').value = String(r.compasso[0]);
    atualizarDicaRitmo();
  }

  function atualizarDicaRitmo() {
    const r = Som.RITMOS[$('selRitmo').value];
    if (!r) { $('dicaRitmo').textContent = ''; return; }
    $('dicaRitmo').innerHTML = r.descricao +
      (r.confirmar ? ' <b class="a-confirmar">a confirmar</b>' : '') +
      ' Som sintético (batida aproximada). Cada acorde soa por ' +
      $('selBarsPorAcorde').value + ' compasso(s).';
  }

  // Acende o cartão que está soando agora (sem repintar a sequência).
  function destacarAcorde(i) {
    document.querySelectorAll('.passo').forEach((p, k) =>
      p.classList.toggle('tocando', k === i));
  }

  function resetarTocador() {
    $('btnTocarSequencia').textContent = '▶ Tocar sequência';
    $('btnTocarSequencia').classList.remove('tocando');
    destacarAcorde(-1);
  }

  function tocarSequencia() {
    if (!estado.sequencia.length) return;
    const passos = estado.sequencia.map(a => {
      const p = posicaoPreferida(a);
      return { nome: a.nome, notas: p ? p.notas : [null, null, null, null] };
    });
    const n = Number($('selCompasso').value);
    const res = Som.tocarSequencia(passos, {
      bpm: Math.min(240, Math.max(40, Number($('numBpm').value) || 90)),
      compasso: [n, 4],
      ritmo: $('selRitmo').value,
      compassosPorAcorde: Number($('selBarsPorAcorde').value) || 1,
      aoAcorde: destacarAcorde,
      aoFim: resetarTocador,
      aoParar: resetarTocador
    });
    if (res) {
      $('btnTocarSequencia').textContent = '■ Parar';
      $('btnTocarSequencia').classList.add('tocando');
    }
  }

  function iniciar() {
    montarMenus();
    atualizarPrevia();
    montarRitmos();
    $('selCompasso').addEventListener('change', atualizarDicaRitmo);
    $('selRitmo').addEventListener('change', aplicarCompassoDoRitmo);
    $('selBarsPorAcorde').addEventListener('change', atualizarDicaRitmo);
    $('btnTocarSequencia').addEventListener('click', () => {
      if ($('btnTocarSequencia').classList.contains('tocando')) Som.parar();
      else tocarSequencia();
    });

    $('selTom').value = estado.tomAuto ? 'auto' : String(estado.tonica);
    $('selModo').value = estado.modo;
    $('selModo').disabled = estado.tomAuto;
    atualizarBadgeTom();
    $('selTom').addEventListener('change', mudarTom);
    $('selModo').addEventListener('change', mudarTom);
    montarBotoesTom();

    $('selNota').addEventListener('change', () => { atualizarPrevia(); avisar('', 'ok'); });
    $('selTipo').addEventListener('change', () => { atualizarPrevia(); avisar('', 'ok'); });

    $('btnAdicionar').addEventListener('click', adicionarDosMenus);
    $('btnDigitar').addEventListener('click', adicionarDigitado);

    $('btnVerMais').addEventListener('click', () => {
      estado.verTodas = !estado.verTodas;
      pintarBolhas();
    });
    $('txtAcorde').addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); adicionarDigitado(); }
    });

    $('btnDesfazer').addEventListener('click', () => {
      estado.sequencia.pop();
      estado.selecionado = estado.sequencia.length ? estado.sequencia.length - 1 : null;
      estado.mostrarVariacoes = false;
      estado.tiposAbertos = null;
      estado.filtroBaixo = null;
      if (!estado.sequencia.length) $('tituloEscolha').textContent = 'Escolher o primeiro acorde';
      Som.parar();
      if (estado.tomAuto) atualizarTomAuto();
      pintarTudo();
    });

    $('btnLimpar').addEventListener('click', () => {
      estado.sequencia = [];
      estado.memoria = {};
      if (estado.tomAuto) atualizarTomAuto();
      estado.selecionado = null;
      estado.mostrarVariacoes = false;
      estado.tiposAbertos = null;
      estado.filtroBaixo = null;
      $('tituloEscolha').textContent = 'Escolher o primeiro acorde';
      avisar('', 'ok');
      Som.parar();
      pintarTudo();
    });

    // Cliques nas bolhas (e explicação ao passar o mouse).
    $('bolhas').addEventListener('click', e => {
      // Botão "⇄ tipo": abre a lista de tipos desta mesma nota.
      const bt = e.target.closest('[data-tipos-bolha]');
      if (bt) { alternarPainelTipos('bolha', Number(bt.dataset.tiposBolha)); return; }

      if (e.target.closest('[data-fechar-tipos]')) {
        estado.tiposAbertos = null; pintarBolhas(); return;
      }

      // Escolheu um tipo: entra na sequência já com ele.
      const op = e.target.closest('[data-escolher-tipo]');
      if (op && op.dataset.origem === 'bolha') {
        const s = estado.sugestoesAtuais[Number(op.dataset.posicao)];
        const bemol = /^[A-G]b/.test(s.nome);
        const novo = {
          indice: s.indice, tipo: op.dataset.escolherTipo,
          nome: Harmonia.montarNome(s.indice, op.dataset.escolherTipo, bemol)
        };
        const res = usarAcorde(novo);
        avisar('<b>' + res.passo.nome + '</b> entrou na sequência.' + notaLembrado(res), 'ok');
        return;
      }

      const b = e.target.closest('[data-sugestao]');
      if (!b) return;
      const s = estado.sugestoesAtuais[Number(b.dataset.sugestao)];
      const res = usarAcorde(s);
      avisar('<b>' + res.passo.nome + '</b> entrou na sequência.' + notaLembrado(res), 'ok');
    });
    $('bolhas').addEventListener('mouseover', e => {
      const b = e.target.closest('[data-sugestao]');
      if (!b) return;
      explicar(estado.sugestoesAtuais[Number(b.dataset.sugestao)]);
    });
    $('bolhas').addEventListener('focusin', e => {
      const b = e.target.closest('[data-sugestao]');
      if (!b) return;
      explicar(estado.sugestoesAtuais[Number(b.dataset.sugestao)]);
    });

    // Cliques na sequência: ouvir, abrir tipos, trocar tipo, fechar.
    $('sequencia').addEventListener('click', e => {
      const bt = e.target.closest('[data-tipos-seq]');
      if (bt) { alternarPainelTipos('sequencia', Number(bt.dataset.tiposSeq)); return; }

      if (e.target.closest('[data-fechar-tipos]')) {
        estado.tiposAbertos = null; pintarSequencia(); return;
      }

      /* Painel de baixos do cartão: escolheu um baixo do próprio
         acorde, ou um baixo de passagem (nota fora do acorde). */
      const bx = e.target.closest('[data-escolher-baixo]');
      if (bx) {
        trocarBaixoNaSequencia(Number(bx.dataset.posicao), Number(bx.dataset.escolherBaixo), false);
        return;
      }
      const bp = e.target.closest('[data-baixo-passagem]');
      if (bp) {
        trocarBaixoNaSequencia(Number(bp.dataset.posicao), Number(bp.dataset.baixoPassagem), true);
        return;
      }

      /* Repetir um acorde da sequencia: copia EXATAMENTE igual
         (nome, baixo e digitacao) para o FIM da sequencia. */
      const rp = e.target.closest('[data-repetir]');
      if (rp) { repetirAcorde(Number(rp.dataset.repetir)); return; }

      const rm = e.target.closest('[data-remover]');
      if (rm) { removerPasso(Number(rm.dataset.remover)); return; }

      const b = e.target.closest('[data-ouvir]');
      if (b) { ouvirAcorde(estado.sequencia[Number(b.dataset.ouvir)]); return; }

      // Clique no corpo do cartão: seleciona (verde) e abre as posições,
      // para editar o baixo/forma daquele acorde — não precisa ser o último.
      const passo = e.target.closest('.passo');
      if (passo) selecionarPasso(Number(passo.dataset.passo));
    });

    // Botões dentro do cartão de desenho (eles são recriados a cada pintura).
    $('cartaoDesenho').addEventListener('click', e => {
      const fb = e.target.closest('[data-filtro-baixo]');
      if (fb) {
        estado.filtroBaixo = fb.dataset.filtroBaixo === 'todos' ? null : Number(fb.dataset.filtroBaixo);
        pintarDesenho();
        return;
      }
      if (e.target.closest('#btnOuvir')) { ouvirAcorde(acordeAtual()); return; }
      if (e.target.closest('#btnVariacoes')) {
        estado.mostrarVariacoes = !estado.mostrarVariacoes;
        pintarDesenho();
        return;
      }
      const v = e.target.closest('[data-variacao]');
      if (v) {
        const atual = acordeAtual();
        const lista = posicoesVisiveis(atual);
        const escolhida = lista[Number(v.dataset.variacao)];
        if (!escolhida) return;
        /* Guarda as CASAS neste passo, nao um indice num mapa por nome.
           Assim seis A7 repetidos podem ter seis formas diferentes. */
        atual.casas = escolhida.casas.slice();
        /* O nome acompanha o baixo que realmente soa: se voce escolheu
           uma forma com Mi no baixo, o cartao passa a dizer A7/E.
           Pedido explicito do usuario: "ele deveria renomear esse
           acorde". Com a fundamental no baixo o nome fica so A7. */
        /* O nome vem da MESMA funcao que a faixa de baixo e o repetir
           usam (Harmonia.nomeDaForma): assim os tres lugares escrevem
           igual. Com a fundamental no baixo o nome fica so o acorde;
           em forma sem fundamental leva barra, e o aviso declara. */
        const info = Harmonia.nomeDaForma(atual.indice, atual.tipo, escolhida,
                                          /^[A-G]b/.test(atual.nome));
        atual.nome = info.nome;
        if (info.baixo === undefined) {
          delete atual.baixo;
          delete atual.baixoDePassagem;
        } else {
          atual.baixo = info.baixo;
          atual.baixoDePassagem = info.baixoDePassagem;
        }
        guardarMemoria(atual);
        Som.parar();
        pintarTudo();
      }
    });

    pintarTudo();
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();