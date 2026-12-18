# Ajudante do Músico

Site simples e **offline** para tirar samba e pagode de ouvido pela harmonia
funcional, pensado para o cavaquinho (afinação Ré–Sol–Si–Ré). Também serve
para compor músicas próprias.

## Como usar

Não precisa instalar nada, nem servidor, nem login.

- **No computador:** dê dois cliques em `index.html`. Abre no navegador e
  funciona direto do disco.
- **No celular:** abra o link publicado (GitHub Pages) — o layout se adapta
  à tela pequena.

Digite um acorde (ex.: `Am`) e veja as bolhas de sugestão, ordenadas por
probabilidade. Clique numa bolha para montar a sequência. Cada cartão da
sequência pode ser selecionado e editado: trocar o baixo (`C7/E`, `C7/G`,
`C7/Bb`…), a forma no braço, repetir ou remover.

O tom e o modo são editáveis (12 tons × maior/menor). O site abre em
**Lá menor**, o tom real das músicas de referência calibradas
("Pode Sorrir", "O Meu Lugar").

## Testes automáticos

Abra `testes.html` no navegador. Deve ficar tudo verde:
**559 testes**, 4819 desenhos conferidos em 288 acordes.

## Arquivos principais

| Arquivo | Função |
|---|---|
| `harmonia.js` | Regras musicais (maior + menor), tipos de acorde, parser, sugestões. É aqui que se calibra. |
| `cavaco.js` | Desenhos no braço, calculados das notas (nunca decorados). |
| `app.js` | Comportamento da tela. |
| `estilo.css` | Aparência, incluindo o layout de celular no fim do arquivo. |
| `som.js` | Áudio: gravações em `audios/` + fallback sintético. |
| `testes.html` | Página de testes que roda sozinha. |

## Som

O som ainda é sintético (provisório). Para usar gravações reais de
cavaquinho, leia `audios/LEIA-ME.txt`.

## Observações honestas

- Os pesos das bolhas são estimativas de harmonia funcional, **não**
  estatísticas de frequência no samba. Regras incertas de estilo vêm
  marcadas como "a confirmar".
- As regras ficam em graus, então funcionam em qualquer tom.
