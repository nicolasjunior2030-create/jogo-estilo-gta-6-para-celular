# Costa Brasa

Jogo 3D de mundo aberto para celular e computador, feito em português. É um jogo original: cidade, personagens, história, veículos, marcas e música foram criados para ele.

Marcos vive de moto. Geralda vive de motor. Os dois têm trinta dias para salvar a oficina da avó e a praia inteira.

## O que tem

- Dois protagonistas, com troca a qualquer momento fora de missão
- Campanha de 35 missões em 5 capítulos, com decisões
- Cidade com centro, vila, orla, porto, aeroporto, morros e fazenda
- 16 veículos: carros, motos, bicicleta, jet ski, helicóptero e avião
- Grau de moto com equilíbrio, distância e prêmio
- Procurado de 1 a 5, com viaturas, motos, bloqueio e helicóptero
- 7 trabalhos, 8 corridas, 8 imóveis e negócios, lojas e oficina
- Celular com mapa, contatos, mensagens, banco, trabalhos, garagem, fotos e rádio
- Dia e noite, chuva, tempestade e neblina
- Salvamento automático e manual no próprio aparelho

## Controles no celular

Joystick à esquerda, câmera arrastando o lado direito e botões de ação. Nas motos, segure **Grau** junto com **Acelerar** e solte antes de passar do ponto.

## Controles no computador

WASD move, Shift corre ou dá grau, Espaço pula ou freia, E interage, F entra e sai, mouse mira e atira, Q troca de arma, R recarrega, C agacha, Tab troca de personagem, T abre o celular e M abre o mapa.

## Rodar

Não há etapa de montagem. Sirva a pasta com qualquer servidor estático, por exemplo `python3 -m http.server`, e abra `index.html`. O motor three.js vem do jsDelivr.

## Código

`js/world.js` cidade e clima, `look.js` superfícies, vitrines e árvores, `vehicles.js` veículos e física, `carbody.js` carrocerias e motos, `people.js` pessoas e armas, `body.js` corpo, rosto e roupas, `player.js` protagonistas, `ai.js` trânsito e polícia, `story.js` campanha, `missions.js` missões e trabalhos, `ui.js` interface, `audio.js` som e rádio, `main.js` câmera e laço principal.
