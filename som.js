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

  return { ouvir, parar, nomeArquivo, PASTA, EXTENSOES };
})();