/* ============================================================
   SOM.JS — o botão de ouvir
   ------------------------------------------------------------
   COMO COLOCAR SEUS ÁUDIOS (não precisa mexer no código):

   1. Grave o acorde no celular ou computador.
   2. Salve o arquivo dentro da pasta "audios", com o nome exato
      que aparece na tela quando você clica em ouvir.
      Exemplo:  audios/C.mp3      audios/Dm7.mp3
   3. Recarregue a página. Pronto: ele passa a usar sua gravação.

   Aceita .mp3, .ogg, .wav e .m4a — ele tenta os quatro.
   Enquanto o arquivo não existe, toca um som sintético provisório
   e avisa na tela. Nada quebra por falta de áudio.
   ============================================================ */

const Som = (function () {

  const PASTA = 'audios/';
  const EXTENSOES = ['.mp3', '.ogg', '.wav', '.m4a'];

  // Guarda o que já foi descoberto, para não procurar duas vezes.
  // valor: string com o caminho do arquivo, ou null se não existe.
  const encontrados = {};

  let contexto = null;
  function ctx() {
    if (!contexto) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      contexto = new AC();
    }
    if (contexto.state === 'suspended') contexto.resume();
    return contexto;
  }

  /* ---------- Nome do arquivo ---------- */
  // Usa o nome do acorde como está na tela: C, Dm7, G7(b9)...
  // Parênteses e sustenidos viram texto seguro para nome de arquivo.
  function nomeArquivo(nomeAcorde) {
    return nomeAcorde
      .replace(/\//g, '-baixo-')   // B7/F# -> B7-baixo-Fsust (barra não pode em nome de arquivo)
      .replace(/\(/g, '')
      .replace(/\)/g, '')
      .replace(/#/g, 'sust')
      .replace(/b(?=[0-9])/g, 'bem');
  }

  /* ---------- Procurar a gravação ---------- */
  async function acharGravacao(nomeAcorde) {
    const base = nomeArquivo(nomeAcorde);
    if (base in encontrados) return encontrados[base];

    for (const ext of EXTENSOES) {
      const caminho = PASTA + base + ext;
      try {
        const r = await fetch(caminho, { method: 'GET' });
        if (r.ok) {
          // Confere se não é uma página de erro devolvida com status 200.
          const tipo = r.headers.get('content-type') || '';
          if (tipo.includes('text/html')) continue;
          encontrados[base] = caminho;
          return caminho;
        }
      } catch (e) {
        // Abrindo o arquivo direto do disco (file://), o navegador
        // costuma bloquear o fetch. Nesse caso cai no som provisório.
        break;
      }
    }
    encontrados[base] = null;
    return null;
  }

  /* ---------- Tocar a gravação ---------- */
  let tocando = null;
  function parar() {
    if (tocando) {
      try { tocando.pause(); } catch (e) {}
      tocando = null;
    }
    pararSequencia();
  }

  async function tocarGravacao(caminho) {
    parar();
    const a = new Audio(caminho);
    tocando = a;
    await a.play();
    return true;
  }

  /* ---------- Som provisório ---------- */
  /*
     Dedilhado simples: as notas do acorde entram uma depois da
     outra, bem rapidinho, como uma palhetada. Timbre de corda
     aproximado. NÃO é realista — serve só para conferir a harmonia
     enquanto você não gravou.
  */
  const ALTURAS = [62, 67, 71, 74];  // Ré4 Sol4 Si4 Ré5, as cordas soltas

  function sintetizar(notasPorCorda) {
    const ac = ctx();
    if (!ac) return false;
    const agora = ac.currentTime;

    const saida = ac.createGain();
    saida.gain.value = 0.5;
    saida.connect(ac.destination);

    let ordem = 0;
    notasPorCorda.forEach((nota, corda) => {
      if (nota === null || nota === undefined) return;

      // Altura real: corda solta + casa, em oitava de cavaquinho.
      const midi = ALTURAS[corda] + ((nota - [2, 7, 11, 2][corda] + 12) % 12);
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const t = agora + ordem * 0.035;
      ordem++;

      const osc = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const g = ac.createGain();
      const filtro = ac.createBiquadFilter();

      osc.type = 'triangle';
      osc2.type = 'sawtooth';
      osc.frequency.value = freq;
      osc2.frequency.value = freq * 2.005;   // harmônico, dá brilho de corda

      filtro.type = 'lowpass';
      filtro.frequency.setValueAtTime(4200, t);
      filtro.frequency.exponentialRampToValueAtTime(900, t + 0.9);

      const g2 = ac.createGain();
      g2.gain.value = 0.12;

      // Ataque rápido e decaimento longo: cara de corda dedilhada.
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.5);

      osc.connect(g);
      osc2.connect(g2); g2.connect(g);
      g.connect(filtro); filtro.connect(saida);

      osc.start(t); osc2.start(t);
      osc.stop(t + 1.6); osc2.stop(t + 1.6);
    });
    return true;
  }

  /* ============================================================
     TOCAR A SEQUÊNCIA INTEIRA (ritmo + compasso + velocidade)
     ------------------------------------------------------------
     Pedido do usuario: um botao "Tocar sequencia" que toque os
     acordes na batida do cavaquinho, no compasso e ritmo escolhidos.

     Compasso e ritmo sao coisas DIFERENTES:
       compasso = a metrica (2/4, 3/4, 4/4) — quantos tempos por barra;
       ritmo    = a batida (samba, bossa, valsa...) — o desenho das
                  palhetadas dentro dessa barra.
     A velocidade (BPM) e um terceiro controle, a parte.

     Cada ritmo e uma lista de palhetadas em passos de SEMICOLCHEIA
     (4 passos por tempo). Cada palhetada diz: o passo, a direcao
     (b = para baixo, grave->agudo; c = para cima, agudo->grave),
     quais cordas e o peso (forca). Isto e uma APROXIMACAO das
     batidas — marcada "confirmar" onde o estilo pede ouvido; nao
     fingimos que e a transcricao exata de um cavaquinho real.

     O som e sintetico (o mesmo timbre do ouvir individual, agora
     com direcao e peso de palhetada). Gravacoes reais continuam
     valendo no ouvir de um acorde so; na batida usamos o sintetico
     para poder palhetar no tempo certo.
     ============================================================ */

  const RITMOS = {
    samba: {
      nome: 'Palhetada 01 (método — a melhor até agora)', compasso: [2, 4], confirmar: true, antecipar: true,
      descricao: 'Samba classico do metodo (2/4, ex. Ai que saudade da Amelia): setas ↓↓ | ↓↑↓ | ↓↓ | ↑↓ em 16 semicolcheias; os x sao o desenho do acorde (soam, nao abafado). ↓ pleno, ↑ leve nas agudas; ligaduras em 7 e 11 seguram o som. Confirme de ouvido.',
      /* Leitura da partitura do metodo (2026-12-20):
         ↓↓ | ↓↑↓ | ↓↓ | ↑↓  (9 palhetadas em 16 semicolcheias)
         0,2 = ↓ colcheias; 4 = ↓ colcheia; 6 = ↑ semicolcheia;
         7 = ↓ semicolcheia LIGADA (decai longo); 10,11 = ↓ (11 ligada);
         13 = ↑; 14 = ↓ colcheia. x = desenho de acorde (soa).
         Silencios: 1,3,5,8,9,12,15. */
      ciclo: 16, decay: 0.3,
      passos: [
        { p: 0,  dir: 'b', cordas: 'todas',  peso: 1.0,  decay: 0.30 },
        { p: 2,  dir: 'b', cordas: 'todas',  peso: 0.9,  decay: 0.30 },
        { p: 4,  dir: 'b', cordas: 'todas',  peso: 0.9,  decay: 0.30 },
        { p: 6,  dir: 'c', cordas: 'agudas', peso: 0.6,  decay: 0.18 },
        { p: 7,  dir: 'b', cordas: 'todas',  peso: 0.8,  decay: 0.40 },
        { p: 10, dir: 'b', cordas: 'todas',  peso: 0.9,  decay: 0.18 },
        { p: 11, dir: 'b', cordas: 'todas',  peso: 0.8,  decay: 0.40 },
        { p: 13, dir: 'c', cordas: 'agudas', peso: 0.6,  decay: 0.18 },
        { p: 14, dir: 'b', cordas: 'todas',  peso: 0.9,  decay: 0.30 }
      ]
    },
    'samba-2': {
      nome: 'Palhetada 02 (vaivém — teste)', compasso: [2, 4], confirmar: true, antecipar: true,
      descricao: 'Opção 2 da partitura do usuário (Cavaco, 2/4, ♩=80): palhetada CONTÍNUA em semicolcheias, ↓ e ↑ alternando sem parar — diferente do Samba 1, que é esparso e sincopado. ↓ pleno, ↑ leve nas agudas. Os x (abafados) da partitura ainda a marcar: confirme de ouvido quais tempos abafar.',
      /* Leitura da partitura da opção 2 (2026-12-20):
         V = ↓ e ∧ = ↑ alternando em TODAS as 16 semicolcheias
         (2 compassos de 2/4). Cabeças x = abafado; acordes
         empilhados = pleno. Nesta primeira versão todos os golpes
         soam (↓ pleno / ↑ leve) para ouvir a diferença de densidade
         contra o Samba 1; as posições exatas dos x pedem o ouvido
         do usuário (ou reenvio da imagem) antes de marcar abafado. */
      ciclo: 16, decay: 0.22,
      passos: [
        { p: 0,  dir: 'b', cordas: 'todas',  peso: 1.0,  decay: 0.24 },
        { p: 1,  dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 2,  dir: 'b', cordas: 'todas',  peso: 0.85, decay: 0.22 },
        { p: 3,  dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 4,  dir: 'b', cordas: 'todas',  peso: 0.85, decay: 0.22 },
        { p: 5,  dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 6,  dir: 'b', cordas: 'todas',  peso: 0.85, decay: 0.22 },
        { p: 7,  dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 8,  dir: 'b', cordas: 'todas',  peso: 1.0,  decay: 0.24 },
        { p: 9,  dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 10, dir: 'b', cordas: 'todas',  peso: 0.85, decay: 0.22 },
        { p: 11, dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 12, dir: 'b', cordas: 'todas',  peso: 0.85, decay: 0.22 },
        { p: 13, dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 },
        { p: 14, dir: 'b', cordas: 'todas',  peso: 0.85, decay: 0.22 },
        { p: 15, dir: 'c', cordas: 'agudas', peso: 0.5,  decay: 0.12 }
      ]
    },
    choro: {
      nome: 'Choro (chorinho)', compasso: [2, 4], confirmar: true,
      descricao: 'Choro e 2/4 (binario), nao 3/4: semicolcheias constantes alternando baixo/cima, como em Doce de Coco e Pedacinhos do Ceu. Aproximacao.',
      passos: [
        { p: 0, dir: 'b', cordas: 'todas',  peso: 1.0 },
        { p: 1, dir: 'c', cordas: 'agudas', peso: 0.4 },
        { p: 2, dir: 'b', cordas: 'todas',  peso: 0.65 },
        { p: 3, dir: 'c', cordas: 'agudas', peso: 0.4 },
        { p: 4, dir: 'b', cordas: 'todas',  peso: 0.85 },
        { p: 5, dir: 'c', cordas: 'agudas', peso: 0.4 },
        { p: 6, dir: 'b', cordas: 'todas',  peso: 0.65 },
        { p: 7, dir: 'c', cordas: 'agudas', peso: 0.45 }
      ]
    },
    maxixe: {
      nome: 'Maxixe', compasso: [2, 4], confirmar: true,
      descricao: 'O tango brasileiro: celula da habanera (pontilhada + semicolcheia + duas colcheias), tempero afro-brasileiro. Aproximacao.',
      passos: [
        { p: 0, dir: 'b', cordas: 'todas',  peso: 1.0 },
        { p: 3, dir: 'b', cordas: 'todas',  peso: 0.8 },
        { p: 4, dir: 'b', cordas: 'todas',  peso: 0.85 },
        { p: 6, dir: 'c', cordas: 'agudas', peso: 0.55 }
      ]
    },
    forro: {
      nome: 'Forró (baião/xote)', compasso: [2, 4], confirmar: true,
      descricao: 'Celula do baião: grave pontilhado, grave curto, acorde no tempo, volta no contratempo. No cavaco e adaptacao - confirme de ouvido.',
      passos: [
        { p: 0, dir: 'b', cordas: 'graves', peso: 1.0 },
        { p: 3, dir: 'b', cordas: 'graves', peso: 0.75 },
        { p: 4, dir: 'b', cordas: 'todas',  peso: 0.85 },
        { p: 6, dir: 'c', cordas: 'agudas', peso: 0.5 }
      ]
    },
    ijexa: {
      nome: 'Ijexá (afoxé)', compasso: [2, 4], confirmar: true,
      descricao: 'Ritmo afro-brasileiro do afoxé (Filhos de Gandhi): clave sincopada, grave no tempo e resposta no contratempo. Aproximacao.',
      passos: [
        { p: 0, dir: 'b', cordas: 'graves', peso: 1.0 },
        { p: 3, dir: 'b', cordas: 'todas',  peso: 0.8 },
        { p: 4, dir: 'c', cordas: 'agudas', peso: 0.5 },
        { p: 6, dir: 'b', cordas: 'todas',  peso: 0.85 },
        { p: 7, dir: 'c', cordas: 'agudas', peso: 0.5 }
      ]
    },
    marcha: {
      nome: 'Marcha / 2x4 simples', compasso: [2, 4], confirmar: false,
      descricao: 'Baixo no tempo, volta no contratempo. Direto, sem sincope.',
      passos: [
        { p: 0, dir: 'b', cordas: 'todas',  peso: 1.0 },
        { p: 2, dir: 'c', cordas: 'agudas', peso: 0.5 },
        { p: 4, dir: 'b', cordas: 'todas',  peso: 0.9 },
        { p: 6, dir: 'c', cordas: 'agudas', peso: 0.5 }
      ]
    },
    valsa: {
      nome: 'Valsa', compasso: [3, 4], confirmar: false,
      descricao: 'Um baixo e dois acordes: o tum-ta-ta da valsa.',
      passos: [
        { p: 0, dir: 'b', cordas: 'graves', peso: 1.0 },
        { p: 4, dir: 'b', cordas: 'todas',  peso: 0.7 },
        { p: 8, dir: 'b', cordas: 'todas',  peso: 0.7 }
      ]
    },
    bossa: {
      nome: 'Bossa nova', compasso: [4, 4], confirmar: true,
      descricao: 'Baixos e acordes sincopados, no espirito da bossa. Aproximacao — confirme de ouvido.',
      passos: [
        { p: 0,  dir: 'b', cordas: 'graves', peso: 0.95 },
        { p: 3,  dir: 'b', cordas: 'todas',  peso: 0.7 },
        { p: 6,  dir: 'c', cordas: 'agudas', peso: 0.5 },
        { p: 8,  dir: 'b', cordas: 'graves', peso: 0.85 },
        { p: 11, dir: 'b', cordas: 'todas',  peso: 0.7 },
        { p: 14, dir: 'c', cordas: 'agudas', peso: 0.5 }
      ]
    },
    balada: {
      nome: 'Balada / 4x4 simples', compasso: [4, 4], confirmar: false,
      descricao: 'Baixo-cima em colcheias, reto. Bom para estudar a troca de acordes.',
      passos: [
        { p: 0,  dir: 'b', cordas: 'todas',  peso: 1.0 },
        { p: 2,  dir: 'c', cordas: 'agudas', peso: 0.5 },
        { p: 4,  dir: 'b', cordas: 'todas',  peso: 0.85 },
        { p: 6,  dir: 'c', cordas: 'agudas', peso: 0.5 },
        { p: 8,  dir: 'b', cordas: 'todas',  peso: 0.9 },
        { p: 10, dir: 'c', cordas: 'agudas', peso: 0.5 },
        { p: 12, dir: 'b', cordas: 'todas',  peso: 0.85 },
        { p: 14, dir: 'c', cordas: 'agudas', peso: 0.5 }
      ]
    }
  };

  // Duracao de UM compasso, em segundos. bpm = tempos (semiminimas) por minuto.
  function duracaoCompasso(bpm, compasso) {
    return (60 / bpm) * compasso[0];
  }

  const CORDAS = {
    todas:  [0, 1, 2, 3],
    agudas: [2, 3],
    graves: [0, 1]
  };
  const AFINACAO = [2, 7, 11, 2];

  /* Uma palhetada: as notas entram escalonadas na direcao do golpe.
     Para baixo = grave->agudo; para cima = agudo->grave. O escalonamento
     curto (12ms) da a sensacao de palhetada, nao de dedilhado. */
  /* Ruido branco curto para o abafado (corda morta), por contexto. */
  let _ruido = null, _ruidoCtx = null;
  function ruidoBuf(ac) {
    if (_ruido && _ruidoCtx === ac) return _ruido;
    const n = Math.floor(ac.sampleRate * 0.08);
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    _ruido = b; _ruidoCtx = ac;
    return b;
  }

  function palhetada(ac, saida, notas, quando, dir, grupo, peso, decay, abafado) {
    const dur = abafado ? (decay || 0.07) : (decay || 0.55);
    let cordas = (CORDAS[grupo] || CORDAS.todas).filter(c => notas[c] !== null && notas[c] !== undefined);
    if (!cordas.length) return;
    if (dir === 'c') cordas = cordas.slice().reverse();
    cordas.forEach((corda, k) => {
      const t = quando + k * 0.012;
      const g = ac.createGain();
      const filtro = ac.createBiquadFilter();
      const vol = 0.30 * (peso || 1) * (abafado ? 0.45 : 1);
      if (abafado) {
        // Corda MORTA: a mao abafa e a palheta bate em corda sem soar.
        // E um chick percussivo (ruido curto, sem altura), nao nota curta.
        const src = ac.createBufferSource();
        src.buffer = ruidoBuf(ac);
        filtro.type = 'bandpass';
        filtro.frequency.value = 1900 + corda * 250;
        filtro.Q.value = 0.9;
        const d2 = decay || 0.06;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol * 1.6, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, t + d2);
        src.connect(filtro); filtro.connect(g); g.connect(saida);
        src.start(t); src.stop(t + d2 + 0.02);
        seqNos.push(src);
      } else {
        const midi = ALTURAS[corda] + ((notas[corda] - AFINACAO[corda] + 12) % 12);
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        const osc = ac.createOscillator();
        const osc2 = ac.createOscillator();
        osc.type = 'triangle';
        osc2.type = 'sawtooth';
        osc.frequency.value = freq;
        osc2.frequency.value = freq * 2.005;
        filtro.type = 'lowpass';
        filtro.frequency.setValueAtTime(4200, t);
        filtro.frequency.exponentialRampToValueAtTime(900, t + dur * 0.9);
        const g2 = ac.createGain();
        g2.gain.value = 0.12;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        osc.connect(g);
        osc2.connect(g2); g2.connect(g);
        g.connect(filtro); filtro.connect(saida);
        osc.start(t); osc2.start(t);
        osc.stop(t + dur + 0.05); osc2.stop(t + dur + 0.05);
        seqNos.push(osc, osc2);
      }
    });
  }

  /* Estado da reproducao da sequencia. */
  let seqNos = [];        // osciladores agendados (para poder parar)
  let seqTimers = [];     // timers de destaque/fim
  let seqSaida = null;    // ganho mestre desta reproducao
  let seqAoParar = null;  // callback para a tela resetar o botao

  function pararSequencia() {
    seqTimers.forEach(clearTimeout);
    seqTimers = [];
    seqNos.forEach(n => { try { n.stop(); } catch (e) {} });
    seqNos = [];
    if (seqSaida) { try { seqSaida.disconnect(); } catch (e) {} seqSaida = null; }
    const cb = seqAoParar;
    seqAoParar = null;
    if (cb) cb();
  }

  /* Toca a sequencia inteira.
     passos: [{ nome, notas }] — notas por corda (null = abafada).
     opcoes: { bpm, compasso:[n,d], ritmo:'samba', compassosPorAcorde:1,
               aoAcorde(i), aoFim(), aoParar() }
     Devolve { total } em segundos, ou null se nao ha audio. */
  function tocarSequencia(passos, opcoes) {
    const ac = ctx();
    if (!ac || !passos.length) return null;
    pararSequencia();
    const o = opcoes || {};
    const ritmo = RITMOS[o.ritmo] || RITMOS.samba;
    const compasso = o.compasso || ritmo.compasso;
    const bpm = o.bpm || 90;
    const barsPorAcorde = o.compassosPorAcorde || 1;
    const barDur = duracaoCompasso(bpm, compasso);
    const nPassos = compasso[0] * 4;             // semicolcheias na barra
    const passoDur = barDur / nPassos;
    const total = passos.length * barsPorAcorde * barDur;

    seqSaida = ac.createGain();
    seqSaida.gain.value = 0.5;
    seqSaida.connect(ac.destination);
    seqAoParar = o.aoParar || null;
    const inicio = ac.currentTime + 0.08;

    /* O ciclo do ritmo (tamborim = 16 passos = 2 compassos de 2/4)
       corre CONTINUO por toda a sequencia, como o tamborim de verdade:
       nao recomeca a cada acorde nem a cada compasso. Cada golpe usa
       as notas do acorde que esta soando naquele passo. */
    const padraoLen = ritmo.ciclo || (ritmo.compasso[0] * 4);
    const passosPorAcorde = barsPorAcorde * nPassos;
    const totalPassos = passos.length * passosPorAcorde;
    for (let off = 0; off < totalPassos; off += padraoLen) {
      ritmo.passos.forEach(ev => {
        const p = off + ev.p;
        if (p >= totalPassos) return;
        let i = Math.floor(p / passosPorAcorde);
        /* Antecipacao: o acorde novo entra na ULTIMA palhetada do
           compasso anterior, nao na cabeca do proximo (pedido do
           usuario; e o que o Cifra & Braco ensina para esta levada). */
        if (ritmo.antecipar && p % passosPorAcorde === passosPorAcorde - 1 && i + 1 < passos.length) i++;
        palhetada(ac, seqSaida, passos[i].notas, inicio + p * passoDur + (ev.atraso || 0) / 1000,
                  ev.dir, ev.cordas, ev.peso, ev.decay || ritmo.decay, ev.abafado);
      });
    }
    passos.forEach((passo, i) => {
      // Destaque visual do acorde que esta soando.
      seqTimers.push(setTimeout(() => { if (o.aoAcorde) o.aoAcorde(i); },
        Math.max(0, (inicio + i * barsPorAcorde * barDur - ac.currentTime) * 1000)));
    });
    seqTimers.push(setTimeout(() => {
      const cb = o.aoFim;
      pararSequencia();
      if (cb) cb();
    }, (inicio + total - ac.currentTime) * 1000 + 120));

    return { total: total, real: false };
  }

  /* ---------- A função que a tela chama ---------- */
  /*
     Devolve { real: true/false, arquivo: "nome esperado" }
     para a tela poder avisar quando o som é provisório.
  */
  async function ouvir(nomeAcorde, notasPorCorda) {
    const caminho = await acharGravacao(nomeAcorde);
    if (caminho) {
      try {
        await tocarGravacao(caminho);
        return { real: true, arquivo: caminho };
      } catch (e) {
        // arquivo existe mas não tocou: cai no provisório
      }
    }
    sintetizar(notasPorCorda);
    return {
      real: false,
      arquivo: PASTA + nomeArquivo(nomeAcorde) + '.mp3'
    };
  }

  return { ouvir, parar, nomeArquivo, PASTA, EXTENSOES,
           RITMOS, duracaoCompasso, tocarSequencia, pararSequencia };
})();
