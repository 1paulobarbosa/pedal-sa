# Pedal SA

Sua pedalada real move a bicicleta do CJ no GTA San Andreas (PC). Um sensor de cadência
mede o seu rpm, a ponte transforma isso em velocidade e o plugin faz o CJ pedalar nesse
ritmo. Você continua esterçando e freando no teclado.

```
sensor (Bluetooth ou ANT+)
   │
   ▼
ponte (Node, no PC) ── painel em http://localhost:47821
   │  UDP 127.0.0.1:47820, 20 vezes por segundo
   ▼
PedalSA.asi (dentro do gta_sa.exe) ── o CJ pedala
```

## O que você precisa

- PC com Windows 10 ou 11 e Bluetooth (ou um pendrive ANT+).
- GTA San Andreas **clássico, versão 1.0 US**. A versão da Steam ou da Rockstar Launcher
  precisa passar por um downgrader para a 1.0 US antes.
- [Ultimate ASI Loader](https://github.com/ThirteenAG/Ultimate-ASI-Loader) instalado no jogo
  (siga o README dele para o GTA SA).
- [Node.js 24](https://nodejs.org) no PC.
- Um sensor de cadência Bluetooth (CSC, como CooSpo ou Magene), uma bike com Bluetooth (FTMS)
  ou um sensor ANT+ com pendrive USB.

## Instalação

1. **Compile o plugin.** Em qualquer máquina com Docker (Mac, Linux): `pnpm install` e
   `pnpm build:plugin`. Saem `dist/PedalSA.asi` e `dist/PedalSA.ini`. O CI também publica
   esses dois arquivos como artefato a cada push.
2. **Instale o plugin.** Copie `PedalSA.asi` e `PedalSA.ini` para a pasta do jogo (onde fica o
   `gta_sa.exe`) ou para a pasta `scripts`, conforme o seu ASI Loader.
3. **Prepare a ponte no PC.** Copie este repositório para o PC e rode, na pasta dele:
   `corepack enable` e depois `pnpm install`.
4. **Ligue a ponte.** `pnpm start`. Abra http://localhost:47821 no Chrome ou no Edge, pedale um
   pouco para acordar o sensor e clique em **Conectar sensor**.
5. **Jogue.** Abra o GTA, suba numa BMX, Bike ou Mountain Bike e pedale.

## No jogo

| Tecla     | O que faz                                                        |
| --------- | ---------------------------------------------------------------- |
| **F7**    | Liga e desliga o plugin (aparece "PEDAL SA LIGADO / DESLIGADO"). |
| **A / D** | Esterça, como sempre.                                            |
| **S**     | Freia. Enquanto você freia, o plugin não mexe na velocidade.     |

No alto da tela aparecem o seu rpm e a velocidade. Se aparecer:

- `ABRA A PONTE NO PC`: o plugin não está recebendo nada. A ponte está rodando?
- `SENSOR SEM SINAL`: a ponte está ligada, mas o sensor parou. Pedale ou reconecte no painel.
- `PORTA UDP OCUPADA`: outro programa usa a porta 47820. Troque `Port` no `PedalSA.ini` e use
  `--udp-port` na ponte.

Ladeiras pesam: numa subida de 10% você anda 15% mais devagar com a mesma cadência. Na descida, a
gravidade pode passar da velocidade das pernas.

## Opções da ponte

Passe na linha de comando (`pnpm start --source ant`) ou num arquivo `.env` na raiz (modelo em
`.env.example`).

| Flag           | Padrão     | O que é                                                       |
| -------------- | ---------- | ------------------------------------------------------------- |
| `--source`     | `browser`  | `browser` (Bluetooth pelo painel), `ant` (pendrive) ou `sim`. |
| `--output`     | `plugin`   | `plugin` (UDP para o .asi), `keys` (teclado) ou `both`.       |
| `--gear`       | `2.75`     | Relação da marcha virtual (coroa/catraca). 90 rpm = 31 km/h.  |
| `--wheel`      | `2.105`    | Circunferência da roda, em metros.                            |
| `--port`       | `47821`    | Porta do painel (só localhost).                               |
| `--udp-port`   | `47820`    | Porta do plugin. Tem que bater com `Port` no `PedalSA.ini`.   |
| `--ant-device` | o primeiro | Número do sensor ANT+ a seguir.                               |

Sem sensor? `pnpm start --source sim` roda uma pedalada roteirizada, e o painel tem um controle
para simular a cadência na mão.

### Modo teclado (sem plugin)

Para a Definitive Edition ou se você não quiser instalar o `.asi`: `pnpm start --output keys`.
A ponte aperta a tecla de acelerar (W) no ritmo da pedalada: segura em cadência média e dá
toques cada vez mais rápidos acima de 80 rpm. Ela começa **desarmada**: suba na bike, deixe o
jogo em foco e aperte **F8** (ou o botão no painel). É menos preciso que o plugin, porque a
velocidade fica por conta do jogo.

### ANT+

`pnpm start --source ant`. No Windows o pendrive precisa do driver WinUSB, instalado com o
[Zadig](https://zadig.akeo.ie). A biblioteca ANT+ é opcional e se instala junto no `pnpm install`.

## Ajustes do plugin

Tudo no `PedalSA.ini`, comentado: tecla de liga/desliga, aceleração, velocidade máxima, peso das
subidas, HUD.

## Desenvolvimento

```
pnpm install
pnpm typecheck && pnpm lint && pnpm test
pnpm dev             # ponte com o simulador, recarrega ao salvar
pnpm build:plugin    # dist/PedalSA.asi via Docker
```

Arquitetura e decisões em [`docs/`](docs/architecture.md).

## Estado

- A ponte roda e está testada de ponta a ponta com o simulador (Bluetooth real depende do
  hardware no PC).
- O plugin compila para Windows 32-bit e a lógica de controle está testada, mas **ainda não foi
  testado dentro do jogo**. O primeiro teste no PC vai dizer se a sensação precisa de ajuste
  (`AccelMps2`, `DecelMps2`, `HillFactor` no `.ini`).

## Uso pessoal

Projeto de uso pessoal, sem fins comerciais. Este repositório não contém nenhum arquivo do jogo:
você precisa ter o seu GTA San Andreas. GTA e Grand Theft Auto são marcas da Take-Two
Interactive; este projeto não tem relação com elas.
